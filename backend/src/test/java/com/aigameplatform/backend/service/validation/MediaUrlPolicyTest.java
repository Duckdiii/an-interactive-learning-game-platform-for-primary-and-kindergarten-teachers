package com.aigameplatform.backend.service.validation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.aigameplatform.backend.entity.enums.GameType;
import org.junit.jupiter.api.Test;

class MediaUrlPolicyTest {

    private static final String STORE = "https://ref.supabase.co/storage/v1/object/public/game-assets";
    private final MediaUrlPolicy policy = new MediaUrlPolicy("https://cdn.example.test/media/", STORE + "/", true);
    private final MediaUrlPolicy lenient = new MediaUrlPolicy("https://cdn.example.test/media/", "", false);

    @Test
    void theAssetStoreBucketIsASystemSourceButOnlyThatBucket() {
        String cat = STORE + "/graphics/cartoon/animals/cat/fluent-cat.svg";
        assertThat(policy.violation(GameType.QUIZ, "imageUrl", cat)).isNull();
        assertThat(policy.introducesUntrustedSource(java.util.Set.of(), java.util.Set.of(cat))).isFalse();
        for (String url : new String[] {"https://ref.supabase.co/storage/v1/object/public/game-narration/a.png",
                STORE + "-evil/a.png", STORE, STORE + "/../game-narration/a.png", STORE + "/a%2e%2e/b.png",
                "https://other.supabase.co/storage/v1/object/public/game-assets/a.png"}) {
            assertThat(policy.violation(GameType.QUIZ, "imageUrl", url)).as(url).isNotNull();
        }
    }

    @Test
    void anEmptyStoreTrustsNothingAndAStoreThatIsNotExactlyOneBucketStopsStartup() {
        var noStore = new MediaUrlPolicy("https://cdn.example.test/media/", "  ", true);
        assertThat(noStore.violation(GameType.QUIZ, "imageUrl", STORE + "/a.svg")).isNotNull();
        assertThat(MediaUrlPolicy.trustedStoreBase(" " + STORE + "// ")).isEqualTo(STORE);
        // Thiếu tên bucket thì mọi bucket công khai của project được tin; tương đối/http thì không phải kho https: dừng khởi động.
        for (String bad : new String[] {"https://ref.supabase.co/storage/v1/object/public", "https://ref.supabase.co",
                "/storage/v1/object/public/game-assets", "http://ref.supabase.co/storage/v1/object/public/game-assets",
                STORE + "/sub", "https://ref.supabase.co/storage/v1/object/sign/game-assets",
                "https://evil.example/storage/v1/object/public/game-assets", "https://ref.supabase.co.evil.example/storage/v1/object/public/x"}) {
            assertThatThrownBy(() -> new MediaUrlPolicy("https://cdn.example.test/media/", bad, true)).as(bad)
                    .isInstanceOf(IllegalStateException.class);
        }
    }

    @Test
    void systemSourcesAreAllowedForImagesAndAudio() {
        for (String key : new String[] {"imageUrl", "audioUrl"}) {
            assertThat(policy.violation(GameType.QUIZ, key, "/media/uploads/a.png")).isNull();
            assertThat(policy.violation(GameType.QUIZ, key, "https://cdn.example.test/media/uploads/a.mp3")).isNull();
        }
        assertThat(policy.violation(GameType.QUIZ, "imageUrl", "/assets/noto/cat.svg")).isNull();
        assertThat(policy.violation(GameType.QUIZ, "imageUrl", "https://images.pexels.com/photos/1/x.jpg")).isNull();
    }

    @Test
    void foreignHostsAreRejectedExceptImagesOfTypesThatLoadAndVerifyThem() {
        assertThat(policy.violation(GameType.QUIZ, "imageUrl", "https://evil.example/x.png")).isNotNull();
        assertThat(policy.violation(GameType.QUIZ, "audioUrl", "https://evil.example/x.mp3")).isNotNull();
        assertThat(policy.violation(GameType.VISUAL_CLOZE, "audioUrl", "https://evil.example/x.mp3")).isNotNull();
        assertThat(policy.violation(GameType.VISUAL_CLOZE, "imageUrl", "https://scene.example/x.png")).isNull();
        assertThat(policy.violation(GameType.ODD_ONE_OUT, "imageUrl", "https://scene.example/x.png")).isNull();
    }

    @Test
    void sceneImagesFollowTheImageRulesAndEncodedOrControlCharactersAreRejected() {
        assertThat(MediaUrlPolicy.isUrlKey("sceneImageUrl")).isTrue();
        assertThat(policy.violation(GameType.VISUAL_CLOZE, "sceneImageUrl", "https://scene.example/x.jpg")).isNull();
        assertThat(policy.violation(GameType.QUIZ, "sceneImageUrl", "https://scene.example/x.jpg")).isNotNull();
        for (String url : new String[] {"/media/%2e%2e/x.png", "/media/.\t./x.png", "/assets/a b.png"}) {
            assertThat(policy.violation(GameType.QUIZ, "imageUrl", url)).as(url).isNotNull();
        }
    }

    @Test
    void onlyNewSourcesOutsideTheSystemNeedAReview() {
        var before = java.util.Set.of("/assets/noto/a.svg");
        assertThat(policy.introducesUntrustedSource(before, java.util.Set.of("/assets/noto/b.svg", "/media/uploads/u.png"))).isFalse();
        assertThat(policy.introducesUntrustedSource(before, java.util.Set.of("https://images.pexels.com/p/1.jpg"))).isFalse();
        assertThat(policy.introducesUntrustedSource(before, java.util.Set.of("/assets/noto/a.svg"))).isFalse();
        assertThat(policy.introducesUntrustedSource(before, java.util.Set.of("https://scene.example/x.jpg"))).isTrue();
    }

    @Test
    void hostRestrictionCanBeOffButTheShapeCheckStaysOn() {
        assertThat(lenient.violation(GameType.QUIZ, "imageUrl", "https://images.example.com/cat.jpg")).isNull();
        assertThat(lenient.violation(GameType.QUIZ, "audioUrl", "https://audio.example.com/a.mp3")).isNull();
        assertThat(lenient.violation(GameType.QUIZ, "imageUrl", "javascript:alert(1)")).isNotNull();
        assertThat(lenient.violation(GameType.QUIZ, "audioUrl", "http://audio.example.com/a.mp3")).isNotNull();
    }

    @Test
    void unsafeSchemesAndTrickyPathsAreRejectedEverywhere() {
        for (String url : new String[] {"javascript:alert(1)", "data:image/png;base64,AAAA", "http://scene.example/x.png",
                "//evil.example/x.png", "/media/../../etc/passwd", "https://user:pw@scene.example/x.png", "file:///etc/passwd",
                "/other/path.png", "/media/..%2fx.png", "/media/a\\b.png"}) {
            assertThat(policy.violation(GameType.VISUAL_CLOZE, "imageUrl", url)).as(url).isNotNull();
        }
    }
}
