package com.aigameplatform.backend.service.understanding;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.aigameplatform.backend.dto.request.UnderstandGameRequest;
import com.aigameplatform.backend.dto.understanding.ChatTurn;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.exception.AiGenerationTimeoutException;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.service.generation.AiServiceUnavailableException;
import com.aigameplatform.backend.service.strategy.DragDropGameStrategy;
import com.aigameplatform.backend.service.strategy.GameContentStrategy;
import com.aigameplatform.backend.service.strategy.MatchingGameStrategy;
import com.aigameplatform.backend.service.strategy.MemoryCardGameStrategy;
import com.aigameplatform.backend.service.strategy.QuizGameStrategy;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import tools.jackson.databind.json.JsonMapper;

class GameUnderstandingServiceTest {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    private static final String CARD = """
            "understanding": {"learningGoal": "So sánh số trong phạm vi 10", "childAction": "Chọn dấu đúng",
              "content": ["3 ... 5", "", "7 ... 2"], "setting": "Bầu trời, bóng bay", "gameType": "CUSTOM",
              "alternativeGameTypes": ["SPOT_THE_TARGET", "CUSTOM", "QUIZ", "QUIZ", "MATCHING", "ORDERING"],
              "unsupported": [{"need": "Ghi âm giọng bé", "fallback": "Bé nghe rồi chọn"}, {"need": "", "fallback": "x"}],
              "assumptions": ["Phạm vi số trong 10"]}""";

    /** Generator giả: trả lần lượt các chuỗi cho sẵn và nhớ prompt đã nhận. */
    private static final class FakeGenerator implements GameUnderstandingGenerator {
        final List<String> replies;
        final List<String> userPrompts = new ArrayList<>();

        FakeGenerator(String... replies) {
            this.replies = new ArrayList<>(List.of(replies));
        }

        @Override
        public String generate(String systemPrompt, String userPrompt) {
            userPrompts.add(userPrompt);
            return replies.removeFirst();
        }
    }

    private static GameUnderstandingService service(GameUnderstandingGenerator generator) {
        var beans = new StaticListableBeanFactory();
        if (generator != null) beans.addBean("generator", generator);
        return new GameUnderstandingService(beans.getBeanProvider(GameUnderstandingGenerator.class),
                new UnderstandingPromptBuilder(MAPPER), MAPPER);
    }

    private static UnderstandGameRequest request(ChatTurn... turns) {
        return new UnderstandGameRequest(Subject.MATH, GradeLevel.GRADE_1, List.of(turns), null);
    }

    private static ChatTurn teacher(String text) {
        return new ChatTurn(ChatTurn.Role.TEACHER, text);
    }

    private static ChatTurn assistant(String text) {
        return new ChatTurn(ChatTurn.Role.ASSISTANT, text);
    }

    @Test
    void returnsTheCardNormalizedToTheContractLimits() {
        var generator = new FakeGenerator("{\"reply\": \"Em hiểu rồi.\", \"question\": {\"text\": \"\", \"quickReplies\": []}, " + CARD + "}");

        var result = service(generator).understand(request(teacher("Cho bé so sánh số, kiểu bắn bóng bay")));

        assertThat(result.ready()).isTrue();
        assertThat(result.question()).isNull();
        assertThat(result.reply()).isEqualTo("Em hiểu rồi.");
        var card = result.understanding();
        assertThat(card.gameType()).isEqualTo(GameType.CUSTOM);
        assertThat(card.alternativeGameTypes()).containsExactly(GameType.QUIZ, GameType.MATCHING);
        assertThat(card.content()).containsExactly("3 ... 5", "7 ... 2");
        assertThat(card.unsupported()).hasSize(1).first().satisfies(item -> assertThat(item.need()).isEqualTo("Ghi âm giọng bé"));
    }

    @Test
    void aQuestionMakesTheCardNotReadyAndKeepsAtMostFourQuickReplies() {
        var generator = new FakeGenerator("{\"reply\": \"\", \"question\": {\"text\": \"Phạm vi mấy ạ?\", "
                + "\"quickReplies\": [\"Trong 10\", \"Trong 20\", \"Trong 100\", \"Khác\", \"Thừa\"]}, " + CARD + "}");

        var result = service(generator).understand(request(teacher("Cho bé so sánh số")));

        assertThat(result.ready()).isFalse();
        assertThat(result.question().text()).isEqualTo("Phạm vi mấy ạ?");
        assertThat(result.question().quickReplies()).hasSize(4);
        assertThat(result.reply()).isNotBlank();
    }

    @Test
    void afterTwoAssistantTurnsTheQuestionIsDroppedAndThePromptSaysSo() {
        var generator = new FakeGenerator("{\"reply\": \"Ok\", \"question\": {\"text\": \"Hỏi nữa?\", \"quickReplies\": []}, " + CARD + "}");

        var result = service(generator).understand(request(teacher("So sánh số"), assistant("Phạm vi mấy?"),
                teacher("Trong 10"), assistant("Kiểu chơi nào?"), teacher("Bắn bóng")));

        assertThat(result.question()).isNull();
        assertThat(result.ready()).isTrue();
        assertThat(generator.userPrompts.getFirst()).contains("Đã hết lượt hỏi lại");
    }

    @Test
    void retriesOnceWhenTheJsonCannotBeReadThenGivesUp() {
        var recovered = new FakeGenerator("không phải json", "{\"reply\": \"Ok\", \"question\": {\"text\": \"\", \"quickReplies\": []}, " + CARD + "}");
        assertThat(service(recovered).understand(request(teacher("So sánh số"))).ready()).isTrue();

        var broken = new FakeGenerator("{", "{\"reply\": \"thiếu thẻ\"}");
        assertThatThrownBy(() -> service(broken).understand(request(teacher("So sánh số"))))
                .isInstanceOf(AiGenerationTimeoutException.class);
    }

    @Test
    void theLastMessageMustComeFromTheTeacher() {
        assertThatThrownBy(() -> service(new FakeGenerator()).understand(request(teacher("A"), assistant("B"))))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Tin nhắn cuối phải là của giáo viên");
    }

    @Test
    void aiFailureOrMissingConfigurationBecomesTheTimeoutError() {
        GameUnderstandingGenerator failing = (system, user) -> {
            throw new AiServiceUnavailableException("down", new RuntimeException("503"));
        };
        assertThatThrownBy(() -> service(failing).understand(request(teacher("So sánh số"))))
                .isInstanceOf(AiGenerationTimeoutException.class);
        assertThatThrownBy(() -> service(null).understand(request(teacher("So sánh số"))))
                .isInstanceOf(AiGenerationTimeoutException.class);
    }

    @Test
    void aMissingGameTypeFallsBackToQuizAndLongTextsAreCut() {
        String longGoal = "a".repeat(300);
        var generator = new FakeGenerator("{\"reply\": \"Ok\", \"question\": {\"text\": \"\", \"quickReplies\": []}, "
                + "\"understanding\": {\"learningGoal\": \"" + longGoal + "\", \"content\": null}}");

        var card = service(generator).understand(request(teacher("Ôn bài"))).understanding();

        assertThat(card.gameType()).isEqualTo(GameType.QUIZ);
        assertThat(card.learningGoal()).hasSize(200);
        assertThat(card.content()).isEmpty();
        assertThat(card.setting()).isEmpty();
    }

    private static int screens(GameContentStrategy<?, ?> strategy, boolean hasCard, String... ideas) {
        List<ChatTurn> turns = java.util.Arrays.stream(ideas).map(idea -> new ChatTurn(ChatTurn.Role.TEACHER, idea)).toList();
        return GameUnderstandingService.screensForItems(strategy, turns, hasCard, 7);
    }

    @Test
    void itemCountIsNotScreenCount() {
        var matching = new MatchingGameStrategy(MAPPER);
        var memory = new MemoryCardGameStrategy(MAPPER);
        var drag = new DragDropGameStrategy(MAPPER);
        assertThat(screens(matching, false, "Nối nghề nghiệp, 6 cặp")).isEqualTo(1);
        assertThat(screens(memory, false, "Lật thẻ bảng nhân 2: 8 cặp, mỗi lượt bé lật 2 thẻ")).isEqualTo(1);
        assertThat(screens(drag, false, "3 thùng rác. 9 vật, mỗi thùng đúng 3 vật")).isEqualTo(2);
        assertThat(screens(memory, false, "16 cặp", "thôi 8 cặp")).isEqualTo(1);
        assertThat(screens(new com.aigameplatform.backend.service.strategy.OrderingGameStrategy(MAPPER), false,
                "Sắp xếp 5 bước rửa tay")).isEqualTo(1);
        assertThat(screens(new com.aigameplatform.backend.service.strategy.OrderingGameStrategy(MAPPER), false,
                "mỗi màn 4 bước")).isEqualTo(7);
        // Giáo viên nói rõ số màn thì dùng đúng số đó.
        assertThat(screens(matching, false, "Làm 3 màn, mỗi màn 4 cặp")).isEqualTo(3);
        assertThat(screens(matching, false, "Làm ba màn, tổng 6 cặp")).isEqualTo(3);
        assertThat(screens(matching, false, "Số màn: 2. Tổng 6 cặp")).isEqualTo(2);
        // Không suy ra được tổng, loại game khác, hoặc đã có thẻ mà lượt mới không nhắc số: giữ nguyên.
        assertThat(screens(drag, false, "4 nhóm, mỗi nhóm 5 vật")).isEqualTo(7);
        assertThat(screens(matching, false, "mỗi màn 4 cặp")).isEqualTo(7);
        assertThat(screens(matching, false, "Bé soạn 1 cặp sách")).isEqualTo(7);
        assertThat(screens(new QuizGameStrategy(MAPPER), false, "6 cặp")).isEqualTo(7);
        assertThat(screens(matching, true, "6 cặp", "đổi bối cảnh sang biển")).isEqualTo(7);
    }

    @Test
    void fixedRepliesUseTheTeachersHonorific() {
        FakeGenerator generator = new FakeGenerator("""
                {"reply":"","question":{"text":"","quickReplies":[]},"understanding":{"gameType":"QUIZ","content":["1"]}}""");

        var result = service(generator).understand(request(teacher("Ôn bài")), "thầy");

        assertThat(result.reply()).contains("thầy xem lại").doesNotContain("thầy/cô");
    }

    @Test
    void honorificNeverRewritesWhatTheAiWrote() {
        FakeGenerator generator = new FakeGenerator("""
                {"reply":"Em làm chủ đề Biết ơn thầy/cô nhé.","question":{"text":"","quickReplies":[]},"understanding":{"gameType":"QUIZ","content":["1"]}}""");

        var result = service(generator).understand(request(teacher("Ôn bài")), "thầy");

        assertThat(result.reply()).isEqualTo("Em làm chủ đề Biết ơn thầy/cô nhé.");
    }
}
