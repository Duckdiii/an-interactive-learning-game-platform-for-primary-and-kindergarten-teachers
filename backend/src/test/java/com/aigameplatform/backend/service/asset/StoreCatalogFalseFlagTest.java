package com.aigameplatform.backend.service.asset;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.service.factory.GameAssetCatalog;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/** Cả kho Supabase được nạp (khác AssetRetrieverEvalTest chỉ dùng danh mục repo): câu thường không được ra hình cờ. */
class StoreCatalogFalseFlagTest {

    private final GameAssetCatalog catalog = new GameAssetCatalog(JsonMapper.builder().build(), "https://abc.supabase.co/storage/v1/object/public/game-assets");
    private final KeywordAssetRetriever retriever = new KeywordAssetRetriever(catalog);

    private List<String> flagsFor(String phrase) {
        return retriever.match(phrase).stream().map(m -> catalog.find(m.assetId()).label())
                .filter(label -> label.startsWith("Cờ")).toList();
    }

    @Test
    void everydayPhrasesDoNotFindFlags() {
        List<String> phrases = List.of("chia ba lần", "đậu Hà Lan", "mặc áo ấm", "hai lần ba", "áo mưa", "bà lan ra vườn");
        for (String phrase : phrases) {
            var flags = flagsFor(phrase);
            assertThat(flags).as(phrase).isEmpty();
        }
    }

    @Test
    void phrasesThatOnlyMatchWithoutDiacriticsDoNotFindPictures() {
        List<String> phrases = List.of("cây có mấy quả", "bạn tính xem", "bật mí con vật bí ẩn", "cây có bốn lá",
                "thuyền đi qua đảo", "ngọn đồi đẹp", "bé đi qua lề đường", "cuộc thi đua leo núi");
        List<String> risky = List.of("palm-tree", "abacus", "noodles", "clover", "peach", "sandal", "pear", "cucumber");
        for (String phrase : phrases) {
            assertThat(retriever.match(phrase)).as(phrase)
                    .noneMatch(m -> risky.stream().anyMatch(item -> m.assetId().startsWith("fluent-") && m.assetId().endsWith("-" + item)));
        }
    }

    @Test
    void realFlagRequestStillFindsFlag() {
        assertThat(flagsFor("lá cờ Việt Nam")).isNotEmpty();
    }

    @Test
    void storeCatalogIsActuallyLoaded() {
        assertThat(catalog.entries()).anyMatch(e -> e.id().startsWith("kenney-"));
    }
}
