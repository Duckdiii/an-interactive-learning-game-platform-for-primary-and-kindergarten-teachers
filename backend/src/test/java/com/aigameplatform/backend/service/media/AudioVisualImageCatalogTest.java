package com.aigameplatform.backend.service.media;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.dto.dsl.ImageChoiceDsl;
import org.junit.jupiter.api.Test;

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
    void keepsExistingConceptIdsForNotoVariants() {
        var face = noto.find("cat-face").orElseThrow();
        var smiling = noto.find("cat-smiling").orElseThrow();
        assertThat(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl(face.label(), face.imageUrl()), noto))
                .isEqualTo(AudioVisualImageCatalog.conceptFor(new ImageChoiceDsl(smiling.label(), smiling.imageUrl()), noto))
                .contains("cat");
    }
}
