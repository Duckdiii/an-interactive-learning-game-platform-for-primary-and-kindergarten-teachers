package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.service.factory.GameDefaults;
import org.springframework.stereotype.Component;

/**
 * Số câu của một game: do giáo viên quyết, giới hạn cứng duy nhất là 20 của schema DSL. Lớp này chỉ đề xuất số câu khi giáo
 * viên chưa nêu và ước lượng thời gian chơi mỗi câu để hiển thị; không có trần hay gợi ý thời lượng theo tuổi.
 */
@Component
public class QuestionBudgetPolicy {

    public static final int HARD_MAX_QUESTIONS = 20;
    // CUSTOM (CPF) không có thời gian theo câu, thời lượng tính tạm 30 giây mỗi vòng.
    private static final int CUSTOM_SECONDS_PER_ROUND = 30;
    private static final int DEFAULT_SUGGESTION = 5;

    /** Thời gian chơi ước tính mỗi câu của một (loại game, khối lớp), để hiển thị "khoảng X phút". */
    public record Timing(int secondsPerQuestion) {
    }

    private final AgeProfileCatalog catalog;

    public QuestionBudgetPolicy(AgeProfileCatalog catalog) {
        this.catalog = catalog;
    }

    public Timing timing(GameType type, GradeLevel grade) {
        return new Timing(type == GameType.CUSTOM ? CUSTOM_SECONDS_PER_ROUND : GameDefaults.estimatedPlaySeconds(type, grade));
    }

    /** Đưa số giáo viên yêu cầu về trong giới hạn cứng 1 đến 20 của schema. */
    public int clamp(int requested) {
        return Math.max(1, Math.min(requested, HARD_MAX_QUESTIONS));
    }

    /** Số câu đề xuất khi giáo viên chưa nêu: bằng số mục nội dung nếu nằm trong khung khuyến nghị theo tuổi, không thì tối đa 5 câu. */
    public int suggest(int contentSize, GradeLevel grade) {
        AgeProfile.PacingRules pacing = catalog.forGrade(grade).pacing();
        boolean inRange = contentSize >= pacing.recommendedMinQuestions() && contentSize <= pacing.recommendedMaxQuestions();
        return clamp(inRange ? contentSize : Math.min(DEFAULT_SUGGESTION, pacing.recommendedMaxQuestions()));
    }

    /** Công tắc đếm ngược mặc định theo hồ sơ tuổi (Mầm non tắt). */
    public boolean defaultTimerEnabled(GradeLevel grade) {
        return catalog.forGrade(grade).pacing().allowCountdownTimer();
    }
}
