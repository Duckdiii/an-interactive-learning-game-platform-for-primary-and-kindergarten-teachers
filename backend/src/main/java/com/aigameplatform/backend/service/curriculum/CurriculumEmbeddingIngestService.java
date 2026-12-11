package com.aigameplatform.backend.service.curriculum;

import dev.langchain4j.data.embedding.Embedding;
import dev.langchain4j.data.segment.TextSegment;
import dev.langchain4j.exception.HttpException;
import dev.langchain4j.model.embedding.EmbeddingModel;
import dev.langchain4j.model.output.Response;
import dev.langchain4j.store.embedding.EmbeddingStore;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.extern.slf4j.Slf4j;

/**
 * Dịch vụ nạp vector YCCĐ (idempotent) cho toàn bộ 16 bộ dữ liệu đã đóng gói trong repo
 * (Mầm non + Toán 1–5 + Tiếng Việt 1–5 + Tiếng Anh 1–5) vào bảng {@code public.curriculum_embeddings}.
 *
 * <p>Chỉ tạo embedding cho các {@code embedding_id} còn thiếu, chuẩn hóa L2 vector 768 chiều,
 * cô lập lỗi theo từng bộ dữ liệu, dùng PostgreSQL advisory lock khi chạy đa replica,
 * kiểm tra tính toàn vẹn trước và sau khi ghi, và chỉ ghi log siêu dữ liệu kỹ thuật.
 */
@Slf4j
public class CurriculumEmbeddingIngestService {

    static final int BATCH_SIZE = 32;

    public record DatasetIngestResult(
            String datasetVersion,
            int written,
            int skipped,
            int totalChunks,
            boolean succeeded,
            String failureSummary) {

        public static DatasetIngestResult success(String datasetVersion, int written, int skipped, int totalChunks) {
            return new DatasetIngestResult(datasetVersion, written, skipped, totalChunks, true, null);
        }

        public static DatasetIngestResult failed(String datasetVersion, int totalChunks, String failureSummary) {
            return new DatasetIngestResult(datasetVersion, 0, 0, totalChunks, false, failureSummary);
        }
    }

    public record IngestSummary(
            int datasetsProcessed,
            int datasetsFailed,
            int totalWritten,
            int totalSkipped,
            int totalChunks,
            boolean skippedDueToLock,
            List<DatasetIngestResult> results) {
    }

    private final List<CurriculumDataset> datasets;
    private final CurriculumDatasetReadiness readiness;
    private final EmbeddingStore<TextSegment> store;
    private final EmbeddingModel documentEmbeddingModel;
    private final String embeddingModelName;
    private final int dimension;

    public CurriculumEmbeddingIngestService(
            List<CurriculumDataset> datasets,
            CurriculumDatasetReadiness readiness,
            EmbeddingStore<TextSegment> store,
            EmbeddingModel documentEmbeddingModel,
            String embeddingModelName) {
        this(datasets, readiness, store, documentEmbeddingModel, embeddingModelName, CurriculumEmbeddingContract.DIMENSION);
    }

    CurriculumEmbeddingIngestService(
            List<CurriculumDataset> datasets,
            CurriculumDatasetReadiness readiness,
            EmbeddingStore<TextSegment> store,
            EmbeddingModel documentEmbeddingModel,
            String embeddingModelName,
            int dimension) {
        if (datasets == null || datasets.isEmpty()) {
            throw new IllegalArgumentException("At least one packaged curriculum dataset is required");
        }
        if (embeddingModelName == null || embeddingModelName.isBlank()) {
            throw new IllegalArgumentException("Embedding model name is required");
        }
        if (dimension != CurriculumEmbeddingContract.DIMENSION) {
            throw new IllegalArgumentException("Embedding dimension must match CurriculumEmbeddingContract.DIMENSION (768)");
        }
        this.datasets = List.copyOf(datasets);
        this.readiness = Objects.requireNonNull(readiness, "readiness is required");
        this.store = Objects.requireNonNull(store, "store is required");
        this.documentEmbeddingModel = Objects.requireNonNull(documentEmbeddingModel, "documentEmbeddingModel is required");
        this.embeddingModelName = embeddingModelName;
        this.dimension = dimension;
    }

    /** Kiểm tra độ sẵn sàng của toàn bộ 16 tập YCCĐ trong DB mà không gọi Gemini Embedding API. */
    public List<CurriculumDatasetReadiness.DatasetStatus> inspectAll() {
        return datasets.stream()
                .map(dataset -> readiness.inspect(dataset, embeddingModelName))
                .toList();
    }

    /**
     * Nạp idempotent toàn bộ các tập YCCĐ đã đóng gói (chỉ gọi API cho chunk còn thiếu).
     * Cô lập lỗi theo từng bộ dữ liệu để 1 bộ lỗi không chặn 15 bộ còn lại, đồng thời dùng advisory lock
     * để nhiều replica không cùng gọi trùng Gemini Embedding API.
     */
    public IngestSummary ingestAll() {
        Optional<CurriculumDatasetReadiness.IngestLock> lockOpt = readiness.tryAcquireIngestLock();
        if (lockOpt.isEmpty()) {
            log.info("Bỏ qua nạp YCCĐ vì một instance khác đang giữ khóa nạp (advisory lock)");
            return new IngestSummary(0, 0, 0, 0, 0, true, List.of());
        }
        try (CurriculumDatasetReadiness.IngestLock ignored = lockOpt.get()) {
            List<DatasetIngestResult> results = new ArrayList<>(datasets.size());
            int totalWritten = 0;
            int totalSkipped = 0;
            int totalChunks = 0;
            int failed = 0;

            for (CurriculumDataset dataset : datasets) {
                String version = dataset.source().datasetVersion();
                int chunkCount = dataset.chunks().size();
                totalChunks += chunkCount;
                try {
                    DatasetIngestResult result = ingestDataset(dataset);
                    results.add(result);
                    totalWritten += result.written();
                    totalSkipped += result.skipped();
                } catch (RuntimeException ex) {
                    failed++;
                    String errorSummary = safeErrorSummary(ex);
                    log.error("Nạp tập YCCĐ thất bại [datasetVersion={}, error={}]", version, errorSummary);
                    results.add(DatasetIngestResult.failed(version, chunkCount, errorSummary));
                }
            }

            log.info("Hoàn tất lượt nạp YCCĐ [datasets={}, failed={}, written={}, skipped={}, totalChunks={}, model={}]",
                    datasets.size(), failed, totalWritten, totalSkipped, totalChunks, embeddingModelName);
            return new IngestSummary(datasets.size(), failed, totalWritten, totalSkipped, totalChunks, false, List.copyOf(results));
        }
    }

    /** Nạp idempotent một tập YCCĐ cụ thể. */
    public DatasetIngestResult ingestDataset(CurriculumDataset dataset) {
        Objects.requireNonNull(dataset, "dataset is required");
        String version = dataset.source().datasetVersion();
        Set<String> existing = readiness.existingEmbeddingIds(dataset, embeddingModelName);
        Set<String> expected = dataset.chunks().stream()
                .map(chunk -> chunk.embeddingId(dataset.source(), embeddingModelName, dimension))
                .collect(Collectors.toSet());

        if (!expected.containsAll(existing)) {
            throw new IllegalStateException(
                    "Unexpected embedding rows found under datasetVersion=" + version + "; bump datasetVersion or re-audit");
        }

        List<CurriculumChunk> pending = dataset.chunks().stream()
                .filter(chunk -> !existing.contains(chunk.embeddingId(dataset.source(), embeddingModelName, dimension)))
                .toList();

        int total = dataset.chunks().size();
        int skipped = total - pending.size();
        if (pending.isEmpty()) {
            return DatasetIngestResult.success(version, 0, skipped, total);
        }

        for (int offset = 0; offset < pending.size(); offset += BATCH_SIZE) {
            List<CurriculumChunk> batch = pending.subList(offset, Math.min(offset + BATCH_SIZE, pending.size()));
            List<TextSegment> segments = batch.stream()
                    .map(chunk -> chunk.toSegment(dataset.source(), embeddingModelName))
                    .toList();
            Response<List<Embedding>> response = documentEmbeddingModel.embedAll(segments);
            List<Embedding> embeddings = response == null ? null : response.content();
            validateEmbeddings(batch.size(), embeddings);
            // gemini-embedding-001 giảm chiều về 768 cần chuẩn hóa L2 trước khi lưu pgvector.
            embeddings.forEach(Embedding::normalize);
            // Kiểm tra lại sau normalize đề phòng tràn/dưới biên float32 tạo NaN hoặc vector 0.
            validateEmbeddings(batch.size(), embeddings);
            List<String> ids = batch.stream()
                    .map(chunk -> chunk.embeddingId(dataset.source(), embeddingModelName, dimension))
                    .toList();
            store.addAll(ids, embeddings, segments);
        }

        readiness.requireComplete(dataset, embeddingModelName);
        log.info("Đã nạp tập YCCĐ [datasetVersion={}, written={}, skipped={}, total={}]",
                version, pending.size(), skipped, total);
        return DatasetIngestResult.success(version, pending.size(), skipped, total);
    }

    private void validateEmbeddings(int expectedCount, List<Embedding> embeddings) {
        if (embeddings == null || embeddings.size() != expectedCount) {
            throw new IllegalStateException("Embedding count differs from requested batch size");
        }
        for (Embedding embedding : embeddings) {
            if (embedding == null || embedding.dimension() != dimension) {
                throw new IllegalStateException("Embedding dimension differs from configured store dimension");
            }
            float[] vector = embedding.vector();
            boolean hasNonFinite = IntStream.range(0, vector.length).anyMatch(i -> !Float.isFinite(vector[i]));
            boolean allZero = IntStream.range(0, vector.length).allMatch(i -> vector[i] == 0f);
            if (hasNonFinite || allZero) {
                throw new IllegalStateException("Embedding vector contains non-finite values or is all-zero");
            }
        }
    }

    static String safeErrorSummary(Throwable ex) {
        Integer httpStatus = null;
        Throwable root = ex;
        for (int depth = 0; depth < 10 && root != null; depth++) {
            if (httpStatus == null && root instanceof HttpException http) {
                httpStatus = http.statusCode();
            }
            if (root.getCause() == null) break;
            root = root.getCause();
        }
        String name = root != null ? root.getClass().getSimpleName() : "RuntimeException";
        return httpStatus != null ? name + " HTTP " + httpStatus : name;
    }

    List<CurriculumDataset> datasets() {
        return datasets;
    }
}
