package com.aigameplatform.backend.service.generation;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.dto.dsl.OddOneOutGameDsl;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.OddOneOutMode;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.entity.enums.VisualClozeMode;
import com.aigameplatform.backend.service.factory.GameDslRequest;
import com.aigameplatform.backend.service.factory.OddOneOutGameDslFactory;
import com.aigameplatform.backend.service.validation.ai.AiOutputValidator;
import java.util.Random;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class OddOneOutImageAiTest {
    private final AiOutputValidator validator = new AiOutputValidator(JsonMapper.builder().build());

    @Test
    void validAiIdsBecomeCatalogBackedImageQuestion() {
        String json = """
                {"questions":[{"questionText":"Hình nào không phải trái cây?",
                  "items":["apple","banana","grapes","carrot"],"oddOneOutIndex":3}]}
                """;
        var output = validator.validate(GameType.ODD_ONE_OUT, json, true);
        assertThat(output.valid()).isTrue();
        var request = new GameDslRequest("Trái cây", Subject.VIETNAMESE, GradeLevel.GRADE_1,
                null, null, VisualClozeMode.IMAGE, null, null);
        OddOneOutGameDsl game = new OddOneOutGameDslFactory(new Random(4), com.aigameplatform.backend.service.testsupport.GameAssetCatalogFixture.ASSETS, new com.aigameplatform.backend.service.media.NotoEmojiCatalog()).createImage(output.output(), request);
        assertThat(game.mode()).isEqualTo(OddOneOutMode.IMAGE);
        var question = game.questions().getFirst();
        assertThat(question.questionText()).isEqualTo("Hình nào không phải trái cây?");
        assertThat(question.items()).hasSize(4).allSatisfy(item -> {
            assertThat(item.assetId()).isNotBlank();
            assertThat(item.imageUrl()).startsWith("/assets/noto/");
        });
        assertThat(question.items().stream().filter(item -> item.id().equals(question.oddOneOutId())).findFirst().orElseThrow().assetId())
                .isEqualTo("carrot");
    }

    @Test
    void projectClothesAndFoodPassBothSchemaAndBusinessRule() throws Exception {
        var catalog = new com.aigameplatform.backend.service.media.NotoEmojiCatalog(
                com.aigameplatform.backend.service.testsupport.GameAssetCatalogFixture.ASSETS);
        var output = validator.validate(GameType.ODD_ONE_OUT, """
                {"questions":[{"questionText":"Hình nào không phải quần áo?",
                  "items":["fluent-clothes-coat","fluent-clothes-scarf","fluent-clothes-shoes","fluent-food-corn"],"oddOneOutIndex":3}]}
                """, true);
        var request = new GameDslRequest("Quần áo", Subject.VIETNAMESE, GradeLevel.KINDERGARTEN,
                null, null, VisualClozeMode.IMAGE, null, null);
        OddOneOutGameDsl game = new OddOneOutGameDslFactory(new Random(4),
                com.aigameplatform.backend.service.testsupport.GameAssetCatalogFixture.ASSETS, catalog)
                .createImage(output.output(), request);

        var schema = new com.aigameplatform.backend.service.validation.GameDslSchemaRegistry()
                .schemaFor("1.1.0", GameType.ODD_ONE_OUT);
        assertThat(schema.validate(JsonMapper.builder().build().valueToTree(game))).isEmpty();
        assertThat(new com.aigameplatform.backend.service.validation.rule.OddOneOutRule(catalog).check(game)).isEmpty();
    }

    @Test
    void aiImageOutputMustContainAQuestionAndAtLeastFourItems() {
        assertThat(validator.validate(GameType.ODD_ONE_OUT,
                """
                {"questions":[{"items":["apple","banana","carrot"],"oddOneOutIndex":2}]}
                """, true).valid()).isFalse();
    }
}
