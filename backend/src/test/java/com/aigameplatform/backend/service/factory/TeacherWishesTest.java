package com.aigameplatform.backend.service.factory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Random;

import org.junit.jupiter.api.Test;

import com.aigameplatform.backend.dto.dsl.MemoryCardGameDsl;
import com.aigameplatform.backend.dto.dsl.QuizGameDsl;
import com.aigameplatform.backend.dto.dsl.ai.AiMemoryCard;
import com.aigameplatform.backend.dto.dsl.ai.AiSide;
import com.aigameplatform.backend.dto.dsl.ai.MemoryCardAiOutput;
import com.aigameplatform.backend.dto.dsl.ai.MemoryCardAiQuestion;
import com.aigameplatform.backend.dto.dsl.ai.QuizAiOutput;
import com.aigameplatform.backend.dto.dsl.ai.QuizAiQuestion;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.service.testsupport.GameTestFixtures;

class TeacherWishesTest {

    @Test
    void onlyAClearRefusalOfPicturesCounts() {
        assertThat(TeacherWishes.noPictures("Lật thẻ phép cộng, không dùng hình.")).isTrue();
        assertThat(TeacherWishes.noPictures("không cần hình ảnh minh họa")).isTrue();
        assertThat(TeacherWishes.noPictures("không dùng hình tròn")).isFalse();
        assertThat(TeacherWishes.noPictures("không dùng ảnh bạo lực")).isFalse();
        assertThat(TeacherWishes.noPictures("câu nào cũng có hình")).isFalse();
        assertThat(TeacherWishes.noPictures("không dùng hình minh hoạ")).isTrue();
        assertThat(TeacherWishes.noPictures("không dùng tranh ảnh")).isTrue();
        assertThat(TeacherWishes.noPictures("không có hình nào trùng nhau")).isFalse();
        assertThat(TeacherWishes.noPictures("không dùng ảnh cho đáp án")).isFalse();
    }

    @Test
    void numberCardsHaveNoPictureWhenTheTeacherSaysSo() {
        var output = new MemoryCardAiOutput(List.of(new MemoryCardAiQuestion(List.of(
                new AiMemoryCard(null, "5", "num-5", new AiSide("năm", null, null)),
                new AiMemoryCard(null, "6", "num-6", new AiSide("sáu", null, null))), null)), null, null);
        var registry = GameTestFixtures.factoryRegistry(new Random(1));

        var game = (MemoryCardGameDsl) registry.create(GameType.MEMORY_CARD, output,
                new GameDslRequest("Lật thẻ số, không dùng hình", Subject.MATH, GradeLevel.GRADE_1));

        assertThat(game.questions().getFirst().pairs())
                .allSatisfy(pair -> assertThat(pair.content().imageUrl()).isNull());
    }

    @Test
    void theWishSurvivesTheShortenedTopic() {
        String topic = "a".repeat(300) + ". Không dùng hình.";

        assertThat(TeacherWishes.noPictures(TeacherWishes.keepInTopic(topic, 200))).isTrue();
        assertThat(TeacherWishes.keepInTopic(topic, 200)).hasSizeLessThanOrEqualTo(200);
    }

    @Test
    void trueFalseButtonsKeepTheSameOrder() {
        var question = new QuizAiQuestion("Đèn đỏ thì dừng lại?", List.of("Sai", "Đúng"), 1, null, null, null, null);
        var registry = GameTestFixtures.factoryRegistry(new Random(7));

        for (int i = 0; i < 20; i++) {
            var game = (QuizGameDsl) registry.create(GameType.QUIZ, new QuizAiOutput(List.of(question), null, null),
                    new GameDslRequest("Đúng sai giao thông", Subject.MATH, GradeLevel.GRADE_1));

            assertThat(game.questions().getFirst().options()).extracting("text").containsExactly("Đúng", "Sai");
            assertThat(game.questions().getFirst().correctOptionId()).isEqualTo("a");
        }
    }
}
