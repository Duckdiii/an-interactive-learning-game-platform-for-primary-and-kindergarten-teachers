package com.aigameplatform.backend.service.media;

import com.aigameplatform.backend.dto.dsl.ImageChoiceDsl;
import java.util.Map;
import java.util.Optional;

/** Exact URL and label pairs eligible for catalog-based audio-visual review. */
public final class AudioVisualImageCatalog {
    private static final String SEED_PACK = "/assets/custom/seed-to-fruit-v1/";
    private static final String HANDWASHING_PACK = "/assets/custom/handwashing-v1/";
    private static final Map<String, String> PACK_LABELS = Map.of(
            SEED_PACK + "seed.png", "Hạt táo",
            SEED_PACK + "sprout.png", "Hạt nảy mầm",
            SEED_PACK + "sapling.png", "Cây táo non",
            SEED_PACK + "fruit-tree.png", "Cây táo có quả",
            HANDWASHING_PACK + "soap.png", "Lấy xà phòng",
            HANDWASHING_PACK + "scrub.png", "Chà tay",
            HANDWASHING_PACK + "rinse.png", "Xả sạch bọt");

    private static final Map<String, String> COLOR_LABELS = Map.of(
            "/assets/shapes/circle-red.svg", "Màu đỏ",
            "/assets/shapes/circle-blue.svg", "Màu xanh dương",
            "/assets/shapes/circle-yellow.svg", "Màu vàng",
            "/assets/shapes/circle-green.svg", "Màu xanh lá",
            "/assets/shapes/circle-orange.svg", "Màu cam",
            "/assets/shapes/circle-purple.svg", "Màu tím",
            "/assets/shapes/circle-pink.svg", "Màu hồng",
            "/assets/shapes/circle-black.svg", "Màu đen");

    private AudioVisualImageCatalog() { }

    public static Optional<String> conceptFor(ImageChoiceDsl choice, NotoEmojiCatalog noto) {
        if (choice == null || choice.imageUrl() == null || choice.visualPrompt() == null) return Optional.empty();
        String url = choice.imageUrl();
        if (choice.visualPrompt().equals(PACK_LABELS.get(url)) || choice.visualPrompt().equals(COLOR_LABELS.get(url)))
            return Optional.of(url);
        return noto.findByUrlAndLabel(url, choice.visualPrompt()).map(NotoEmojiCatalog.Asset::conceptId);
    }
}
