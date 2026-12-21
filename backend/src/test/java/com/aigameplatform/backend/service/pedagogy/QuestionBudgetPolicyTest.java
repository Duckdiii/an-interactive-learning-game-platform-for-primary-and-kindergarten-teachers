package com.aigameplatform.backend.service.pedagogy;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.service.factory.GameDefaults;
import org.junit.jupiter.api.Test;

class QuestionBudgetPolicyTest {

    private final QuestionBudgetPolicy policy = new QuestionBudgetPolicy(AgeProfileCatalog.defaultInstance());

    @Test
    void quizForGradeOneIsCappedByTheAgeProfileNotTheTimeBudget() {
        QuestionBudgetPolicy.Limits limits = policy.limits(GameType.QUIZ, GradeLevel.GRADE_1);

        // Ngân sách 10 phút chứa nhiều hơn 8 câu Quiz, nên trần tuổi (8) là trần chặt hơn.
        assertThat(limits.maxQuestions()).isEqualTo(8);
        assertThat(limits.secondsPerQuestion()).isEqualTo(GameDefaults.estimatedPlaySeconds(GameType.QUIZ, GradeLevel.GRADE_1));
        assertThat(limits.budgetMinutes()).isEqualTo(10);
    }

    @Test
    void aSlowGameTypeIsCappedByTheTimeBudget() {
        QuestionBudgetPolicy.Limits limits = policy.limits(GameType.MEMORY_CARD, GradeLevel.KINDERGARTEN);

        int byBudget = 8 * 60 / GameDefaults.estimatedPlaySeconds(GameType.MEMORY_CARD, GradeLevel.KINDERGARTEN);
        assertThat(limits.maxQuestions()).isEqualTo(byBudget).isLessThan(6);
    }

    @Test
    void everyGameTypeAndGradeHasAtLeastOneQuestionAndNeverMoreThanTwenty() {
        for (GameType type : GameType.values()) {
            for (GradeLevel grade : GradeLevel.values()) {
                int max = policy.limits(type, grade).maxQuestions();
                assertThat(max).as(type + "/" + grade).isBetween(1, QuestionBudgetPolicy.HARD_MAX_QUESTIONS);
            }
        }
    }

    @Test
    void customGameOnlyKeepsTheHardCap() {
        assertThat(policy.limits(GameType.CUSTOM, GradeLevel.KINDERGARTEN).maxQuestions()).isEqualTo(20);
    }

    @Test
    void clampKeepsTheRequestInsideOneAndTheCap() {
        QuestionBudgetPolicy.Limits limits = policy.limits(GameType.QUIZ, GradeLevel.GRADE_3);

        assertThat(policy.clamp(0, limits)).isEqualTo(1);
        assertThat(policy.clamp(limits.maxQuestions(), limits)).isEqualTo(limits.maxQuestions());
        assertThat(policy.clamp(20, limits)).isEqualTo(limits.maxQuestions());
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

    @Test
    void clampNoticeSaysTheCapAndTheMinutes() {
        QuestionBudgetPolicy.Limits limits = new QuestionBudgetPolicy.Limits(8, 30, 10);

        assertThat(QuestionBudgetPolicy.clampNotice(20, limits)).contains("8 câu").contains("20 câu").contains("4 phút");
    }
}
