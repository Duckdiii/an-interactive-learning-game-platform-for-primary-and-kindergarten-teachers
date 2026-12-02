package com.aigameplatform.backend.service.media;

import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.service.validation.ContentSafetyCheck;
import com.aigameplatform.backend.service.validation.MediaUrlPolicy;
import com.aigameplatform.backend.service.validation.safety.ModerationResult;
import com.aigameplatform.backend.service.validation.safety.ModerationUnavailableException;
import com.aigameplatform.backend.service.validation.safety.OpenAiModerationClient;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Set;
import javax.imageio.ImageIO;
import org.springframework.stereotype.Component;

/**
 * Kiểm duyệt nội dung ảnh lúc xuất bản. Ảnh tải lên đã được kiểm khi nhận; ảnh Pexels coi là đáng tin theo host
 * ({@link MediaUrlPolicy}), nên chỉ ảnh từ nguồn ngoài (https tùy ý của VISUAL_CLOZE, ODD_ONE_OUT) mới cần kiểm ở đây.
 * Giới hạn đã biết: ảnh chỉ được kiểm tại thời điểm xuất bản, host ngoài đổi nội dung sau đó thì không bị phát hiện (KNOWN-GAPS).
 */
@Component
public class PublishedImageSafety {
    private final OpenAiModerationClient moderation;
    private final ContentSafetyCheck safety;
    private final MediaUrlPolicy mediaUrls;

    public PublishedImageSafety(OpenAiModerationClient moderation, ContentSafetyCheck safety, MediaUrlPolicy mediaUrls) {
        this.moderation = moderation;
        this.safety = safety;
        this.mediaUrls = mediaUrls;
    }

    /** Ảnh này chưa được hệ thống kiểm lúc nhận (không phải tệp tải lên, danh mục hình hay Pexels). */
    public boolean needsModeration(String url) {
        return url != null && !url.isBlank() && mediaUrls.introducesUntrustedSource(Set.of(), Set.of(url));
    }

    /**
     * @throws ApiException UNSAFE_CONTENT nếu ảnh bị gắn cờ, SERVICE_UNAVAILABLE nếu không kiểm được (chặn, không cho qua)
     */
    public void requireSafe(LoadedSceneImage image) {
        // Chưa có OPENAI_API_KEY chỉ xảy ra khi MODERATION_REQUIRED=false trên máy cá nhân (ContentSafetyCheck không cho khởi động nếu thiếu).
        if (!moderation.isConfigured()) return;
        ModerationResult result;
        try {
            var sendable = sendable(image);
            result = moderation.moderateImage(sendable.bytes(), sendable.mediaType());
        } catch (ModerationUnavailableException e) {
            throw new ApiException(ErrorCode.SERVICE_UNAVAILABLE,
                    "Chưa kiểm tra được độ an toàn của ảnh. Vui lòng thử xuất bản lại sau.", e);
        }
        if (safety.isUnsafe(result)) {
            throw new ApiException(ErrorCode.UNSAFE_CONTENT,
                    "Có ảnh không đáp ứng tiêu chuẩn an toàn nội dung dành cho trẻ em. Vui lòng thay ảnh khác.");
        }
    }

    /** SceneImageLoader nhận cả BMP nhưng OpenAI chỉ nhận PNG/JPEG/WebP/GIF, nên BMP đổi sang PNG trước khi gửi. */
    private static LoadedSceneImage sendable(LoadedSceneImage image) {
        if (!"image/bmp".equals(image.mediaType())) return image;
        try {
            BufferedImage decoded = ImageIO.read(new ByteArrayInputStream(image.bytes()));
            var png = new ByteArrayOutputStream();
            if (decoded == null || !ImageIO.write(decoded, "png", png)) {
                throw new ApiException(ErrorCode.VALIDATION_ERROR, "Ảnh BMP không đọc được, vui lòng chọn ảnh khác.");
            }
            return new LoadedSceneImage(png.toByteArray(), "image/png", image.width(), image.height());
        } catch (IOException e) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Ảnh BMP không đọc được, vui lòng chọn ảnh khác.", e);
        }
    }
}
