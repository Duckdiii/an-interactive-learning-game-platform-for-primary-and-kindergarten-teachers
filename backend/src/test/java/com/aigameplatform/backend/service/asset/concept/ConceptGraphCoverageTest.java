package com.aigameplatform.backend.service.asset.concept;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.service.factory.GameAssetCatalog;
import tools.jackson.databind.json.JsonMapper;
import org.junit.jupiter.api.Test;

/** Mọi hình của danh mục thuộc đúng một khái niệm; chưa cấu hình kho thì app vẫn khởi động (hình kho bị bỏ khỏi khái niệm). */
class ConceptGraphCoverageTest {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();
    private static final String STORE = "https://abc.supabase.co/storage/v1/object/public/game-assets";

    @Test
    void everyImageOfTheFullCatalogBelongsToAConcept() {
        GameAssetCatalog catalog = new GameAssetCatalog(MAPPER, STORE);
        ConceptGraph graph = new ConceptGraph(MAPPER, catalog);

        var orphans = catalog.entries().stream().filter(e -> graph.conceptOf(e.id()).isEmpty()).map(GameAssetCatalog.Entry::id).toList();
        assertThat(orphans).as("hình chưa thuộc khái niệm nào").isEmpty();
        assertThat(graph.concepts().size()).isGreaterThan(800);
    }

    @Test
    void withoutAStoreTheGraphStillLoadsAndKeepsOnlyUsableImages() {
        GameAssetCatalog repoOnly = new GameAssetCatalog(MAPPER, "");
        ConceptGraph graph = new ConceptGraph(MAPPER, repoOnly);

        graph.concepts().forEach(c -> c.assets().forEach(id -> assertThat(repoOnly.find(id)).as(id).isNotNull()));
        assertThat(graph.conceptOf("anim-cat")).isPresent();
    }

    @Test
    void softCartoonVariantsJoinTheSameConceptAsTheOldImageOfTheSameLabel() {
        GameAssetCatalog catalog = new GameAssetCatalog(MAPPER, STORE);
        ConceptGraph graph = new ConceptGraph(MAPPER, catalog);

        var cat = graph.conceptOf("fluent-animal-cat").orElseThrow();
        assertThat(cat.assets()).contains("soft-cartoon-animal-cat");
    }
}
