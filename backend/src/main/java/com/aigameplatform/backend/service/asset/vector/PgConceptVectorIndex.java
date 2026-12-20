package com.aigameplatform.backend.service.asset.vector;

import com.aigameplatform.backend.service.asset.concept.Concept;
import com.aigameplatform.backend.service.asset.concept.ConceptGraph;
import dev.langchain4j.data.embedding.Embedding;
import dev.langchain4j.data.segment.TextSegment;
import dev.langchain4j.model.embedding.EmbeddingModel;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Chỉ mục vector của khái niệm hình trong bảng {@code asset_concept_embeddings}. Khi app sẵn sàng, chỉ embed khái niệm còn thiếu
 * (hoặc dựng bằng mô hình khác): lần chạy thường không tốn gọi API. Lỗi ở đây không làm app hỏng, chỉ làm bước vector bỏ cuộc.
 */
@Component
@ConditionalOnProperty(name = "app.assets.vector.enabled", havingValue = "true")
public class PgConceptVectorIndex implements ConceptVectorIndex {

    private static final Logger log = LoggerFactory.getLogger(PgConceptVectorIndex.class);
    private static final int BATCH = 50;
    private static final int MAX_ATTEMPTS = 4;

    private final EmbeddingModel embeddingModel;
    private final JdbcTemplate jdbc;
    private final ConceptGraph graph;
    private final String modelName;
    private final long batchPauseMs;
    private final long retryWaitMs;

    public PgConceptVectorIndex(@Qualifier("assetEmbeddingModel") EmbeddingModel embeddingModel, JdbcTemplate jdbc, ConceptGraph graph,
                                @Value("${app.assets.vector.embedding-model:gemini-embedding-001}") String modelName,
                                @Value("${app.assets.vector.batch-pause-ms:2000}") long batchPauseMs,
                                @Value("${app.assets.vector.retry-wait-ms:40000}") long retryWaitMs) {
        this.embeddingModel = embeddingModel;
        this.jdbc = jdbc;
        this.graph = graph;
        this.modelName = modelName;
        this.batchPauseMs = batchPauseMs;
        this.retryWaitMs = retryWaitMs;
    }

    /** Văn bản đem embed của một khái niệm: tên và đồng nghĩa, vì đó là cách người ta gọi vật. */
    static String sourceText(Concept concept) {
        return concept.synonyms().isEmpty() ? concept.labelVi() : concept.labelVi() + "; " + String.join("; ", concept.synonyms());
    }

    /** Chạy ở luồng riêng: nghỉ giữa lô và thử lại khi 429 có thể kéo dài nhiều phút, không được giữ luồng khởi động. */
    @EventListener(ApplicationReadyEvent.class)
    public void reindexInBackground() {
        Thread.ofVirtual().name("asset-concept-reindex").start(this::reindexMissing);
    }

    public void reindexMissing() {
        try {
            Map<String, String> stored = new HashMap<>();
            jdbc.query("SELECT concept_id, source_text, model FROM public.asset_concept_embeddings",
                    rs -> { if (modelName.equals(rs.getString("model"))) stored.put(rs.getString("concept_id"), rs.getString("source_text")); });
            List<Concept> todo = graph.concepts().stream().filter(c -> !c.assets().isEmpty())
                    .filter(c -> !sourceText(c).equals(stored.get(c.id()))).toList();
            for (int from = 0; from < todo.size(); from += BATCH) {
                List<Concept> batch = todo.subList(from, Math.min(todo.size(), from + BATCH));
                if (from > 0) sleep(batchPauseMs);
                List<Embedding> vectors = embedWithRetry(batch.stream().map(c -> TextSegment.from(sourceText(c))).toList());
                for (int i = 0; i < batch.size(); i++) {
                    jdbc.update("""
                            INSERT INTO public.asset_concept_embeddings (concept_id, model, source_text, embedding)
                            VALUES (?, ?, ?, CAST(? AS extensions.vector))
                            ON CONFLICT (concept_id) DO UPDATE SET model = EXCLUDED.model, source_text = EXCLUDED.source_text,
                                embedding = EXCLUDED.embedding, updated_at = now()""",
                            batch.get(i).id(), modelName, sourceText(batch.get(i)), literal(vectors.get(i)));
                }
            }
            // Khái niệm đã xóa hoặc mất hết hình thì bỏ hàng cũ: không để nó chiếm hạng nhất hoặc hạng nhì làm bước vector bỏ cuộc oan.
            java.util.Set<String> live = graph.concepts().stream().filter(c -> !c.assets().isEmpty()).map(Concept::id).collect(Collectors.toSet());
            stored.keySet().stream().filter(id -> !live.contains(id))
                    .forEach(id -> jdbc.update("DELETE FROM public.asset_concept_embeddings WHERE concept_id = ?", id));
            log.info("Chỉ mục vector khái niệm hình: thêm hoặc làm mới {} khái niệm", todo.size());
        } catch (RuntimeException e) {
            log.warn("Không dựng được chỉ mục vector khái niệm hình, bước vector sẽ bỏ cuộc: {}", e.toString());
        }
    }

    /** Gemini giới hạn số câu nhúng mỗi phút (429): lô lỗi thì chờ rồi thử lại, hết lượt mới bỏ cuộc (các lô đã xong vẫn được lưu). */
    private List<Embedding> embedWithRetry(List<TextSegment> segments) {
        for (int attempt = 1; ; attempt++) {
            try {
                return embeddingModel.embedAll(segments).content();
            } catch (RuntimeException e) {
                if (attempt >= MAX_ATTEMPTS) throw e;
                log.warn("Nhúng lô khái niệm hình lỗi (lần {}/{}), chờ {} ms rồi thử lại: {}", attempt, MAX_ATTEMPTS, retryWaitMs, e.toString());
                sleep(retryWaitMs);
            }
        }
    }

    private static void sleep(long millis) {
        if (millis <= 0) return;
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Bị ngắt khi chờ giữa các lô nhúng", e);
        }
    }

    @Override
    public List<Scored> nearest(String text, int limit) {
        if (text == null || text.isBlank()) return List.of();
        try {
            String query = literal(embeddingModel.embed(text.strip()).content());
            return jdbc.query("""
                    SELECT concept_id, 1 - (embedding OPERATOR(extensions.<=>) CAST(? AS extensions.vector)) AS similarity
                    FROM public.asset_concept_embeddings WHERE model = ?
                    ORDER BY embedding OPERATOR(extensions.<=>) CAST(? AS extensions.vector) LIMIT ?""",
                    (rs, row) -> new Scored(rs.getString("concept_id"), rs.getDouble("similarity")), query, modelName, query, limit);
        } catch (RuntimeException e) {
            log.warn("Tra vector khái niệm hình lỗi, bỏ cuộc: {}", e.toString());
            return List.of();
        }
    }

    private static String literal(Embedding embedding) {
        float[] v = embedding.vector();
        List<String> parts = new ArrayList<>(v.length);
        for (float f : v) parts.add(Float.toString(f));
        return parts.stream().collect(Collectors.joining(",", "[", "]"));
    }
}
