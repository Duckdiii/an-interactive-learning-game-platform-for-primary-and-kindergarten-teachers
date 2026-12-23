package com.aigameplatform.backend.service.factory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Random;

import org.junit.jupiter.api.Test;

import com.aigameplatform.backend.dto.dsl.MatchingGameDsl;
import com.aigameplatform.backend.dto.dsl.ai.AiSide;
import com.aigameplatform.backend.dto.dsl.ai.MatchingAiOutput;
import com.aigameplatform.backend.dto.dsl.ai.AiPair;
import com.aigameplatform.backend.dto.dsl.ai.MatchingAiQuestion;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.service.testsupport.GameTestFixtures;

class OnePictureSetTest {

    private final GameDslFactoryRegistry registry = GameTestFixtures.factoryRegistry(new Random(1));

    @Test
    void theEnglishWordIsNeverRemoved() {
        var output = new MatchingAiOutput(List.of(new MatchingAiQuestion(List.of(
                new AiPair(new AiSide("cat", null, "fluent-animal-cat"), new AiSide("con mèo", null, null)),
                new AiPair(new AiSide("dog", null, "kenney-animal-dog"), new AiSide("con chó", null, null))), null)), null, null);

        var game = (MatchingGameDsl) registry.create(GameType.MATCHING, output,
                new GameDslRequest("Nối từ tiếng Anh với nghĩa, có hình", Subject.ENGLISH, GradeLevel.GRADE_1));

        assertThat(game.questions().getFirst().pairs()).extracting(pair -> pair.left().text()).containsExactly("cat", "dog");
    }

    @Test
    void theEnglishPictureColumnHasNoVietnameseWordsAndStaysValid() {
        var output = new MatchingAiOutput(List.of(new MatchingAiQuestion(List.of(
                new AiPair(new AiSide("con mèo", null, "fluent-animal-cat"), new AiSide("cat", null, null)),
                new AiPair(new AiSide("con chó", null, "kenney-animal-dog"), new AiSide("dog", null, null)),
                new AiPair(new AiSide("con vịt", null, "fluent-animal-duck"), new AiSide("duck", null, null))), null)), null, null);

        var game = (MatchingGameDsl) registry.create(GameType.MATCHING, output,
                new GameDslRequest("Nối hình với từ tiếng Anh", Subject.ENGLISH, GradeLevel.GRADE_1));

        assertThat(game.questions().getFirst().pairs()).allSatisfy(pair -> {
            assertThat(pair.left().imageUrl()).isNotNull();
            assertThat(pair.left().text()).isNull();
            // Chó được chọn bộ Kenney, đổi sang bộ Fluent cho cùng nét vẽ.
            assertThat(pair.left().imageUrl()).doesNotContain("kenney");
        });
        assertThat(GameTestFixtures.schemaAndBusinessRuleValidation(tools.jackson.databind.json.JsonMapper.builder().build())
                .validate(tools.jackson.databind.json.JsonMapper.builder().build().valueToTree(game)).errors()).isEmpty();
    }
}
