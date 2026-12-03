package com.aigameplatform.backend.service.media;

import com.aigameplatform.backend.entity.question.QuestionGame;
import com.aigameplatform.backend.entity.question.SpotTheTargetQuestion;
import com.aigameplatform.backend.service.validation.ContentSafetyCheck;
import com.aigameplatform.backend.service.validation.safety.ModerationUnavailableException;
import com.aigameplatform.backend.service.validation.safety.OpenAiModerationClient;
import java.net.URI;
import java.time.Duration;
import java.util.List;
import java.util.function.LongSupplier;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/** Gắn ảnh thật Pexels (đã kiểm duyệt) cho câu hỏi chưa có ảnh, dựa trên visualPrompt AI sinh. */
@Component
public class QuestionIllustrationEnricher {
    private final PexelsClient photos;
    private final SceneImageLoader images;
    private final OpenAiModerationClient moderation;
    private final ContentSafetyCheck safety;
    private final LongSupplier nanoTime;

    @Autowired
    public QuestionIllustrationEnricher(PexelsClient photos, SceneImageLoader images, OpenAiModerationClient moderation,
            ContentSafetyCheck safety) {
        this(photos, images, moderation, safety, System::nanoTime);
    }

    QuestionIllustrationEnricher(PexelsClient photos, SceneImageLoader images, OpenAiModerationClient moderation,
            ContentSafetyCheck safety, LongSupplier nanoTime) {
        this.photos = photos;
        this.images = images;
        this.moderation = moderation;
        this.safety = safety;
        this.nanoTime = nanoTime;
    }

    public void enrich(List<? extends QuestionGame> questions) {
        enrich(questions, null);
    }

    /**
     * Như {@link #enrich(List)} nhưng dừng gắn ảnh khi hết {@code budget}; câu còn lại giữ nguyên không ảnh.
     * shortcut: hạn chỉ xét giữa các bước nên có thể vượt tới một bước đang chạy (tìm Pexels ~11 giây, tải ảnh 12 giây
     * hoặc kiểm duyệt ~20 giây theo timeout cấu hình); cần chặt hơn thì gắn ảnh sau khi lưu game.
     */
    public void enrich(List<? extends QuestionGame> questions, Duration budget) {
        long deadline = budget == null ? Long.MAX_VALUE : nanoTime.getAsLong() + budget.toNanos();
        for (QuestionGame question : questions) {
            // Spot-the-target coordinates are tied to its scene, so an unrelated stock image cannot stand in.
            if (question instanceof SpotTheTargetQuestion || question.getImageUrl() != null || question.getVisualPrompt() == null
                    || question.getVisualPrompt().isBlank() || isCounting(question.getVisualPrompt())) continue;
            if (nanoTime.getAsLong() >= deadline) return;
            for (var photo : photos.searchOnline(question.getVisualPrompt(), 2)) {
                if (nanoTime.getAsLong() >= deadline) return;
                try {
                    if (photo.url().length() > 2048) continue;
                    URI url = URI.create(photo.url());
                    if (!"https".equalsIgnoreCase(url.getScheme())
                            || !"images.pexels.com".equalsIgnoreCase(url.getHost())) continue;
                    LoadedSceneImage image = images.load(url);
                    if (nanoTime.getAsLong() >= deadline) return;
                    if (!safety.isUnsafe(moderation.moderateImage(image.bytes(), image.mediaType()))) {
                        question.setImageUrl(url.toString());
                        break;
                    }
                } catch (ModerationUnavailableException unavailable) {
                    return;
                } catch (InvalidSceneImageException | SceneImageUnavailableException | IllegalArgumentException invalid) {
                    // Try another search result when the image cannot be safely loaded.
                }
            }
        }
    }

    /** Câu đếm ("3 con vịt", "đàn vịt có 3 con"): ảnh chụp không bảo đảm đúng số lượng nên trẻ có thể đếm ra số khác đáp án. */
    private static boolean isCounting(String visualPrompt) {
        return visualPrompt.chars().anyMatch(Character::isDigit);
    }
}
