package com.aigameplatform.backend.service.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.service.validation.ContentSafetyCheck;
import com.aigameplatform.backend.service.validation.MediaUrlPolicy;
import com.aigameplatform.backend.service.validation.safety.ModerationResult;
import com.aigameplatform.backend.service.validation.safety.ModerationUnavailableException;
import com.aigameplatform.backend.service.validation.safety.OpenAiModerationClient;
import org.junit.jupiter.api.Test;

class PublishedImageSafetyTest {
    private final OpenAiModerationClient moderation = mock(OpenAiModerationClient.class);
    private final ContentSafetyCheck safety = mock(ContentSafetyCheck.class);
    private final PublishedImageSafety imageSafety = new PublishedImageSafety(moderation, safety,
            new MediaUrlPolicy("https://cdn.example.test/media", STORE, true));
    private static final String STORE = "https://ref.supabase.co/storage/v1/object/public/game-assets";
    private final LoadedSceneImage image = new LoadedSceneImage(new byte[] {1, 2}, "image/png", 10, 10);
    private final ModerationResult result = new ModerationResult(false, java.util.List.of());

    @Test
    void onlyUntrustedSourcesNeedModeration() {
        assertThat(imageSafety.needsModeration("https://scene.example/a.png")).isTrue();
        assertThat(imageSafety.needsModeration("/media/uploads/a.png")).isFalse();
        assertThat(imageSafety.needsModeration("/assets/noto/a.svg")).isFalse();
        assertThat(imageSafety.needsModeration("https://images.pexels.com/photos/1/x.jpg")).isFalse();
        // Kho hình của hệ thống (đa số là SVG, SceneImageLoader không đọc được) không bị tải về kiểm lại khi xuất bản.
        assertThat(imageSafety.needsModeration(STORE + "/graphics/cartoon/animals/cat/fluent-cat.svg")).isFalse();
        assertThat(imageSafety.needsModeration("https://ref.supabase.co/storage/v1/object/public/game-narration/a.png")).isTrue();
        assertThat(imageSafety.needsModeration(null)).isFalse();
        assertThat(imageSafety.needsModeration(" ")).isFalse();
    }

    @Test
    void flaggedImageIsRejectedAsUnsafe() {
        when(moderation.isConfigured()).thenReturn(true);
        when(moderation.moderateImage(any(), any())).thenReturn(result);
        when(safety.isUnsafe(result)).thenReturn(true);
        assertThatThrownBy(() -> imageSafety.requireSafe(image)).isInstanceOfSatisfying(ApiException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.UNSAFE_CONTENT));
    }

    @Test
    void unavailableModerationFailsClosed() {
        when(moderation.isConfigured()).thenReturn(true);
        when(moderation.moderateImage(any(), any())).thenThrow(new ModerationUnavailableException("down"));
        assertThatThrownBy(() -> imageSafety.requireSafe(image)).isInstanceOfSatisfying(ApiException.class,
                e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.SERVICE_UNAVAILABLE));
    }

    @Test
    void safeImagePasses() {
        when(moderation.isConfigured()).thenReturn(true);
        when(moderation.moderateImage(any(), any())).thenReturn(result);
        when(safety.isUnsafe(result)).thenReturn(false);
        imageSafety.requireSafe(image);
        verify(moderation).moderateImage(any(), any());
    }

    @Test
    void bmpIsConvertedToPngBeforeModeration() throws Exception {
        var bmp = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(2, 2, java.awt.image.BufferedImage.TYPE_INT_RGB), "bmp", bmp);
        when(moderation.isConfigured()).thenReturn(true);
        when(moderation.moderateImage(any(), any())).thenReturn(result);
        imageSafety.requireSafe(new LoadedSceneImage(bmp.toByteArray(), "image/bmp", 2, 2));
        verify(moderation).moderateImage(any(), org.mockito.ArgumentMatchers.eq("image/png"));
    }

    @Test
    void unconfiguredModerationIsSkipped() {
        when(moderation.isConfigured()).thenReturn(false);
        imageSafety.requireSafe(image);
        verify(moderation, never()).moderateImage(any(), any());
    }
}
