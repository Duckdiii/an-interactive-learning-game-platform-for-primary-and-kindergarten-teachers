package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.dto.understanding.GameUnderstanding;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import java.util.List;

/**
 * Bản thiết kế trò chơi có cấu trúc (GDD - Phụ lục B.1 & SRS B.8.1), được sinh từ bước Planner và
 * kiểm tra bằng luật xác định ({@link GameDesignPlanValidator}) trước khi sinh game.
 */
public record GameDesignPlan(
        RequestGroup requestGroup,
        String patternId,
        GameType gameType,
        int generationLevel,
        Subject subject,
        GradeLevel gradeLevel,
        AgeProfile.Tier ageTier,
        String uiFrame,
        String learningGoal,
        String playerAction,
        String learningAction,
        String setting,
        int estimatedQuestionCount,
        List<GameType> alternatives,
        List<GameUnderstanding.UnsupportedNeed> unsupported,
        List<AgeProfileChecker.AgeRuleFinding> ageWarnings) {

    public GameDesignPlan {
        alternatives = alternatives == null ? List.of() : List.copyOf(alternatives);
        unsupported = unsupported == null ? List.of() : List.copyOf(unsupported);
        ageWarnings = ageWarnings == null ? List.of() : List.copyOf(ageWarnings);
    }
}
