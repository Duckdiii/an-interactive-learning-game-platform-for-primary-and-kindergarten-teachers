package com.aigameplatform.backend.service.curriculum;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import dev.langchain4j.data.embedding.Embedding;
import dev.langchain4j.data.segment.TextSegment;
import dev.langchain4j.exception.HttpException;
import dev.langchain4j.model.embedding.EmbeddingModel;
import dev.langchain4j.model.output.Response;
import dev.langchain4j.store.embedding.EmbeddingSearchRequest;
import dev.langchain4j.store.embedding.EmbeddingSearchResult;
import dev.langchain4j.store.embedding.EmbeddingStore;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

class CurriculumEmbeddingIngestServiceTest {

    private static final String MODEL = "gemini-embedding-001";
    private static final int DIM = CurriculumEmbeddingContract.DIMENSION;

    private static final Set<String> V5_REQUIRED_METADATA = Set.of(
            "chunkId", "subject", "gradeLevel", "topic", "contentType",
            "sourceDocument", "sourceSha256", "sourcePdfPages", "sourcePrintedPages",
            "curriculumVersion", "datasetVersion", "embeddingModel", "outcomeText");

    /** In-memory fake DB + EmbeddingStore keeping written IDs per datasetVersion/sourceSha256/model. */
    private static final class InMemoryCurriculumStore implements EmbeddingStore<TextSegment> {
        final Map<String, Set<String>> idsByKey = new HashMap<>();
        final Map<String, Embedding> vectorsById = new LinkedHashMap<>();
        final Map<String, TextSegment> segmentsById = new LinkedHashMap<>();

        static String key(String datasetVersion, String sourceSha256, String model) {
            return datasetVersion + "|" + sourceSha256 + "|" + model;
        }

        @Override public String add(Embedding embedding) { throw new AssertionError("unused"); }
        @Override public void add(String id, Embedding embedding) { throw new AssertionError("unused"); }
        @Override public String add(Embedding embedding, TextSegment embedded) { throw new AssertionError("unused"); }
        @Override public List<String> addAll(List<Embedding> embeddings) { throw new AssertionError("unused"); }

        @Override
        public void addAll(List<String> ids, List<Embedding> embeddings, List<TextSegment> embedded) {
            for (int i = 0; i < ids.size(); i++) {
                String id = ids.get(i);
                TextSegment segment = embedded.get(i);
                String k = key(
                        segment.metadata().getString("datasetVersion"),
                        segment.metadata().getString("sourceSha256"),
                        segment.metadata().getString("embeddingModel"));
                idsByKey.computeIfAbsent(k, ignored -> new LinkedHashSet<>()).add(id);
                vectorsById.put(id, embeddings.get(i));
                segmentsById.put(id, segment);
            }
        }

        @Override
        public EmbeddingSearchResult<TextSegment> search(EmbeddingSearchRequest request) {
            return new EmbeddingSearchResult<>(List.of());
        }

        DataSource asDataSource() throws Exception {
            DataSource ds = mock(DataSource.class);
            when(ds.getConnection()).thenAnswer(inv -> {
                Connection conn = mock(Connection.class);
                when(conn.prepareStatement(anyString())).thenAnswer(pInv -> {
                    PreparedStatement ps = mock(PreparedStatement.class);
                    String[] params = new String[3];
                    org.mockito.Mockito.doAnswer(a -> {
                        params[(int) a.getArgument(0) - 1] = a.getArgument(1);
                        return null;
                    }).when(ps).setString(org.mockito.ArgumentMatchers.anyInt(), anyString());
                    when(ps.executeQuery()).thenAnswer(qInv -> {
                        List<String> rows = new ArrayList<>(idsByKey.getOrDefault(key(params[0], params[1], params[2]), Set.of()));
                        ResultSet rs = mock(ResultSet.class);
                        AtomicInteger idx = new AtomicInteger(-1);
                        when(rs.next()).thenAnswer(nInv -> idx.incrementAndGet() < rows.size());
                        when(rs.getString(1)).thenAnswer(gInv -> rows.get(idx.get()));
                        return rs;
                    });
                    return ps;
                });
                return conn;
            });
            return ds;
        }
    }

    private static EmbeddingModel fakeEmbeddingModel(AtomicInteger batchCalls, List<Integer> batchSizes) {
        return new EmbeddingModel() {
            @Override
            public Response<List<Embedding>> embedAll(List<TextSegment> segments) {
                batchCalls.incrementAndGet();
                batchSizes.add(segments.size());
                List<Embedding> out = new ArrayList<>(segments.size());
                for (int i = 0; i < segments.size(); i++) {
                    float[] v = new float[DIM];
                    v[0] = 3.0f;
                    v[1] = 4.0f; // norm = 5.0 -> sau normalize phải thành (0.6, 0.8)
                    out.add(Embedding.from(v));
                }
                return Response.from(out);
            }
        };
    }

    @Test
    void packagedDatasetsCoverAll15PrimaryScopesAndKindergartenWith653Chunks() throws Exception {
        List<CurriculumDataset> packaged = CurriculumDataset.loadPackaged();

        assertThat(packaged).hasSize(16);
        int totalChunks = packaged.stream().mapToInt(d -> d.chunks().size()).sum();
        long primaryOutcomes = packaged.stream()
                .flatMap(d -> d.chunks().stream())
                .filter(c -> c.gradeLevel() != GradeLevel.KINDERGARTEN && !c.control())
                .count();
        long primaryControls = packaged.stream()
                .flatMap(d -> d.chunks().stream())
                .filter(c -> c.gradeLevel() != GradeLevel.KINDERGARTEN && c.control())
                .count();
        long kindergartenOutcomes = packaged.stream()
                .flatMap(d -> d.chunks().stream())
                .filter(c -> c.gradeLevel() == GradeLevel.KINDERGARTEN && !c.control())
                .count();

        assertThat(totalChunks).isEqualTo(653);
        assertThat(primaryOutcomes).isEqualTo(485);
        assertThat(primaryControls).isEqualTo(34);
        assertThat(kindergartenOutcomes).isEqualTo(134);

        var catalog = new CurriculumCatalog(packaged, java.util.EnumSet.allOf(com.aigameplatform.backend.entity.enums.GameType.class));
        for (Subject subject : List.of(Subject.MATH, Subject.VIETNAMESE, Subject.ENGLISH)) {
            for (GradeLevel grade : List.of(GradeLevel.GRADE_1, GradeLevel.GRADE_2, GradeLevel.GRADE_3, GradeLevel.GRADE_4, GradeLevel.GRADE_5)) {
                assertThat(catalog.requireDataset(subject, grade)).isNotNull();
            }
        }
        assertThat(catalog.requireDataset(Subject.MATH, GradeLevel.KINDERGARTEN)).isNotNull();
        assertThat(catalog.requireDataset(Subject.VIETNAMESE, GradeLevel.KINDERGARTEN)).isNotNull();
    }

    @Test
    void ingestAllWritesAll653ChunksInBatchesWithNormalizedVectorsV5MetadataControlFlagsAndIsIdempotent() throws Exception {
        List<CurriculumDataset> packaged = CurriculumDataset.loadPackaged();
        InMemoryCurriculumStore store = new InMemoryCurriculumStore();
        CurriculumDatasetReadiness readiness = new CurriculumDatasetReadiness(store.asDataSource());
        AtomicInteger batchCalls = new AtomicInteger();
        List<Integer> batchSizes = new ArrayList<>();

        var service = new CurriculumEmbeddingIngestService(
                packaged, readiness, store, fakeEmbeddingModel(batchCalls, batchSizes), MODEL);

        assertThat(service.inspectAll()).hasSize(16).allMatch(status -> !status.complete() && status.presentChunks() == 0);

        var first = service.ingestAll();
        assertThat(first.datasetsProcessed()).isEqualTo(16);
        assertThat(first.datasetsFailed()).isZero();
        assertThat(first.skippedDueToLock()).isFalse();
        assertThat(first.totalWritten()).isEqualTo(653);
        assertThat(first.totalSkipped()).isZero();
        assertThat(first.totalChunks()).isEqualTo(653);
        assertThat(batchSizes).allSatisfy(size -> assertThat(size).isBetween(1, CurriculumEmbeddingIngestService.BATCH_SIZE));

        assertThat(store.vectorsById).hasSize(653);
        for (var entry : store.vectorsById.entrySet()) {
            float[] vec = entry.getValue().vector();
            assertThat(vec).hasSize(DIM);
            assertThat(vec[0]).isCloseTo(0.6f, org.assertj.core.data.Offset.offset(1e-4f));
            assertThat(vec[1]).isCloseTo(0.8f, org.assertj.core.data.Offset.offset(1e-4f));
        }

        long controlTrueCount = 0;
        long controlFalseCount = 0;
        for (TextSegment seg : store.segmentsById.values()) {
            Map<String, Object> meta = seg.metadata().toMap();
            assertThat(meta.keySet()).containsAll(V5_REQUIRED_METADATA);
            assertThat(meta.get("contentType")).isEqualTo("curriculum_outcome");
            if ("true".equals(meta.get("control"))) controlTrueCount++;
            else if ("false".equals(meta.get("control"))) controlFalseCount++;
        }
        assertThat(controlTrueCount).isEqualTo(34);
        assertThat(controlFalseCount).isEqualTo(619);
        assertThat(service.inspectAll()).allMatch(status -> status.complete() && status.unexpectedChunks() == 0);

        // Lần nạp 2 (idempotent): 0 lần gọi Gemini Embedding API, bỏ qua cả 653 chunks.
        int callsAfterFirst = batchCalls.get();
        var second = service.ingestAll();
        assertThat(second.totalWritten()).isZero();
        assertThat(second.totalSkipped()).isEqualTo(653);
        assertThat(batchCalls.get()).isEqualTo(callsAfterFirst);
    }

    @Test
    void partialDbResumeEmbedsOnlyMissingChunksAndIsolatesSingleDatasetFailure() throws Exception {
        CurriculumDataset mathG1 = CurriculumDataset.loadDefault();
        CurriculumDataset mathG2 = CurriculumDataset.loadFromResourceRoot("/curriculum/spike/math-grade2/");
        InMemoryCurriculumStore store = new InMemoryCurriculumStore();

        // Nạp trước 10 chunk của Toán lớp 1 để kiểm tra resume một phần.
        String mathG1Key = InMemoryCurriculumStore.key(mathG1.source().datasetVersion(), mathG1.source().sourceSha256(), MODEL);
        for (int i = 0; i < 10; i++) {
            String id = mathG1.chunks().get(i).embeddingId(mathG1.source(), MODEL, DIM);
            store.idsByKey.computeIfAbsent(mathG1Key, ignored -> new LinkedHashSet<>()).add(id);
        }
        // Gài 1 dòng lạ ở Toán lớp 2 để chỉ Toán lớp 2 thất bại, Toán lớp 1 vẫn nạp thành công.
        String mathG2Key = InMemoryCurriculumStore.key(mathG2.source().datasetVersion(), mathG2.source().sourceSha256(), MODEL);
        store.idsByKey.computeIfAbsent(mathG2Key, ignored -> new LinkedHashSet<>()).add("unexpected-rogue-uuid");

        AtomicInteger batchCalls = new AtomicInteger();
        List<Integer> batchSizes = new ArrayList<>();
        var service = new CurriculumEmbeddingIngestService(
                List.of(mathG2, mathG1), new CurriculumDatasetReadiness(store.asDataSource()),
                store, fakeEmbeddingModel(batchCalls, batchSizes), MODEL);

        var summary = service.ingestAll();

        assertThat(summary.datasetsProcessed()).isEqualTo(2);
        assertThat(summary.datasetsFailed()).isEqualTo(1);
        assertThat(summary.totalWritten()).isEqualTo(mathG1.chunks().size() - 10);
        assertThat(summary.totalSkipped()).isEqualTo(10);
        assertThat(summary.results()).extracting(CurriculumEmbeddingIngestService.DatasetIngestResult::succeeded)
                .containsExactly(false, true);
    }

    @Test
    void ingestRejectsZeroNaNWrongDimensionAndNullResponses() throws Exception {
        CurriculumDataset mathG1 = CurriculumDataset.loadDefault();
        InMemoryCurriculumStore store = new InMemoryCurriculumStore();
        CurriculumDatasetReadiness readiness = new CurriculumDatasetReadiness(store.asDataSource());

        EmbeddingModel zeroVectorModel = new EmbeddingModel() {
            @Override public Response<List<Embedding>> embedAll(List<TextSegment> segments) {
                return Response.from(segments.stream().map(s -> Embedding.from(new float[DIM])).toList());
            }
        };
        assertThatThrownBy(() -> new CurriculumEmbeddingIngestService(List.of(mathG1), readiness, store, zeroVectorModel, MODEL)
                .ingestDataset(mathG1))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("all-zero");

        EmbeddingModel wrongDimModel = new EmbeddingModel() {
            @Override public Response<List<Embedding>> embedAll(List<TextSegment> segments) {
                return Response.from(segments.stream().map(s -> Embedding.from(new float[] {1.0f, 2.0f})).toList());
            }
        };
        assertThatThrownBy(() -> new CurriculumEmbeddingIngestService(List.of(mathG1), readiness, store, wrongDimModel, MODEL)
                .ingestDataset(mathG1))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("dimension");

        EmbeddingModel nanModel = new EmbeddingModel() {
            @Override public Response<List<Embedding>> embedAll(List<TextSegment> segments) {
                float[] v = new float[DIM];
                v[0] = Float.NaN;
                return Response.from(segments.stream().map(s -> Embedding.from(v)).toList());
            }
        };
        assertThatThrownBy(() -> new CurriculumEmbeddingIngestService(List.of(mathG1), readiness, store, nanModel, MODEL)
                .ingestDataset(mathG1))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("non-finite");

        EmbeddingModel nullResponseModel = new EmbeddingModel() {
            @Override public Response<List<Embedding>> embedAll(List<TextSegment> segments) {
                return null;
            }
        };
        assertThatThrownBy(() -> new CurriculumEmbeddingIngestService(List.of(mathG1), readiness, store, nullResponseModel, MODEL)
                .ingestDataset(mathG1))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("count");
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void autoIngestRunnerHandlesSuccessAndNeverLeaksSecretsOnWrappedHttpOrSqlErrors(CapturedOutput output) {
        CurriculumEmbeddingIngestService ingestService = mock(CurriculumEmbeddingIngestService.class);
        HttpException wrappedHttp = new HttpException(429, "CANARY_GEMINI_QUOTA_SECRET_KEY");
        wrappedHttp.initCause(new SQLException("CANARY_SQL_SECRET"));
        when(ingestService.ingestAll())
                .thenReturn(new CurriculumEmbeddingIngestService.IngestSummary(16, 0, 0, 653, 653, false, List.of()))
                .thenThrow(new RuntimeException("jdbc:postgresql://secret-db-host:5432/postgres", wrappedHttp))
                .thenThrow(new IllegalStateException("wrapper", new SQLException("CANARY_DB_PASSWORD_999")));

        var beans = new StaticListableBeanFactory();
        beans.addBean("ingest", ingestService);
        var runner = new CurriculumAutoIngestRunner(
                beans.getBeanProvider(CurriculumEmbeddingIngestService.class), Runnable::run);

        runner.run(new DefaultApplicationArguments());
        runner.run(new DefaultApplicationArguments());
        runner.run(new DefaultApplicationArguments());

        assertThat(output.getAll())
                .contains("skipped=653")
                .contains("HTTP 429")
                .contains("SQLException")
                .doesNotContain("CANARY_GEMINI_QUOTA_SECRET_KEY")
                .doesNotContain("CANARY_SQL_SECRET")
                .doesNotContain("CANARY_DB_PASSWORD_999")
                .doesNotContain("secret-db-host");
    }
}
