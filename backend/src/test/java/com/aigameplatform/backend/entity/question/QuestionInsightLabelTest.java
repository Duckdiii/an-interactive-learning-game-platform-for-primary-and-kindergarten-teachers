package com.aigameplatform.backend.entity.question;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.function.Supplier;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

class QuestionInsightLabelTest {

    // Các loại game không có chữ đề riêng, dùng nhãn mặc định của QuestionGame.
    static Stream<Supplier<QuestionGame>> gamesWithoutOwnText() {
        return Stream.of(DragDropQuestion::new, MatchingQuestion::new, MemoryCardQuestion::new,
                OrderingQuestion::new, AudioVisualMatchQuestion::new);
    }

    @ParameterizedTest
    @MethodSource("gamesWithoutOwnText")
    void usesSpokenPromptAsLabel(Supplier<QuestionGame> factory) {
        QuestionGame question = factory.get();
        question.setItemIndex(0);
        question.setAudioText("Bé hãy xếp rau vào giỏ nhé");

        assertThat(question.insightLabel()).isEqualTo("Bé hãy xếp rau vào giỏ nhé");
    }

    @ParameterizedTest
    @MethodSource("gamesWithoutOwnText")
    void fallsBackToOrdinalWhenThereIsNoPrompt(Supplier<QuestionGame> factory) {
        QuestionGame question = factory.get();
        question.setItemIndex(1);
        question.setAudioText("  ");

        assertThat(question.insightLabel()).isEqualTo("Câu 2");
    }
}
