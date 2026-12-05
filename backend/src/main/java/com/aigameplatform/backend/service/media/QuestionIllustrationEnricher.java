package com.aigameplatform.backend.service.media;

import com.aigameplatform.backend.entity.question.QuestionGame;
import com.aigameplatform.backend.entity.question.SpotTheTargetQuestion;
import com.aigameplatform.backend.service.validation.ContentSafetyCheck;
import com.aigameplatform.backend.service.validation.safety.ModerationUnavailableException;
import com.aigameplatform.backend.service.validation.safety.OpenAiModerationClient;
import java.net.URI;
import java.text.Normalizer;
import java.time.Duration;
import java.util.List;
import java.util.function.LongSupplier;
import java.util.regex.Pattern;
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

    /**
     * Câu đếm ("3 con vịt", "đàn vịt có 3 con", "ba quả táo"): ảnh chụp không bảo đảm đúng số lượng nên trẻ có thể
     * đếm ra số khác đáp án. Số dính liền chữ ("hình 2D") không phải số lượng.
     * shortcut: số viết bằng chữ chỉ nhận khi đứng ngay trước danh từ chỉ loại trong QUANTITY_WORD; gặp câu đếm lọt thì
     * thêm từ vào nhóm số hoặc nhóm danh từ. Prompt sinh game đã yêu cầu câu đếm viết bằng chữ số nên đây là lưới dự phòng.
     * Nhận nhầm chấp nhận được (chỉ mất ảnh): "ba con" nghĩa bố con, "năm con giáp", "lớp 1".
     */
    static boolean isCounting(String visualPrompt) {
        String text = Normalizer.normalize(visualPrompt, Normalizer.Form.NFC);
        return QUANTITY_DIGITS.matcher(text).find() || QUANTITY_WORD.matcher(text).find();
    }

    // UNICODE_CHARACTER_CLASS: \d nhận cả chữ số full-width, \s nhận cả dấu cách không ngắt.
    private static final Pattern QUANTITY_DIGITS = Pattern.compile("(?<![\\p{L}\\d])\\d+(?![\\p{L}\\d])",
            Pattern.UNICODE_CHARACTER_CLASS);
    // Bỏ "một" vì ở câu từ vựng nó thường chỉ là mạo từ ("một quả táo đỏ"), mà đó là nơi cần ảnh thật nhất.
    // "mười lăm", "hai mươi" khớp nhờ từ cuối ("lăm", "mươi") đứng trước danh từ.
    private static final Pattern QUANTITY_WORD = Pattern.compile(
            "(?<!\\p{L})((?:mười|mươi)\\s+một|hai|ba|bốn|tư|năm|lăm|sáu|bảy|bẩy|tám|chín|mười|mươi|mốt|chục)\\s+(con"
                    + "|cái|quả|trái|chiếc|bông|cây|cuốn|quyển|bạn|người|đứa|ngôi|viên|que|chú|đôi|cặp|củ|hạt|lá|chậu|giỏ"
                    + "|ngón|bức|hình|tờ|hòn|cục|tấm|cành|bó|ngọn|cốc|ly|miếng|đóa|đoá|hộp|túi|gói|bộ)(?!\\p{L})",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE | Pattern.UNICODE_CHARACTER_CLASS);
}
