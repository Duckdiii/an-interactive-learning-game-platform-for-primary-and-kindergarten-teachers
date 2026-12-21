package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.entity.enums.GradeLevel;
import java.util.List;

/**
 * Hồ sơ lứa tuổi kiểm tra được bằng máy (Phụ lục B.3 - Dinh_huong_de_tai.md).
 * Dùng chung giữa Planner, Prompt sinh game, Validator xác định và Pedagogy Critic.
 */
public record AgeProfile(
        Tier tier,
        String label,
        List<GradeLevel> gradeLevels,
        ReadingRules reading,
        InteractionRules interaction,
        PacingRules pacing,
        CognitiveRules cognitive) {

    public enum Tier {
        PRESCHOOL,
        EARLY_PRIMARY,
        UPPER_PRIMARY
    }

    public record ReadingRules(
            int maxWordsPerPrompt,
            int maxWordsPerOption,
            boolean autoReadRequired,
            String promptRule) {
    }

    public record InteractionRules(
            int minTouchTargetPx,
            double hitboxScale,
            boolean allowFastMotion) {
    }

    public record PacingRules(
            boolean allowCountdownTimer,
            boolean allowLivesPenalty,
            double timeMultiplier,
            int recommendedMinQuestions,
            int recommendedMaxQuestions,
            int maxPlayMinutes) {
    }

    public record CognitiveRules(
            int recommendedMaxChoices,
            int hardMaxChoices,
            int maxPairsPerQuestion,
            int maxVisibleEntities) {
    }
}
