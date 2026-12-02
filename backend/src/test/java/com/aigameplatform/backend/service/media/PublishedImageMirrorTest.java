package com.aigameplatform.backend.service.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.startsWith;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class PublishedImageMirrorTest {
    private final MediaStorageService storage = mock(MediaStorageService.class);
    private final PublishedImageMirror mirror = new PublishedImageMirror(storage);

    private static byte[] encode(String format) throws Exception {
        var out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(3, 2, BufferedImage.TYPE_INT_RGB), format, out);
        return out.toByteArray();
    }

    @Test
    void pngAndJpegAreReEncodedAndKeepTheirFormat() throws Exception {
        when(storage.upload(any(), any(), any())).thenReturn("/media/uploads/x.png");
        byte[] png = encode("png");
        assertThat(mirror.store(new LoadedSceneImage(png, "image/png", 3, 2))).isEqualTo("/media/uploads/x.png");
        verify(storage).upload(org.mockito.ArgumentMatchers.matches("uploads/.*\\.png"), any(), eq("image/png"));

        byte[] jpg = encode("jpeg");
        mirror.store(new LoadedSceneImage(jpg, "image/jpeg", 3, 2));
        verify(storage).upload(org.mockito.ArgumentMatchers.matches("uploads/.*\\.jpg"), eq(jpg), eq("image/jpeg"));
    }

    @Test
    void trailingBytesAfterTheImageAreDroppedAndBrokenImagesAreRejected() throws Exception {
        var data = ArgumentCaptor.forClass(byte[].class);
        byte[] png = encode("png");
        byte[] padded = java.util.Arrays.copyOf(png, png.length + 10);
        mirror.store(new LoadedSceneImage(padded, "image/png", 3, 2));
        verify(storage).upload(any(), data.capture(), any());
        assertThat(data.getValue().length).isLessThanOrEqualTo(png.length);
        org.assertj.core.api.Assertions.assertThatThrownBy(
                () -> mirror.store(new LoadedSceneImage(new byte[] {1, 2, 3}, "image/png", 3, 2)))
                .isInstanceOf(com.aigameplatform.backend.exception.ApiException.class);
    }

    @Test
    void gifAndBmpAreReEncodedAsPngBecauseTheStoreServesOnlyPngAndJpg() throws Exception {
        for (String format : new String[] {"gif", "bmp"}) {
            var name = ArgumentCaptor.forClass(String.class);
            var type = ArgumentCaptor.forClass(String.class);
            var data = ArgumentCaptor.forClass(byte[].class);
            var local = mock(MediaStorageService.class);
            new PublishedImageMirror(local).store(new LoadedSceneImage(encode(format), "image/" + format, 3, 2));
            verify(local).upload(name.capture(), data.capture(), type.capture());
            assertThat(name.getValue()).matches("uploads/[0-9a-f-]{36}\\.png");
            assertThat(type.getValue()).isEqualTo("image/png");
            assertThat(ImageIO.read(new java.io.ByteArrayInputStream(data.getValue()))).isNotNull();
        }
    }
}
