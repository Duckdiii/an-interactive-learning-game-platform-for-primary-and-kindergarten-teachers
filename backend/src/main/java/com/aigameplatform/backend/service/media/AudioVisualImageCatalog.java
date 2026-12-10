package com.aigameplatform.backend.service.media;

import com.aigameplatform.backend.dto.dsl.ImageChoiceDsl;
import java.util.Map;
import java.util.Optional;

/** Exact URL and label pairs eligible for catalog-based audio-visual review. */
public final class AudioVisualImageCatalog {
    private static final String SEED_PACK = "/assets/custom/seed-to-fruit-v1/";
    private static final Map<String, String> SEED_LABELS = Map.of(
            SEED_PACK + "seed.png", "Hạt táo",
            SEED_PACK + "sprout.png", "Hạt nảy mầm",
            SEED_PACK + "sapling.png", "Cây táo non",
            SEED_PACK + "fruit-tree.png", "Cây táo có quả");

    private AudioVisualImageCatalog() { }

    public static Optional<String> conceptFor(ImageChoiceDsl choice, NotoEmojiCatalog noto) {
        if (choice == null || choice.imageUrl() == null || choice.visualPrompt() == null) return Optional.empty();
        String url = choice.imageUrl();
        if (choice.visualPrompt().equals(SEED_LABELS.get(url))) return Optional.of(url);
        return noto.assets().stream()
                .filter(asset -> asset.imageUrl().equals(url) && asset.label().equals(choice.visualPrompt()))
                .map(NotoEmojiCatalog.Asset::conceptId)
                .findFirst();
    }
}
