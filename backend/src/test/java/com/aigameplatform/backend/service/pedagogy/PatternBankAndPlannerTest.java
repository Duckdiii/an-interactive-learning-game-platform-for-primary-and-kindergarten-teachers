package com.aigameplatform.backend.service.pedagogy;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.dto.understanding.GameUnderstanding;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class PatternBankAndPlannerTest {

    private static final JsonMapper MAPPER = new JsonMapper();
    private final PatternBank bank = new PatternBank(MAPPER);
    private final AgeProfileCatalog ageCatalog = new AgeProfileCatalog(MAPPER);
    private final AgeProfileChecker ageChecker = new AgeProfileChecker(ageCatalog, MAPPER);
    private final GameDesignPlanValidator validator = new GameDesignPlanValidator(bank, ageChecker);
    private final GamePlannerService planner = new GamePlannerService(bank, ageCatalog, ageChecker, validator);

    @Test
    void patternBankLoadsSixteenPatternsCoveringEveryGameTypeWithIntrinsicIntegration() {
        assertThat(bank.allPatterns()).hasSize(16);
        for (GameType type : GameType.values()) {
            assertThat(bank.findByGameType(type)).as(type.name()).isNotEmpty();
        }
        assertThat(bank.findByGameType(GameType.CUSTOM)).hasSize(6);
    }

    @Test
    void patternBankFiltersByGradeAndSubjectAndRanksMatchingSkillsFirst() {
        // Mầm non không được gợi ý WORD_SCRAMBLE (yêu cầu lớp 1–5).
        var kgPatterns = bank.findCandidates(Subject.VIETNAMESE, GradeLevel.KINDERGARTEN, "xếp chữ", 16);
        assertThat(kgPatterns).noneMatch(p -> p.gameType() == GameType.WORD_SCRAMBLE);

        // Mô tả kéo giỏ hứng táo phải xếp cpf-fall-and-catch lên đầu.
        var catchPatterns = bank.findCandidates(Subject.MATH, GradeLevel.GRADE_1, "Bé kéo giỏ hứng quả táo rơi xuống", 5);
        assertThat(catchPatterns.getFirst().id()).isEqualTo("cpf-fall-and-catch");

        String formatted = bank.formatCandidatesForPrompt(Subject.MATH, GradeLevel.GRADE_1, "kéo giỏ hứng táo", 3);
        assertThat(formatted).contains("cpf-fall-and-catch", "Pattern Bank");
    }

    @Test
    void plannerClassifiesGroupsABCDAndProducesValidatedGddPlans() {
        // Nhóm A: khớp cơ chế DSL cơ bản, không bối cảnh tùy biến.
        var cardA = new GameUnderstanding("Cộng trong phạm vi 10", "Chạm đáp án đúng",
                List.of("2 + 3", "4 + 5", "1 + 6", "3 + 3"), "", GameType.QUIZ,
                List.of(GameType.MATCHING), List.of(), List.of());
        var planA = planner.plan(Subject.MATH, GradeLevel.GRADE_1, cardA, "Ôn phép cộng trong phạm vi 10");
        assertThat(planA.validation().valid()).isTrue();
        assertThat(planA.plan().requestGroup()).isEqualTo(RequestGroup.A);
        assertThat(planA.plan().generationLevel()).isEqualTo(1);
        assertThat(planA.plan().patternId()).isEqualTo("quiz-single-choice");

        // Nhóm B: khớp cơ chế DSL + bối cảnh chủ đề vũ trụ.
        var cardB = new GameUnderstanding("Ghép từ vựng con vật", "Nối cặp từ và hình",
                List.of("cat", "dog", "bird", "fish"), "Du hành vũ trụ", GameType.MATCHING,
                List.of(GameType.MEMORY_CARD), List.of(), List.of());
        var planB = planner.plan(Subject.ENGLISH, GradeLevel.GRADE_2, cardB, "Ghép từ con vật trong bối cảnh vũ trụ");
        assertThat(planB.validation().valid()).isTrue();
        assertThat(planB.plan().requestGroup()).isEqualTo(RequestGroup.B);
        assertThat(planB.plan().generationLevel()).isEqualTo(2);

        // Nhóm C: tổ hợp cơ chế động CPF (CUSTOM).
        var cardC = new GameUnderstanding("Cộng trong phạm vi 10", "Kéo giỏ hứng táo mang phép tính bằng 10",
                List.of("4 + 6", "3 + 7", "5 + 5"), "Nông trại táo", GameType.CUSTOM,
                List.of(GameType.QUIZ), List.of(), List.of());
        var planC = planner.plan(Subject.MATH, GradeLevel.GRADE_1, cardC, "Bé kéo giỏ hứng táo rơi xuống có tổng bằng 10");
        assertThat(planC.validation().valid()).isTrue();
        assertThat(planC.plan().requestGroup()).isEqualTo(RequestGroup.C);
        assertThat(planC.plan().generationLevel()).isEqualTo(3);
        assertThat(planC.plan().patternId()).isEqualTo("cpf-fall-and-catch");

        // Nhóm D: có yêu cầu chưa hỗ trợ (ghi âm) -> trả phương án gần nhất an toàn.
        var cardD = new GameUnderstanding("Phát âm màu sắc", "Nghe mẫu rồi chọn hình đúng",
                List.of("red", "blue", "green"), "Lớp học", GameType.AUDIO_VISUAL_MATCH,
                List.of(GameType.QUIZ),
                List.of(new GameUnderstanding.UnsupportedNeed("Ghi âm và chấm phát âm", "Chuyển sang nghe phát âm chuẩn rồi chọn hình")),
                List.of());
        var planD = planner.plan(Subject.ENGLISH, GradeLevel.GRADE_3, cardD, "Bé ghi âm đọc màu sắc tiếng Anh");
        assertThat(planD.validation().valid()).isTrue();
        assertThat(planD.plan().requestGroup()).isEqualTo(RequestGroup.D);
        assertThat(planD.plan().unsupported()).hasSize(1);
    }

    @Test
    void planValidatorRejectsInvalidPatternGradeMismatchMissingIntrinsicIntegrationAndBrokenGroupD() {
        var badPlan = new GameDesignPlan(
                RequestGroup.D,
                "word-scramble-spelling",
                GameType.WORD_SCRAMBLE,
                1,
                Subject.MATH,
                GradeLevel.KINDERGARTEN,
                AgeProfile.Tier.PRESCHOOL,
                "LITTLE",
                "Mục tiêu",
                "", // Thiếu playerAction
                "   ", // Thiếu learningAction
                "",
                5,
                List.of(),
                List.of(), // Nhóm D nhưng không có unsupported
                List.of());

        var result = validator.validate(badPlan);

        assertThat(result.valid()).isFalse();
        assertThat(result.errors())
                .extracting(e -> e.path())
                .contains("$.subject", "$.gradeLevel", "$.playerAction", "$.learningAction", "$.unsupported");

        // Kiểm tra thêm: CUSTOM gắn nhóm A/B, số câu <= 0, ageTier/uiFrame lệch.
        var badCustomPlan = new GameDesignPlan(
                RequestGroup.A,
                "cpf-tap-floating",
                GameType.CUSTOM,
                3,
                Subject.MATH,
                GradeLevel.KINDERGARTEN,
                AgeProfile.Tier.UPPER_PRIMARY,
                "STUDENT",
                "Đếm số",
                "Chạm bóng",
                "Nhận biết số",
                "",
                0,
                List.of(),
                List.of(),
                List.of());
        var badCustomResult = validator.validate(badCustomPlan);
        assertThat(badCustomResult.valid()).isFalse();
        assertThat(badCustomResult.errors())
                .extracting(e -> e.path())
                .contains("$.requestGroup", "$.estimatedQuestionCount", "$.ageTier", "$.uiFrame");
    }

    @Test
    void plannerForKindergartenCustomNeverPicksGradeIneligibleAimShootPattern() {
        var card = new GameUnderstanding("Nhận biết số đến 5", "Chạm bóng",
                List.of("1", "2", "3", "4"), "Sân chơi", GameType.CUSTOM,
                List.of(GameType.QUIZ), List.of(), List.of());

        // Từ khóa "kéo ná bắn bóng" khớp cpf-aim-shoot-target (chỉ Lớp 1–5) nhưng Mầm non phải lọc sang mẫu hợp lệ.
        var planned = planner.plan(Subject.MATH, GradeLevel.KINDERGARTEN, card, "kéo ná bắn bóng nhận biết số");

        assertThat(planned.validation().valid()).isTrue();
        assertThat(planned.plan().patternId()).isNotEqualTo("cpf-aim-shoot-target");
    }

    @Test
    void pedagogyConfigurationResolvesPrimaryPedagogyCriticWithoutBeanAmbiguity() {
        var runner = new org.springframework.boot.test.context.runner.ApplicationContextRunner()
                .withBean(JsonMapper.class, JsonMapper::new)
                .withUserConfiguration(PedagogyConfiguration.class);

        runner.run(ctx -> {
            assertThat(ctx).hasNotFailed();
            assertThat(ctx.getBean(PedagogyCritic.class)).isInstanceOf(CompositePedagogyCritic.class);
            assertThat(ctx.getBean(GamePlannerService.class)).isNotNull();
            assertThat(ctx.getBean(PatternBank.class).allPatterns()).hasSize(16);
        });

        runner.withPropertyValues(
                        "app.ai.gemini.game-generation.enabled=true",
                        "app.generation.pedagogy-critic.enabled=true")
                .withBean("gameGenerationChatModel", dev.langchain4j.model.chat.ChatModel.class,
                        () -> org.mockito.Mockito.mock(dev.langchain4j.model.chat.ChatModel.class))
                .run(ctx -> {
                    assertThat(ctx).hasNotFailed();
                    assertThat(ctx.getBean(PedagogyCritic.class)).isInstanceOf(CompositePedagogyCritic.class);
                    assertThat(ctx.getBean(GeminiPedagogyCritic.class)).isNotNull();
                });
    }
}
