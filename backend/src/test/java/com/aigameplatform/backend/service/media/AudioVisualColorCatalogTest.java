package com.aigameplatform.backend.service.media;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.dto.dsl.ImageChoiceDsl;
import com.aigameplatform.backend.service.factory.GameAssetCatalog;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/** Nhãn ô màu chép ở hai nơi (danh mục hình và danh mục rà): lệch là bài nhận biết màu lại bị từ chối. */
class AudioVisualColorCatalogTest {
    @Test
    void everyColorSwatchOfTheAssetCatalogIsReviewable() {
        var colors = new GameAssetCatalog(JsonMapper.builder().build(), "").entries().stream()
                .filter(entry -> entry.id().startsWith("color-")).toList();

        assertThat(colors).hasSize(8);
        colors.forEach(entry -> assertThat(AudioVisualImageCatalog
                .conceptFor(new ImageChoiceDsl(entry.label(), entry.url()), null)).as(entry.id()).isPresent());
    }
}
