package com.aigameplatform.backend.service.asset.vector;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.service.asset.binding.CellContext;
import com.aigameplatform.backend.service.asset.binding.VectorConceptResolver;
import com.aigameplatform.backend.service.asset.concept.ConceptGraph;
import com.aigameplatform.backend.service.factory.GameAssetCatalog;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/** Chỉ mục vector giả: không gọi Gemini hay DB thật. */
class VectorConceptResolverTest {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();
    private final GameAssetCatalog catalog = new GameAssetCatalog(MAPPER, "");
    private final ConceptGraph graph = new ConceptGraph(MAPPER, catalog);

    private VectorConceptResolver resolverWith(List<ConceptVectorIndex.Scored> answer) {
        return new VectorConceptResolver((text, limit) -> answer, graph, catalog, 0.8, 0.03);
    }

    private static CellContext cell(String text) {
        return new CellContext("/questions/0", text, null, null);
    }

    @Test
    void acceptsAClearWinnerAndOffersEveryStyleOfTheConcept() {
        var decision = resolverWith(List.of(new ConceptVectorIndex.Scored("animal.cat", 0.91), new ConceptVectorIndex.Scored("animal.dog", 0.7)))
                .resolve(cell("chú mèo con ngủ")).orElseThrow();

        assertThat(decision.route()).isEqualTo("vector");
        assertThat(decision.candidates()).extracting(c -> c.assetId()).contains("anim-cat", "fluent-animal-cat");
        assertThat(decision.score()).isEqualTo(91);
    }

    @Test
    void givesUpWhenTooFarOrTooCloseToTheRunnerUpOrNothingFound() {
        assertThat(resolverWith(List.of(new ConceptVectorIndex.Scored("animal.cat", 0.7))).resolve(cell("x"))).isEmpty();
        assertThat(resolverWith(List.of(new ConceptVectorIndex.Scored("animal.cat", 0.9), new ConceptVectorIndex.Scored("animal.dog", 0.89)))
                .resolve(cell("x"))).isEmpty();
        assertThat(resolverWith(List.of()).resolve(cell("x"))).isEmpty();
        // Nút nhóm không có hình thì không chọn được.
        assertThat(resolverWith(List.of(new ConceptVectorIndex.Scored("animal", 0.95))).resolve(cell("x"))).isEmpty();
    }
}
