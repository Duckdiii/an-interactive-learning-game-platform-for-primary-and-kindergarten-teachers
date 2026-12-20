package com.aigameplatform.backend.service.asset.vector;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.db.AbstractPostgresTest;
import com.aigameplatform.backend.service.asset.concept.Concept;
import com.aigameplatform.backend.service.asset.concept.ConceptGraph;
import dev.langchain4j.data.embedding.Embedding;
import dev.langchain4j.data.segment.TextSegment;
import dev.langchain4j.model.embedding.EmbeddingModel;
import dev.langchain4j.model.output.Response;
import java.util.List;
import java.util.Random;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * SQL pgvector của chỉ mục khái niệm hình trên PostgreSQL thật (Testcontainers, cần Docker): kiểu {@code extensions.vector},
 * toán tử {@code extensions.<=>}, upsert, xóa dòng cũ và đổi mô hình. Mô hình embedding là giả (vector ngẫu nhiên cố định theo văn bản), không gọi Gemini.
 */
class PgConceptVectorIndexPostgresTest extends AbstractPostgresTest {

    @Autowired JdbcTemplate jdbc;
    @Autowired ConceptGraph graph;

    @BeforeEach
    void emptyTable() {
        jdbc.update("DELETE FROM public.asset_concept_embeddings");
    }

    /** Cùng văn bản luôn ra cùng vector 768 chiều; văn bản khác nhau gần như trực giao nên hạng nhất là chính nó. */
    static class FakeEmbeddingModel implements EmbeddingModel {
        final AtomicInteger embedded = new AtomicInteger();

        @Override
        public Response<List<Embedding>> embedAll(List<TextSegment> segments) {
            embedded.addAndGet(segments.size());
            return Response.from(segments.stream().map(s -> vectorOf(s.text())).toList());
        }

        static Embedding vectorOf(String text) {
            Random random = new Random(text.hashCode());
            float[] v = new float[768];
            for (int i = 0; i < v.length; i++) v[i] = (float) random.nextGaussian();
            return Embedding.from(v);
        }
    }

    private long rows() {
        return jdbc.queryForObject("SELECT count(*) FROM public.asset_concept_embeddings", Long.class);
    }

    private long indexable() {
        return graph.concepts().stream().filter(c -> !c.assets().isEmpty()).count();
    }

    private PgConceptVectorIndex index(FakeEmbeddingModel model, String modelName) {
        return new PgConceptVectorIndex(model, jdbc, graph, modelName, 0, 0);
    }

    @Test
    void indexesEveryConceptWithAssetsAndSkipsThemOnTheNextRun() {
        FakeEmbeddingModel model = new FakeEmbeddingModel();
        PgConceptVectorIndex index = index(model, "fake-1");

        index.reindexMissing();
        assertThat(rows()).isEqualTo(indexable());
        assertThat(model.embedded.get()).isEqualTo((int) indexable());

        index.reindexMissing();
        assertThat(model.embedded.get()).as("lần chạy lại không embed gì").isEqualTo((int) indexable());
        assertThat(rows()).isEqualTo(indexable());
    }

    @Test
    void nearestReturnsTheConceptWhoseTextWasQueriedFirstWithDescendingSimilarity() {
        PgConceptVectorIndex index = index(new FakeEmbeddingModel(), "fake-1");
        index.reindexMissing();
        // Chọn khái niệm có văn bản nhúng duy nhất để hạng nhất không mơ hồ.
        Concept target = graph.concepts().stream().filter(c -> !c.assets().isEmpty())
                .filter(c -> graph.concepts().stream().filter(o -> !o.assets().isEmpty())
                        .filter(o -> PgConceptVectorIndex.sourceText(o).equals(PgConceptVectorIndex.sourceText(c))).count() == 1)
                .findFirst().orElseThrow();

        List<ConceptVectorIndex.Scored> top = index.nearest(PgConceptVectorIndex.sourceText(target), 3);

        assertThat(top).hasSize(3);
        assertThat(top.getFirst().conceptId()).isEqualTo(target.id());
        assertThat(top.getFirst().similarity()).isGreaterThan(0.999);
        assertThat(top.get(1).similarity()).isLessThan(0.5);
        assertThat(top.get(1).similarity()).isGreaterThanOrEqualTo(top.get(2).similarity());
    }

    @Test
    void staleRowsOfRemovedConceptsAreDeleted() {
        PgConceptVectorIndex index = index(new FakeEmbeddingModel(), "fake-1");
        index.reindexMissing();
        jdbc.update("INSERT INTO public.asset_concept_embeddings (concept_id, model, source_text, embedding) VALUES (?, ?, ?, CAST(? AS extensions.vector))",
                "removed.concept", "fake-1", "khái niệm đã xóa", "[1" + ",0".repeat(767) + "]");
        assertThat(rows()).isEqualTo(indexable() + 1);

        index.reindexMissing();

        assertThat(rows()).isEqualTo(indexable());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM public.asset_concept_embeddings WHERE concept_id = 'removed.concept'", Long.class)).isZero();
    }

    @Test
    void changingTheEmbeddingModelReembedsEverythingAndOldModelRowsStopMatching() {
        FakeEmbeddingModel first = new FakeEmbeddingModel();
        PgConceptVectorIndex oldIndex = index(first, "fake-1");
        oldIndex.reindexMissing();
        FakeEmbeddingModel second = new FakeEmbeddingModel();
        PgConceptVectorIndex newIndex = index(second, "fake-2");

        newIndex.reindexMissing();

        assertThat(second.embedded.get()).isEqualTo((int) indexable());
        assertThat(rows()).isEqualTo(indexable());
        assertThat(jdbc.queryForObject("SELECT count(DISTINCT model) FROM public.asset_concept_embeddings", Long.class)).isEqualTo(1);
        assertThat(oldIndex.nearest("con chó", 2)).as("dòng của mô hình cũ không còn khớp").isEmpty();
        assertThat(newIndex.nearest("con chó", 2)).hasSize(2);
    }

    /** Lô đầu lỗi hai lần (như 429) rồi qua: chỉ mục vẫn đủ, và lô lỗi không để lại dòng nửa chừng. */
    @Test
    void aFailingBatchIsRetriedAndTheIndexStillCompletes() {
        FakeEmbeddingModel flaky = new FakeEmbeddingModel() {
            int failures = 2;

            @Override
            public Response<List<Embedding>> embedAll(List<TextSegment> segments) {
                if (failures-- > 0) throw new IllegalStateException("429 Too Many Requests");
                return super.embedAll(segments);
            }
        };

        index(flaky, "fake-1").reindexMissing();

        assertThat(rows()).isEqualTo(indexable());
    }

    @Test
    void whenEveryAttemptFailsTheBatchesAlreadyStoredAreKeptAndTheNextRunFinishesTheRest() {
        FakeEmbeddingModel model = new FakeEmbeddingModel();
        int batches = (int) Math.ceil(indexable() / 50.0);
        FakeEmbeddingModel failsOnLastBatch = new FakeEmbeddingModel() {
            int call = 0;

            @Override
            public Response<List<Embedding>> embedAll(List<TextSegment> segments) {
                if (++call >= batches) throw new IllegalStateException("429 Too Many Requests"); // lô cuối luôn lỗi, kể cả khi thử lại
                return super.embedAll(segments);
            }
        };

        index(failsOnLastBatch, "fake-1").reindexMissing();
        assertThat(rows()).isEqualTo(Math.min(indexable(), 50L * (batches - 1)));

        index(model, "fake-1").reindexMissing();
        assertThat(rows()).isEqualTo(indexable());
    }

    @Test
    void blankQueryReturnsNothingWithoutTouchingTheDatabase() {
        assertThat(index(new FakeEmbeddingModel(), "fake-1").nearest("  ", 2)).isEmpty();
    }
}
