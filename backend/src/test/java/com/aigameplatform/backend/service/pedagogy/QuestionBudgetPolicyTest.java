package com.aigameplatform.backend.service.pedagogy;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.service.factory.GameDefaults;
import org.junit.jupiter.api.Test;

class QuestionBudgetPolicyTest {

    private final QuestionBudgetPolicy policy = new QuestionBudgetPolicy(AgeProfileCatalog.defaultInstance());

    @Test
    void timingIsTheDefaultEstimatedPlaySecondsOfTheGameType() {
        assertThat(policy.timing(GameType.QUIZ, GradeLevel.GRADE_1).secondsPerQuestion())
                .isEqualTo(GameDefaults.estimatedPlaySeconds(GameType.QUIZ, GradeLevel.GRADE_1));
        assertThat(policy.timing(GameType.CUSTOM, GradeLevel.GRADE_1).secondsPerQuestion()).isEqualTo(30);
    }

    @Test
    void everyGameTypeAndGradeHasAPositiveTiming() {
        for (GameType type : GameType.values()) {
            for (GradeLevel grade : GradeLevel.values()) {
                assertThat(policy.timing(type, grade).secondsPerQuestion()).as(type + "/" + grade).isPositive();
            }
        }
    }

    @Test
    void clampOnlyEnforcesTheSchemaRange() {
        assertThat(policy.clamp(0)).isEqualTo(1);
        assertThat(policy.clamp(15)).isEqualTo(15);
        assertThat(policy.clamp(20)).isEqualTo(20);
        assertThat(policy.clamp(99)).isEqualTo(20);
    }

    @Test
    void suggestUsesTheContentSizeInsideTheAgeRangeOtherwiseFive() {
        assertThat(policy.suggest(4, GradeLevel.GRADE_1)).isEqualTo(4);
        assertThat(policy.suggest(1, GradeLevel.GRADE_1)).isEqualTo(5);
        assertThat(policy.suggest(15, GradeLevel.GRADE_1)).isEqualTo(5);
    }

    @Test
    void countdownIsOffForKindergartenAndOnForPrimary() {
        assertThat(policy.defaultTimerEnabled(GradeLevel.KINDERGARTEN)).isFalse();
        assertThat(policy.defaultTimerEnabled(GradeLevel.GRADE_3)).isTrue();
    }
}
