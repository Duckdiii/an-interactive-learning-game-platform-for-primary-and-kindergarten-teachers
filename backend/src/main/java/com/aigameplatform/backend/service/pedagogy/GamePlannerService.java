package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.dto.understanding.GameUnderstanding;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import java.util.List;
import java.util.Objects;

/**
 * Dịch vụ Planner xác định: chuyển kết quả hiểu ý ({@link GameUnderstanding}) thành bản thiết kế GDD
 * ({@link GameDesignPlan}) có phân loại nhóm A–D, ánh xạ mẫu từ {@link PatternBank}, áp {@link AgeProfileCatalog}
 * và chạy {@link GameDesignPlanValidator} trước khi sinh game.
 */
public class GamePlannerService {

    public record PlannedDesign(GameDesignPlan plan, GameDesignPlanValidator.PlanValidationResult validation) {
    }

    private final PatternBank patternBank;
    private final AgeProfileCatalog ageCatalog;
    private final AgeProfileChecker ageChecker;
    private final GameDesignPlanValidator validator;

    public GamePlannerService(
            PatternBank patternBank,
            AgeProfileCatalog ageCatalog,
            AgeProfileChecker ageChecker,
            GameDesignPlanValidator validator) {
        this.patternBank = Objects.requireNonNull(patternBank, "patternBank is required");
        this.ageCatalog = Objects.requireNonNull(ageCatalog, "ageCatalog is required");
        this.ageChecker = Objects.requireNonNull(ageChecker, "ageChecker is required");
        this.validator = Objects.requireNonNull(validator, "validator is required");
    }

    /** Dựng và kiểm tra bản thiết kế GDD từ thẻ hiểu yêu cầu của giáo viên. */
    public PlannedDesign plan(Subject subject, GradeLevel gradeLevel, GameUnderstanding understanding, String teacherText) {
        Objects.requireNonNull(subject, "subject is required");
        Objects.requireNonNull(gradeLevel, "gradeLevel is required");
        Objects.requireNonNull(understanding, "understanding is required");

        AgeProfile profile = ageCatalog.forGrade(gradeLevel);
        GameType selectedType = understanding.gameType() != null ? understanding.gameType() : GameType.QUIZ;
        String description = buildSearchText(understanding, teacherText);

        PatternBank.GamePattern pattern = patternBank
                .selectBestPattern(selectedType, subject, gradeLevel, description)
                .orElseGet(() -> patternBank.findCandidates(subject, gradeLevel, description, 1).getFirst());

        RequestGroup group = classifyGroup(selectedType, understanding);
        int groupLevel = switch (group) {
            case A -> 1;
            case B -> 2;
            case C -> 3;
            case D -> pattern.generationLevel();
        };
        int level = Math.max(pattern.generationLevel(), groupLevel);

        String playerAction = notBlankOr(understanding.childAction(), pattern.intrinsicIntegration().playerAction());
        String learningAction = notBlankOr(understanding.learningGoal(), pattern.intrinsicIntegration().learningAction());
        int estimatedQuestions = estimateQuestionCount(understanding, profile);

        GameDesignPlan draft = new GameDesignPlan(
                group,
                pattern.id(),
                selectedType,
                level,
                subject,
                gradeLevel,
                profile.tier(),
                ageCatalog.uiFrame(gradeLevel),
                understanding.learningGoal() != null ? understanding.learningGoal() : "",
                playerAction,
                learningAction,
                understanding.setting() != null ? understanding.setting() : "",
                estimatedQuestions,
                understanding.alternativeGameTypes(),
                understanding.unsupported(),
                List.of());

        var validation = validator.validate(draft);
        GameDesignPlan finalPlan = new GameDesignPlan(
                draft.requestGroup(), draft.patternId(), draft.gameType(), draft.generationLevel(),
                draft.subject(), draft.gradeLevel(), draft.ageTier(), draft.uiFrame(),
                draft.learningGoal(), draft.playerAction(), draft.learningAction(), draft.setting(),
                draft.estimatedQuestionCount(), draft.alternatives(), draft.unsupported(), validation.warnings());

        return new PlannedDesign(finalPlan, validation);
    }

    static RequestGroup classifyGroup(GameType gameType, GameUnderstanding understanding) {
        if (understanding.unsupported() != null && !understanding.unsupported().isEmpty()) {
            return RequestGroup.D;
        }
        if (gameType == GameType.CUSTOM) {
            return RequestGroup.C;
        }
        if (understanding.setting() != null && !understanding.setting().isBlank()) {
            return RequestGroup.B;
        }
        return RequestGroup.A;
    }

    private static int estimateQuestionCount(GameUnderstanding understanding, AgeProfile profile) {
        int contentSize = understanding.content() == null ? 0 : understanding.content().size();
        if (contentSize >= profile.pacing().recommendedMinQuestions()
                && contentSize <= profile.pacing().recommendedMaxQuestions()) {
            return contentSize;
        }
        return Math.min(5, profile.pacing().recommendedMaxQuestions());
    }

    private static String buildSearchText(GameUnderstanding u, String teacherText) {
        StringBuilder sb = new StringBuilder();
        if (teacherText != null) sb.append(teacherText).append(' ');
        if (u.learningGoal() != null) sb.append(u.learningGoal()).append(' ');
        if (u.childAction() != null) sb.append(u.childAction()).append(' ');
        if (u.setting() != null) sb.append(u.setting());
        return sb.toString();
    }

    private static String notBlankOr(String primary, String fallback) {
        return primary != null && !primary.isBlank() ? primary : fallback;
    }
}
