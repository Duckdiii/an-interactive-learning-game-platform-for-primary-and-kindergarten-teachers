package com.aigameplatform.backend.service.asset;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.service.factory.GameAssetCatalog;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/** Hình soft-cartoon vào bộ chọn chung: gõ tên hình thì ra đúng khái niệm, không hòa điểm với khái niệm khác. */
class SoftCartoonCatalogTest {

    private final GameAssetCatalog catalog = new GameAssetCatalog(JsonMapper.builder().build(),
            "https://abc.supabase.co/storage/v1/object/public/game-assets");
    private final KeywordAssetRetriever retriever = new KeywordAssetRetriever(catalog);

    private List<GameAssetCatalog.Entry> soft() {
        return catalog.entries().stream().filter(e -> e.family().equals("soft-cartoon")).toList();
    }

    @Test
    void allSoftCartoonImagesAreLoadedAlongsideOldOnes() {
        assertThat(soft()).hasSize(880);
        assertThat(catalog.entries()).anyMatch(e -> e.id().startsWith("kenney-"));
    }

    @Test
    void typingTheLabelNeverTiesWithAnotherConcept() {
        List<String> problems = new ArrayList<>();
        for (GameAssetCatalog.Entry entry : soft()) {
            String text = entry.label().replaceAll("\\s*\\(.*\\)", "");
            List<AssetMatch> matches = retriever.match(text);
            if (matches.isEmpty()) {
                problems.add("KHÔNG RA " + entry.id() + " <- \"" + text + "\"");
                continue;
            }
            int top = matches.getFirst().score();
            // Hòa điểm giữa các hình cùng nhãn là biến thể phong cách (hợp lệ); hòa với nhãn khác thì bộ chọn bỏ cuộc.
            var labels = matches.stream().filter(m -> m.score() == top).map(m -> catalog.find(m.assetId()).label()).distinct().toList();
            if (labels.size() > 1 || !labels.getFirst().equals(entry.label())) {
                problems.add("NHẦM " + entry.id() + " <- \"" + text + "\" ra " + labels);
            }
        }
        problems.forEach(System.out::println);
        assertThat(problems).isEmpty();
    }
}
