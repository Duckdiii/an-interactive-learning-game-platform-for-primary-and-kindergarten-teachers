package com.aigameplatform.backend.service.media;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.dto.dsl.ImageChoiceDsl;
import com.aigameplatform.backend.service.factory.GameAssetCatalog;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class AudioVisualImageCatalogTest {
    private final NotoEmojiCatalog noto = new NotoEmojiCatalog();

    @Test
    void acceptsExactHandwashingPicturesAndRejectsSwappedLabels() {
        String scrub = "/assets/custom/handwashing-v1/scrub.png";
        String rinse = "/assets/custom/handwashing-v1/rinse.png";
        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl("Chà tay", scrub), noto)).contains(scrub);
        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl("Xả sạch bọt", rinse), noto)).contains(rinse);
        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl("Chà tay", rinse), noto)).isEmpty();
    }

    @Test
    void checksBothLabelAndExactPathOfApprovedSeedImages() {
        String sprout = "/assets/custom/seed-to-fruit-v1/sprout.png";
        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl("Hạt nảy mầm", sprout), noto))
                .contains(sprout);
        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl("Cây táo non", sprout), noto)).isEmpty();
        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl("Hạt nảy mầm", sprout + "?v=2"), noto)).isEmpty();
        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl("Hạt nảy mầm", "https://example.com/sprout.png"), noto)).isEmpty();
    }

    @Test
    void acceptsProjectCatalogPicturesWithTheirExactLabelAndRejectsThemWithoutTheProjectCatalog() {
        var project = new GameAssetCatalog(JsonMapper.builder().build(), "");
        var withProject = new NotoEmojiCatalog(project);
        var scale = project.entries().stream().filter(entry -> entry.label().equals("Cái cân")).findFirst().orElseThrow();

        assertThat(withProject.find(scale.id())).isPresent();
        assertThat(noto.find(scale.id())).isEmpty();
        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl("Cái cân", scale.url()), withProject)).isPresent();
        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl("Cái khăn", scale.url()), withProject)).isEmpty();
        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl("Cái cân", scale.url()), noto)).isEmpty();
    }

    @Test
    void sameObjectInTwoStylesIsOneConcept() {
        var project = new GameAssetCatalog(JsonMapper.builder().build(), "");
        var withProject = new NotoEmojiCatalog(project);
        var byLabel = project.entries().stream().collect(java.util.stream.Collectors.groupingBy(
                com.aigameplatform.backend.service.factory.GameAssetCatalog.Entry::label));
        var twoStyles = byLabel.values().stream().filter(list -> list.size() > 1).findFirst().orElseThrow();
        var first = twoStyles.get(0);
        var second = twoStyles.get(1);

        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl(first.label(), first.url()), withProject))
                .isEqualTo(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl(second.label(), second.url()), withProject));
    }

    @Test
    void keepsExistingConceptIdsForNotoVariants() {
        var face = noto.find("cat-face").orElseThrow();
        var smiling = noto.find("cat-smiling").orElseThrow();
        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl(face.label(), face.imageUrl()), noto))
                .isEqualTo(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl(smiling.label(), smiling.imageUrl()), noto))
                .contains("cat");
    }
}
