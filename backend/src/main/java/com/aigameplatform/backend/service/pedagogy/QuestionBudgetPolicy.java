package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.service.factory.GameDefaults;
import org.springframework.stereotype.Component;

/**
 * Gợi ý số câu của một game theo tuổi: nhỏ nhất của số câu khuyến nghị theo hồ sơ tuổi và ngân sách thời gian chơi của khối
 * lớp chia thời gian chơi ước tính mỗi câu. Đây chỉ là gợi ý để frontend cảnh báo mềm; số câu do giáo viên quyết, giới hạn
 * cứng duy nhất là 20 của schema DSL.
 */
@Component
public class QuestionBudgetPolicy {

    public static final int HARD_MAX_QUESTIONS = 20;
    // CUSTOM (CPF) không có thời gian theo câu: chỉ giữ giới hạn cứng 20 vòng, thời lượng tính tạm 30 giây mỗi vòng.
    private static final int CUSTOM_SECONDS_PER_ROUND = 30;
    private static final int DEFAULT_SUGGESTION = 5;

    /** Số câu gợi ý và thông số thời lượng của một (loại game, khối lớp). */
    public record Limits(int suggestedQuestions, int secondsPerQuestion, int budgetMinutes) {

        public int estimatedMinutes(int questionCount) {
            return (int) Math.ceil(questionCount * secondsPerQuestion / 60.0);
        }
    }

    private final AgeProfileCatalog catalog;

    public QuestionBudgetPolicy(AgeProfileCatalog catalog) {
        this.catalog = catalog;
    }

    public Limits limits(GameType type, GradeLevel grade) {
        AgeProfile.PacingRules pacing = catalog.forGrade(grade).pacing();
        if (type == GameType.CUSTOM) {
            return new Limits(HARD_MAX_QUESTIONS, CUSTOM_SECONDS_PER_ROUND, pacing.maxPlayMinutes());
        }
        int secondsPerQuestion = GameDefaults.estimatedPlaySeconds(type, grade);
        int byBudget = pacing.maxPlayMinutes() * 60 / secondsPerQuestion;
        int suggested = Math.max(1, Math.min(HARD_MAX_QUESTIONS, Math.min(pacing.recommendedMaxQuestions(), byBudget)));
        return new Limits(suggested, secondsPerQuestion, pacing.maxPlayMinutes());
    }

    /** Đưa số giáo viên yêu cầu về trong giới hạn cứng 1 đến 20 của schema. */
    public int clamp(int requested) {
        return Math.max(1, Math.min(requested, HARD_MAX_QUESTIONS));
    }

    /**
     * Số câu đề xuất khi giáo viên chưa nêu: bằng số mục nội dung nếu nằm trong khung khuyến nghị theo tuổi, không thì tối
     * đa 5 câu; luôn không vượt gợi ý theo tuổi.
     */
    public int suggest(int contentSize, GameType type, GradeLevel grade) {
        AgeProfile.PacingRules pacing = catalog.forGrade(grade).pacing();
        boolean inRange = contentSize >= pacing.recommendedMinQuestions() && contentSize <= pacing.recommendedMaxQuestions();
        int preferred = inRange ? contentSize : Math.min(DEFAULT_SUGGESTION, pacing.recommendedMaxQuestions());
        return clamp(Math.min(preferred, limits(type, grade).suggestedQuestions()));
    }

    /** Công tắc đếm ngược mặc định theo hồ sơ tuổi (Mầm non tắt). */
    public boolean defaultTimerEnabled(GradeLevel grade) {
        return catalog.forGrade(grade).pacing().allowCountdownTimer();
    }
}
