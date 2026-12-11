package com.aigameplatform.backend.service.validation;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.entity.enums.GameType;
import com.networknt.schema.InputFormat;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

class GameDslSchemaRegistryTest {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    @Test
    void loadsASchemaForEveryGameType() {
        GameDslSchemaRegistry registry = new GameDslSchemaRegistry();

        for (GameType type : GameType.dslTypes()) {
            assertThat(registry.schemaFor(type)).as("schema of %s", type).isNotNull();
        }
    }

    @Test
    void supportsOnlyVersion1_0_0() {
        assertThat(GameDslSchemaRegistry.SUPPORTED_VERSION).isEqualTo("1.0.0");
    }

    @Test
    void loadsImageModeSchemaWithoutReplacingFrozenVersion() {
        GameDslSchemaRegistry registry = new GameDslSchemaRegistry();

        assertThat(registry.schemaFor("1.0.0", GameType.VISUAL_CLOZE)).isNotNull();
        assertThat(registry.schemaFor("1.1.0", GameType.VISUAL_CLOZE)).isNotNull();
        assertThat(registry.schemaFor("1.1.0", GameType.QUIZ)).isNull();
    }

    @Test
    void versionedImageSchemasAcceptValidExplanationAndRejectOver300Chars() {
        GameDslSchemaRegistry registry = new GameDslSchemaRegistry();
        String ok = "Quan sát kỹ các đặc điểm để chọn đáp án đúng.";
        String tooLong = "x".repeat(301);

        String odd110 = """
                {"schemaVersion":"1.1.0","gameType":"ODD_ONE_OUT","mode":"IMAGE",
                 "metadata":{"title":"Tìm vật","subject":"VIETNAMESE","gradeLevel":"GRADE_1","topic":"Động vật"},
                 "gameplaySettings":{"hitboxScale":1.5},
                 "questions":[{"id":"q1","timeLimitSeconds":30,"points":10,"questionText":"Chọn vật khác loại",
                   "explanation":"%s","oddOneOutId":"a",
                   "items":[
                     {"id":"a","text":"Xe","assetId":"car","imageUrl":"/assets/noto/emoji_u1f697.svg"},
                     {"id":"b","text":"Mèo","assetId":"cat","imageUrl":"/assets/noto/emoji_u1f431.svg"},
                     {"id":"c","text":"Chó","assetId":"dog","imageUrl":"/assets/noto/emoji_u1f436.svg"},
                     {"id":"d","text":"Thỏ","assetId":"rabbit","imageUrl":"/assets/noto/emoji_u1f430.svg"}]}]}
                """;
        assertThat(registry.schemaFor("1.1.0", GameType.ODD_ONE_OUT).validate(odd110.formatted(ok), InputFormat.JSON)).isEmpty();
        assertThat(registry.schemaFor("1.1.0", GameType.ODD_ONE_OUT).validate(odd110.formatted(tooLong), InputFormat.JSON)).isNotEmpty();

        String vc110Text = """
                {"schemaVersion":"1.1.0","gameType":"VISUAL_CLOZE","mode":"TEXT",
                 "metadata":{"title":"Điền từ","subject":"VIETNAMESE","gradeLevel":"GRADE_1","topic":"Con vật"},
                 "gameplaySettings":{"hitboxScale":1.5},
                 "questions":[{"id":"q1","timeLimitSeconds":30,"points":10,"visualPrompt":"cat",
                   "explanation":"%s","sentenceTemplate":"Con ___ kêu meo meo.","correctAnswer":"mèo","distractors":["chó"]}]}
                """;
        assertThat(registry.schemaFor("1.1.0", GameType.VISUAL_CLOZE).validate(vc110Text.formatted(ok), InputFormat.JSON)).isEmpty();
        assertThat(registry.schemaFor("1.1.0", GameType.VISUAL_CLOZE).validate(vc110Text.formatted(tooLong), InputFormat.JSON)).isNotEmpty();

        String vcImage = """
                {"schemaVersion":"%s","gameType":"VISUAL_CLOZE","mode":"IMAGE",
                 "metadata":{"title":"Ghép hình","subject":"VIETNAMESE","gradeLevel":"GRADE_1","topic":"Con vật"},
                 "gameplaySettings":{"hitboxScale":1.5},
                 "questions":[{"id":"q1","timeLimitSeconds":30,"points":10,"questionText":"Ghép hình đúng",
                   "explanation":"%s","sceneImageUrl":"https://cdn.example.com/scene.png","sceneWidth":800,"sceneHeight":600,
                   "blanks":[{"id":"b1","x":200,"y":200,"correctOptionId":"o1"}],
                   "options":[
                     {"id":"o1","visualPrompt":"cat","imageUrl":"https://cdn.example.com/cat.png"},
                     {"id":"o2","visualPrompt":"dog","imageUrl":"https://cdn.example.com/dog.png"}]}]}
                """;
        for (String version : List.of("1.1.0", "1.2.0")) {
            assertThat(registry.schemaFor(version, GameType.VISUAL_CLOZE)
                    .validate(vcImage.formatted(version, ok), InputFormat.JSON)).isEmpty();
            assertThat(registry.schemaFor(version, GameType.VISUAL_CLOZE)
                    .validate(vcImage.formatted(version, tooLong), InputFormat.JSON)).isNotEmpty();
        }
    }

    @Test
    void businessRuleValidatorRejectsWhitespaceOnlyExplanation() throws Exception {
        BusinessRuleGameValidator validator = new BusinessRuleGameValidator(List.of(),
                new MediaUrlPolicy("http://localhost:8080/media", "", false));
        ObjectNode json = (ObjectNode) MAPPER.readTree(
                GameDslSchemaRegistryTest.class.getResourceAsStream("/dsl-examples/quiz.json"));
        ((ObjectNode) json.get("questions").get(0)).put("explanation", "   ");
        GameValidationContext context = new GameValidationContext(json);
        context.setGame(MAPPER.treeToValue(json, com.aigameplatform.backend.dto.dsl.QuizGameDsl.class));

        List<ValidationError> errors = validator.validate(context);

        assertThat(errors).anySatisfy(error -> assertThat(error.path()).isEqualTo("$.questions[0].explanation"));
    }
}
