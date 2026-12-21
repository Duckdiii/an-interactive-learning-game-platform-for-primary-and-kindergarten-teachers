package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.service.factory.GameDefaults;
import org.springframework.stereotype.Component;

/**
 * Trần số câu của một game: nhỏ nhất của 20 (schema), số câu tối đa theo hồ sơ tuổi và ngân sách thời gian chơi của khối
 * lớp chia thời gian chơi ước tính mỗi câu của loại game. Backend là nơi chốt trần; frontend chỉ hiển thị.
 */
@Component
public class QuestionBudgetPolicy {

    public static final int HARD_MAX_QUESTIONS = 20;
    // CUSTOM (CPF) không có thời gian theo câu: chỉ giữ trần 20 vòng, thời lượng tính tạm 30 giây mỗi vòng.
    private static final int CUSTOM_SECONDS_PER_ROUND = 30;
    private static final int DEFAULT_SUGGESTION = 5;

    /** Trần và thông số thời lượng của một (loại game, khối lớp). */
    public record Limits(int maxQuestions, int secondsPerQuestion, int budgetMinutes) {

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
        int max = Math.max(1, Math.min(HARD_MAX_QUESTIONS, Math.min(pacing.recommendedMaxQuestions(), byBudget)));
        return new Limits(max, secondsPerQuestion, pacing.maxPlayMinutes());
    }

    /** Đưa số giáo viên yêu cầu về trong khoảng 1 đến trần. */
    public int clamp(int requested, Limits limits) {
        return Math.max(1, Math.min(requested, limits.maxQuestions()));
    }

    /**
     * Số câu đề xuất khi giáo viên chưa nêu: bằng số mục nội dung nếu nằm trong khung khuyến nghị theo tuổi, không thì tối
     * đa 5 câu; luôn không vượt trần.
     */
    public int suggest(int contentSize, GameType type, GradeLevel grade) {
        AgeProfile.PacingRules pacing = catalog.forGrade(grade).pacing();
        boolean inRange = contentSize >= pacing.recommendedMinQuestions() && contentSize <= pacing.recommendedMaxQuestions();
        int preferred = inRange ? contentSize : Math.min(DEFAULT_SUGGESTION, pacing.recommendedMaxQuestions());
        return clamp(preferred, limits(type, grade));
    }

    /** Công tắc đếm ngược mặc định theo hồ sơ tuổi (Mầm non tắt). */
    public boolean defaultTimerEnabled(GradeLevel grade) {
        return catalog.forGrade(grade).pacing().allowCountdownTimer();
    }

    /** Câu báo cho giáo viên khi số câu bị cắt về trần. */
    public static String clampNotice(int requested, Limits limits) {
        return "Em chỉ làm tối đa " + limits.maxQuestions() + " câu thay vì " + requested
                + " câu để bé chơi trong khoảng " + limits.estimatedMinutes(limits.maxQuestions()) + " phút.";
    }
}
