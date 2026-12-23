package com.aigameplatform.backend.service.factory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.aigameplatform.backend.service.testsupport.GameAssetCatalogFixture;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;

class GameAssetCatalogTest {

    private final GameAssetCatalog catalog = GameAssetCatalogFixture.ASSETS;

    @Test
    void everyUrlPointsToARealFileOfTheFrontend() {
        // Danh mục backend sinh từ ASSET_CATALOG của frontend: id nào trỏ tới file không có thì giáo viên thấy ảnh vỡ.
        Path publicDir = Path.of("..", "frontend", "public");
        assertThat(catalog.urls()).isNotEmpty();
        catalog.urls().forEach((id, url) -> assertThat(publicDir.resolve(url.substring(1))).as(id).isRegularFile());
    }

    @Test
    void entriesCarryGroupFamilyAndKeywordsAndCanBeFoundByIdOrUrl() {
        GameAssetCatalog.Entry carrot = catalog.find(" fluent-food-carrot ");

        assertThat(carrot.group()).isEqualTo("food");
        assertThat(carrot.family()).isEqualTo("fluent");
        assertThat(carrot.keywords()).contains("carrot");
        assertThat(catalog.findByUrl(carrot.url())).isSameAs(carrot);
        assertThat(catalog.findByUrl("/assets/khong-co.svg")).isNull();
        assertThat(catalog.find("khong-co")).isNull();
        assertThat(catalog.entries()).hasSameSizeAs(catalog.urls().keySet()).allSatisfy(entry -> {
            assertThat(entry.group()).as(entry.id()).isNotBlank();
            assertThat(entry.family()).as(entry.id()).isNotBlank();
            assertThat(entry.keywords()).as(entry.id()).isNotEmpty();
        });
    }

    @Test
    void unknownOrBlankIdsGiveNoImage() {
        assertThat(catalog.urlOf("fluent-object-balloon")).isEqualTo("/assets/fluent/object-balloon.svg");
        assertThat(catalog.urlOf(" fluent-object-balloon ")).isEqualTo("/assets/fluent/object-balloon.svg");
        assertThat(catalog.urlOf("khong-co")).isNull();
        assertThat(catalog.urlOf(null)).isNull();
        assertThat(catalog.promptList()).contains("fluent-object-balloon: Bóng bay");
    }

    @Test
    void promptListsEachLabelOnceKeepingTheEntryThatComesFirst() {
        // "Con chó" có ba biến thể phong cách (OpenMoji, Kenney, Fluent): prompt chỉ đưa mục đứng trước.
        String prompt = catalog.promptList();

        assertThat(prompt).contains("anim-dog: Con chó").doesNotContain("kenney-animal-dog", "fluent-animal-dog");
        assertThat(prompt).contains("kenney-animal-elephant: Con voi").doesNotContain("fluent-animal-elephant");
        java.util.List<String> labels = prompt.lines().map(line -> line.substring(line.indexOf(": ") + 2)).toList();
        assertThat(labels).doesNotHaveDuplicates();
        assertThat(catalog.find("fluent-animal-dog")).as("biến thể vẫn có trong danh mục").isNotNull();
    }

    @Test
    void promptLinesNameTheSameIdAsPromptListAndCountTheLimitAfterDroppingRepeatedLabels() {
        // Bộ tìm hình xếp biến thể fluent lên trước: vẫn phải ghi id như promptList, và hai dòng voi chỉ tốn một chỗ.
        var ids = java.util.List.of("fluent-animal-elephant", "kenney-animal-elephant", "no-such-id", "fluent-object-drum");

        assertThat(catalog.promptLines(ids, 2)).isEqualTo("kenney-animal-elephant: Con voi\nfluent-object-drum: Cái trống");
    }

    @Test
    void entriesSharingALabelAreTheSameConceptInTheSameGroup() {
        // promptList bỏ mục trùng nhãn: hai hình khác nghĩa mà trùng nhãn (khác nhóm) sẽ mất khỏi prompt mà không báo gì.
        // Xét cả hình của kho Storage vì khi đã cấu hình kho, hai danh mục được nối với nhau.
        java.util.Map<String, java.util.Set<String>> groupsByLabel = new java.util.HashMap<>();
        withStore.entries().forEach(entry ->
                groupsByLabel.computeIfAbsent(entry.label(), label -> new java.util.HashSet<>()).add(entry.group()));
        groupsByLabel.forEach((label, groups) -> assertThat(groups).as(label).hasSize(1));
    }

    private static final String STORE = "https://ref.supabase.co/storage/v1/object/public/game-assets";
    private final GameAssetCatalog withStore = new GameAssetCatalog(tools.jackson.databind.json.JsonMapper.builder().build(), STORE + "/");

    @Test
    void aConfiguredStoreServesEveryImageFromTheStoreIncludingTheRepoOnesThatHaveACopy() {
        java.util.List<GameAssetCatalog.Entry> repo = catalog.entries();
        java.util.List<GameAssetCatalog.Entry> all = withStore.entries();

        // Mỗi hình repo hoặc có mặt với URL kho, hoặc chưa dùng được: không mất hình nào âm thầm.
        repo.forEach(entry -> assertThat(withStore.find(entry.id()) != null ^ withStore.isDeferred(entry.id())).as(entry.id()).isTrue());
        assertThat(all.size()).isGreaterThan((int) repo.stream().filter(entry -> withStore.find(entry.id()) != null).count());
        all.stream().filter(entry -> !entry.id().startsWith("color-")).forEach(entry -> {
            assertThat(entry.url()).as(entry.id()).startsWith(STORE + "/graphics/").doesNotContain("..", "//graphics");
            assertThat(entry.label()).as(entry.id()).isNotBlank();
            assertThat(entry.group()).as(entry.id()).isNotBlank();
            assertThat(entry.keywords().size() + entry.exactKeywords().size()).as(entry.id()).isPositive();
            assertThat(entry.id().length()).as(entry.id()).isLessThanOrEqualTo(60);
            assertThat(withStore.findByUrl(entry.url())).isSameAs(entry);
        });
        assertThat(withStore.urlOf("fluent-vehicle-lorry")).isEqualTo(STORE + "/graphics/cartoon/vehicles/lorry/fluent-lorry.svg");
        // Hình repo có bản sao trên kho: cùng id, URL kho.
        assertThat(withStore.urlOf("fluent-animal-ant")).isEqualTo(STORE + "/graphics/cartoon/animals/ant/fluent-ant.svg");
        assertThat(withStore.promptList()).doesNotContain("/assets/");
        // Ô màu là ngoại lệ: phục vụ thẳng từ frontend, không cần bản sao trên kho.
        assertThat(withStore.urlOf("color-red")).isEqualTo("/assets/shapes/circle-red.svg");
    }

    @Test
    void repoImagesWithoutACopyOnTheStoreAreNotHandedToTheAiButOldUrlsStillResolve() {
        GameAssetCatalog.Entry apple = catalog.find("fruit-apple");

        assertThat(withStore.find("fruit-apple")).isNull();
        assertThat(withStore.isDeferred("fruit-apple")).isTrue();
        assertThat(withStore.entries()).noneMatch(entry -> entry.url().startsWith("/assets/") && !entry.url().startsWith("/assets/shapes/"));
        // Hình chưa có trên kho không có trong chỉ mục chọn hình: tra theo URL cũ cho null để kiểm nghĩa theo chữ không báo sai.
        assertThat(withStore.findByUrl(apple.url())).isNull();
        assertThat(withStore.findByUrl("/assets/fluent/animal-ant.svg")).isSameAs(withStore.find("fluent-animal-ant"));
    }

    @Test
    void withoutAStoreOnlyTheRepoCatalogIsLoadedAndAMalformedStoreStopsStartup() {
        // MediaUrlPolicy không tin kho khi chưa cấu hình, nên danh mục cũng không được đưa id của kho cho AI.
        for (String base : new String[] {"", "  "}) {
            GameAssetCatalog repoOnly = new GameAssetCatalog(tools.jackson.databind.json.JsonMapper.builder().build(), base);
            assertThat(repoOnly.entries()).as(base).isEqualTo(catalog.entries());
        }
        assertThatThrownBy(() -> new GameAssetCatalog(tools.jackson.databind.json.JsonMapper.builder().build(), "http://ref.supabase.co/x"))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void everyStoreUrlTheCatalogHandsOutPassesTheProductionUrlPolicy() {
        // Hai class đọc cùng một cấu hình: id nào AI được chọn thì URL của nó phải qua Layer 2 ở prod, nếu không vòng sinh lại thất bại.
        var policy = new com.aigameplatform.backend.service.validation.MediaUrlPolicy("https://cdn.example.test/media", STORE, true);
        withStore.entries().forEach(entry -> assertThat(policy.violation(
                com.aigameplatform.backend.entity.enums.GameType.QUIZ, "imageUrl", entry.url())).as(entry.id()).isNull());
    }

    @Test
    void extraImagesAreLookedUpByExtraApiOnlyAndStayOutOfEveryOtherLookupAndThePrompt() {
        // Nền, linh vật, giao diện, ô ghép, quân cờ, cờ... có role riêng; prompt liệt kê cả danh mục cho AI và nhiều nơi coi find() là "hình có nghĩa".
        var roles = withStore.extraRoleCounts();
        assertThat(roles).containsKeys("background", "mascot", "reward", "ui", "scene", "tileset", "board-game", "flag", "effect", "character", "project", "variant", "raw", "preview");
        assertThat(roles.values().stream().mapToLong(Long::longValue).sum()).isGreaterThan(9500);

        GameAssetCatalog.Entry mascot = withStore.extrasOfRole("mascot").getFirst();
        assertThat(withStore.findExtra(" " + mascot.id() + " ")).isSameAs(mascot);
        assertThat(withStore.find(mascot.id())).isNull();
        assertThat(withStore.urlOf(mascot.id())).isNull();
        assertThat(withStore.findByUrl(mascot.url())).isNull();
        assertThat(withStore.entries()).extracting(GameAssetCatalog.Entry::id).doesNotContain(mascot.id());
        assertThat(withStore.promptList()).doesNotContain(mascot.id());
        assertThat(withStore.entries()).hasSizeLessThan(2500);
    }

    @Test
    void everyExtraImageHasASafeIdAndAUrlThatPassesTheProductionUrlPolicy() {
        var policy = new com.aigameplatform.backend.service.validation.MediaUrlPolicy("https://cdn.example.test/media", STORE, true);
        withStore.extraRoleCounts().keySet().forEach(role -> withStore.extrasOfRole(role).forEach(entry -> {
            assertThat(entry.id()).as(entry.id()).matches("[a-z0-9_-]{1,60}");
            assertThat(entry.label()).as(entry.id()).isNotBlank();
            assertThat(policy.violation(com.aigameplatform.backend.entity.enums.GameType.QUIZ, "imageUrl", entry.url())).as(entry.id()).isNull();
        }));
    }

    @Test
    void withoutAStoreExtraImagesAreDeferredNotUsable() {
        String someId = withStore.extrasOfRole("tileset").getFirst().id();

        assertThat(catalog.findExtra(someId)).isNull();
        assertThat(catalog.isDeferred(someId)).isTrue();
        assertThat(catalog.extraRoleCounts()).isEmpty();
    }
}
