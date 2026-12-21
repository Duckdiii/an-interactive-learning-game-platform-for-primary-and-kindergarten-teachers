package com.aigameplatform.backend.service.pedagogy;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.service.factory.GameDefaults;
import org.junit.jupiter.api.Test;

class QuestionBudgetPolicyTest {

    private final QuestionBudgetPolicy policy = new QuestionBudgetPolicy(AgeProfileCatalog.defaultInstance());

    @Test
    void quizForGradeOneIsSuggestedByTheAgeProfileNotTheTimeBudget() {
        QuestionBudgetPolicy.Limits limits = policy.limits(GameType.QUIZ, GradeLevel.GRADE_1);

        // Ngân sách 10 phút chứa nhiều hơn 8 câu Quiz, nên mức khuyến nghị theo tuổi (8) là gợi ý chặt hơn.
        assertThat(limits.suggestedQuestions()).isEqualTo(8);
        assertThat(limits.secondsPerQuestion()).isEqualTo(GameDefaults.estimatedPlaySeconds(GameType.QUIZ, GradeLevel.GRADE_1));
        assertThat(limits.budgetMinutes()).isEqualTo(10);
    }

    @Test
    void aSlowGameTypeIsSuggestedByTheTimeBudget() {
        QuestionBudgetPolicy.Limits limits = policy.limits(GameType.MEMORY_CARD, GradeLevel.KINDERGARTEN);

        int byBudget = 8 * 60 / GameDefaults.estimatedPlaySeconds(GameType.MEMORY_CARD, GradeLevel.KINDERGARTEN);
        assertThat(limits.suggestedQuestions()).isEqualTo(byBudget).isLessThan(6);
    }

    @Test
    void everyGameTypeAndGradeHasAtLeastOneQuestionAndNeverMoreThanTwenty() {
        for (GameType type : GameType.values()) {
            for (GradeLevel grade : GradeLevel.values()) {
                int suggested = policy.limits(type, grade).suggestedQuestions();
                assertThat(suggested).as(type + "/" + grade).isBetween(1, QuestionBudgetPolicy.HARD_MAX_QUESTIONS);
            }
        }
    }

    @Test
    void customGameHasNoTimeBasedSuggestionBeyondTheHardMax() {
        assertThat(policy.limits(GameType.CUSTOM, GradeLevel.KINDERGARTEN).suggestedQuestions()).isEqualTo(20);
    }

    @Test
    void clampOnlyEnforcesTheSchemaRangeNotTheAgeSuggestion() {
        QuestionBudgetPolicy.Limits limits = policy.limits(GameType.QUIZ, GradeLevel.GRADE_3);

        assertThat(policy.clamp(0)).isEqualTo(1);
        assertThat(policy.clamp(limits.suggestedQuestions() + 5)).isEqualTo(limits.suggestedQuestions() + 5);
        assertThat(policy.clamp(20)).isEqualTo(20);
        assertThat(policy.clamp(99)).isEqualTo(20);
    }

    @Test
    void suggestUsesTheContentSizeInsideTheAgeRangeOtherwiseFive() {
        assertThat(policy.suggest(4, GameType.QUIZ, GradeLevel.GRADE_1)).isEqualTo(4);
        assertThat(policy.suggest(1, GameType.QUIZ, GradeLevel.GRADE_1)).isEqualTo(5);
        assertThat(policy.suggest(15, GameType.QUIZ, GradeLevel.GRADE_1)).isEqualTo(5);
    }

    @Test
    void kindergartenDefaultsToNoCountdown() {
        assertThat(policy.defaultTimerEnabled(GradeLevel.KINDERGARTEN)).isFalse();
        assertThat(policy.defaultTimerEnabled(GradeLevel.GRADE_3)).isTrue();
    }
}
