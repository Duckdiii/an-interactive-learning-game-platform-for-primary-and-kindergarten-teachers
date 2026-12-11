package com.aigameplatform.backend.service.pedagogy;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.dto.dsl.GameMetadata;
import com.aigameplatform.backend.dto.dsl.GameplaySettings;
import com.aigameplatform.backend.dto.dsl.QuizGameDsl;
import com.aigameplatform.backend.dto.dsl.QuizQuestionDsl;
import com.aigameplatform.backend.dto.dsl.TextChoiceDsl;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.service.factory.GameDefaults;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class AgeProfileCatalogAndCheckerTest {

    private static final JsonMapper MAPPER = new JsonMapper();
    private final AgeProfileCatalog catalog = new AgeProfileCatalog(MAPPER);
    private final AgeProfileChecker checker = new AgeProfileChecker(catalog, MAPPER);

    @Test
    void mapsEveryGradeLevelToTierAndUiFrameConsistentlyWithAppendixB3() {
        assertThat(catalog.forGrade(GradeLevel.KINDERGARTEN).tier()).isEqualTo(AgeProfile.Tier.PRESCHOOL);
        assertThat(catalog.forGrade(GradeLevel.GRADE_1).tier()).isEqualTo(AgeProfile.Tier.EARLY_PRIMARY);
        assertThat(catalog.forGrade(GradeLevel.GRADE_2).tier()).isEqualTo(AgeProfile.Tier.EARLY_PRIMARY);
        assertThat(catalog.forGrade(GradeLevel.GRADE_3).tier()).isEqualTo(AgeProfile.Tier.UPPER_PRIMARY);
        assertThat(catalog.forGrade(GradeLevel.GRADE_4).tier()).isEqualTo(AgeProfile.Tier.UPPER_PRIMARY);
        assertThat(catalog.forGrade(GradeLevel.GRADE_5).tier()).isEqualTo(AgeProfile.Tier.UPPER_PRIMARY);

        assertThat(catalog.uiFrame(GradeLevel.KINDERGARTEN)).isEqualTo("LITTLE");
        assertThat(catalog.uiFrame(GradeLevel.GRADE_1)).isEqualTo("LITTLE");
        assertThat(catalog.uiFrame(GradeLevel.GRADE_2)).isEqualTo("STUDENT");
        assertThat(catalog.uiFrame(GradeLevel.GRADE_5)).isEqualTo("STUDENT");

        // Nhất quán với GameDefaults cho mọi khối lớp (Mầm non -> Lớp 5).
        for (GradeLevel grade : GradeLevel.values()) {
            assertThat(catalog.hitboxScale(grade)).as(grade.name()).isEqualTo(GameDefaults.hitboxScale(grade));
            assertThat(catalog.timeMultiplier(grade)).as(grade.name())
                    .isEqualTo(GameDefaults.timeLimitSeconds(GameType.QUIZ, grade) / 30.0,
                            org.assertj.core.data.Offset.offset(0.05));
        }
        assertThat(catalog.forGrade(GradeLevel.KINDERGARTEN).interaction().allowFastMotion()).isFalse();
        assertThat(catalog.forGrade(GradeLevel.KINDERGARTEN).pacing().allowCountdownTimer()).isFalse();
        assertThat(catalog.promptGuidance(GradeLevel.KINDERGARTEN))
                .contains("Mầm non", "LITTLE", "audioText", "12 vật", "FAST");
    }

    @Test
    void checksPreschoolDslForReadingLoadMissingAudioAndChoiceCount() {
        QuizQuestionDsl q = new QuizQuestionDsl(
                "q1", 45, 10, null, null, null, null,
                "Đây là một câu hỏi rất dài vượt quá mười lăm từ dành cho trẻ mầm non chưa biết đọc thành thạo đúng không nào?",
                List.of(
                        new TextChoiceDsl("o1", "Lựa chọn quá dài hơn bốn từ"),
                        new TextChoiceDsl("o2", "Hai"),
                        new TextChoiceDsl("o3", "Ba"),
                        new TextChoiceDsl("o4", "Bốn")),
                "o2", null);
        GameDsl game = new QuizGameDsl(
                "1.0.0", GameType.QUIZ,
                new GameMetadata("Đếm con vật", Subject.MATH, GradeLevel.KINDERGARTEN, "Đếm số"),
                new GameplaySettings(1.5),
                List.of(q));

        var findings = checker.checkDsl(game);

        assertThat(findings)
                .extracting(AgeProfileChecker.AgeRuleFinding::ruleCode)
                .contains(
                        "AGE_QUESTION_COUNT_OUT_OF_RANGE",
                        "AGE_PROMPT_TOO_LONG",
                        "AGE_PRESCHOOL_MISSING_AUDIO",
                        "AGE_TOO_MANY_CHOICES",
                        "AGE_OPTION_TOO_LONG");
        assertThat(findings).allMatch(f -> f.severity() == AgeProfileChecker.Severity.WARNING);
    }

    @Test
    void checksCpfFastMotionAndVisibleEntityBudgetAsErrorsForPreschoolButAllowsFastForGrade3() {
        JsonNode preschoolCpf = MAPPER.readTree("""
                {
                  "metadata": {"subject": "MATH", "gradeLevel": "KINDERGARTEN"},
                  "entities": [
                    {"id": "apples", "bindTo": "choices", "motion": {"type": "FALL", "speed": "FAST"}},
                    {"id": "extra", "bindTo": "choices"},
                    {"id": "basket"}
                  ],
                  "content": {
                    "rounds": [
                      {"id": "r1", "prompt": "Chọn số 3", "choices": [
                        {"id": "c1", "label": "1"}, {"id": "c2", "label": "2"},
                        {"id": "c3", "label": "3"}, {"id": "c4", "label": "4"},
                        {"id": "c5", "label": "5"}, {"id": "c6", "label": "6"}
                      ]}
                    ]
                  }
                }
                """);

        var preschoolFindings = checker.checkCpf(preschoolCpf);
        // 13 vật (> 12 khuyến nghị Mầm non, <= 15 trần CPF) là WARNING; tốc độ FAST là ERROR.
        assertThat(preschoolFindings)
                .filteredOn(f -> f.severity() == AgeProfileChecker.Severity.ERROR)
                .extracting(AgeProfileChecker.AgeRuleFinding::ruleCode)
                .containsExactly("AGE_PRESCHOOL_FAST_MOTION");
        assertThat(preschoolFindings)
                .filteredOn(f -> f.severity() == AgeProfileChecker.Severity.WARNING)
                .extracting(AgeProfileChecker.AgeRuleFinding::ruleCode)
                .contains("AGE_VISIBLE_ENTITIES_ABOVE_RECOMMENDED");

        // Vượt quá 15 vật hiển thị -> ERROR cứng khớp trần CPF.
        JsonNode over15Cpf = MAPPER.readTree("""
                {
                  "metadata": {"subject": "MATH", "gradeLevel": "KINDERGARTEN"},
                  "entities": [
                    {"id": "a", "bindTo": "choices"},
                    {"id": "b", "bindTo": "choices"},
                    {"id": "c", "bindTo": "choices"}
                  ],
                  "content": {
                    "rounds": [
                      {"id": "r1", "prompt": "Chọn số", "choices": [
                        {"id": "c1", "label": "1"}, {"id": "c2", "label": "2"},
                        {"id": "c3", "label": "3"}, {"id": "c4", "label": "4"},
                        {"id": "c5", "label": "5"}, {"id": "c6", "label": "6"}
                      ]}
                    ]
                  }
                }
                """);
        assertThat(checker.checkCpf(over15Cpf))
                .filteredOn(f -> f.severity() == AgeProfileChecker.Severity.ERROR)
                .extracting(AgeProfileChecker.AgeRuleFinding::ruleCode)
                .containsExactly("AGE_VISIBLE_ENTITIES_EXCEEDED");

        JsonNode grade3Cpf = MAPPER.readTree("""
                {
                  "metadata": {"subject": "MATH", "gradeLevel": "GRADE_3"},
                  "entities": [
                    {"id": "apples", "bindTo": "choices", "motion": {"type": "FALL", "speed": "FAST"}},
                    {"id": "basket"}
                  ],
                  "content": {
                    "rounds": [
                      {"id": "r1", "prompt": "6 x 7 = ?", "choices": [
                        {"id": "c1", "label": "42"}, {"id": "c2", "label": "48"}, {"id": "c3", "label": "36"}
                      ]},
                      {"id": "r2", "prompt": "8 x 4 = ?", "choices": [
                        {"id": "c1", "label": "32"}, {"id": "c2", "label": "28"}, {"id": "c3", "label": "36"}
                      ]},
                      {"id": "r3", "prompt": "9 x 3 = ?", "choices": [
                        {"id": "c1", "label": "27"}, {"id": "c2", "label": "24"}, {"id": "c3", "label": "30"}
                      ]},
                      {"id": "r4", "prompt": "7 x 5 = ?", "choices": [
                        {"id": "c1", "label": "35"}, {"id": "c2", "label": "30"}, {"id": "c3", "label": "40"}
                      ]}
                    ]
                  }
                }
                """);

        assertThat(checker.checkCpf(grade3Cpf)).isEmpty();
    }
}
