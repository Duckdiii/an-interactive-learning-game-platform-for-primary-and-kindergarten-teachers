package com.aigameplatform.backend.service.asset;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.service.factory.GameAssetCatalog;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class AssetManifestTest {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();
    private final AssetManifest manifest = new AssetManifest(MAPPER);

    @Test
    void everyFileHasExactlyOneRoleAndOneId() {
        assertThat(manifest.items()).hasSize(1030);
        assertThat(manifest.items().stream().map(AssetManifest.Item::id).distinct()).hasSize(1030);
        assertThat(manifest.byRole("object")).hasSize(580);
        assertThat(manifest.byRole("learning-set")).hasSize(300);
        assertThat(manifest.items()).allSatisfy(item -> assertThat(item.path()).startsWith("graphics/cartoon/"));
        assertThat(manifest.byRole("object")).allSatisfy(item -> assertThat(item.path()).endsWith("/soft-cartoon-" + item.path().split("/")[3] + ".png"));
    }

    @Test
    void everyObjectAndLearningSetImageIsInTheKeywordCatalogAndNothingElseIs() {
        GameAssetCatalog catalog = new GameAssetCatalog(MAPPER, "https://abc.supabase.co/storage/v1/object/public/game-assets");
        Set<String> inCatalog = new HashSet<>();
        catalog.entries().stream().filter(e -> e.family().equals("soft-cartoon")).forEach(e -> inCatalog.add(e.id()));

        assertThat(java.util.stream.Stream.concat(manifest.byRole("object").stream(), manifest.byRole("learning-set").stream()).map(AssetManifest.Item::id))
                .containsExactlyInAnyOrderElementsOf(inCatalog);
    }

    @Test
    void learningSetsPointOnlyToImagesThatCarryThatSet() {
        assertThat(manifest.learningSets()).hasSize(50);
        for (AssetManifest.LearningSet set : manifest.learningSets()) {
            assertThat(set.ids()).as(set.batch()).isNotEmpty().allSatisfy(id -> {
                AssetManifest.Item item = manifest.find(id);
                assertThat(item).as(id).isNotNull();
                assertThat(item.sets()).as(id).contains(set.batch());
            });
        }
    }
}
