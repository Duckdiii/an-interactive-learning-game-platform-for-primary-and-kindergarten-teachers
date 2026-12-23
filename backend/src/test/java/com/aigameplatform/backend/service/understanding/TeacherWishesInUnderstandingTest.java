package com.aigameplatform.backend.service.understanding;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.aigameplatform.backend.dto.request.UnderstandGameRequest;
import com.aigameplatform.backend.dto.response.GameUnderstandingResponse;
import com.aigameplatform.backend.dto.understanding.ChatTurn;
import com.aigameplatform.backend.dto.understanding.GameUnderstanding;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;

class TeacherWishesInUnderstandingTest {

    private static GameUnderstandingResponse honor(String said, GameType aiType, String... needs) {
        var unsupported = java.util.Arrays.stream(needs)
                .map(need -> new GameUnderstanding.UnsupportedNeed(need, "làm thay")).toList();
        var card = new GameUnderstanding("", "Trẻ chọn đáp án", List.of(), "", aiType, List.of(), unsupported, List.of());
        return GameUnderstandingService.honorTeacherWishes(new GameUnderstandingResponse("Vâng ạ.", null, card, true),
                new UnderstandGameRequest(Subject.VIETNAMESE, GradeLevel.GRADE_2,
                        List.of(new ChatTurn(ChatTurn.Role.TEACHER, said)), null));
    }

    @Test
    void aScrambleRequestIsNotTurnedIntoAQuiz() {
        assertThat(honor("Làm game xếp chữ tên nghề", GameType.QUIZ).understanding().gameType())
                .isEqualTo(GameType.WORD_SCRAMBLE);
        assertThat(honor("Ghép chữ thành câu", GameType.ORDERING).understanding().gameType())
                .isEqualTo(GameType.ORDERING);
        assertThat(honor("Xếp chữ số theo thứ tự", GameType.ORDERING).understanding().gameType())
                .isEqualTo(GameType.ORDERING);
    }

    @Test
    void internalCodesBecomeNamesTeachersKnow() {
        assertThat(GameUnderstandingService.plainWords("màn WORD_SCRAMBLE, em dùng kiểu QUIZ cho GRADE_4."))
                .isEqualTo("màn Sắp xếp chữ cái, em dùng kiểu Trắc nghiệm cho lớp 4.");
        assertThat(GameUnderstandingService.plainWords("QUIZZES")).isEqualTo("QUIZZES");
    }

    @Test
    void onlyARealScrambleRequestForcesTheType() {
        assertThat(honor("bé ghép chữ với hình con vật", GameType.MATCHING).understanding().gameType())
                .isEqualTo(GameType.MATCHING);
        assertThat(honor("đừng làm xếp chữ, làm trắc nghiệm", GameType.QUIZ).understanding().gameType())
                .isEqualTo(GameType.QUIZ);
        assertThat(honor("xếp chữ tên nghề, theo thứ tự từ dễ đến khó", GameType.QUIZ).understanding().gameType())
                .isEqualTo(GameType.WORD_SCRAMBLE);
        assertThat(honor("điền từ, không cần ngân hàng từ", GameType.VISUAL_CLOZE).understanding().unsupported())
                .isEmpty();
    }

    @Test
    void explanationAfterEachQuizQuestionIsSupported() {
        assertThat(honor("Đúng sai, giải thích sau mỗi câu", GameType.QUIZ, "Giải thích sau mỗi câu")
                .understanding().unsupported()).isEmpty();
    }

    @Test
    void aWordBankIsReportedAsUnsupported() {
        var response = honor("Điền từ, có ngân hàng từ", GameType.VISUAL_CLOZE);

        assertThat(response.understanding().unsupported()).hasSize(1);
        assertThat(response.reply()).contains("ngân hàng từ");
    }
}
