package com.aigameplatform.backend.service.understanding;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.dto.request.UnderstandGameRequest;
import com.aigameplatform.backend.dto.understanding.ChatTurn;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.service.pedagogy.AgeProfileCatalog;
import com.aigameplatform.backend.service.pedagogy.QuestionBudgetPolicy;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import tools.jackson.databind.json.JsonMapper;

/** Số câu và công tắc đếm ngược của thẻ "hiểu ý": cắt về trần thời gian chơi, điền mặc định theo tuổi. */
class GameUnderstandingBudgetTest {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    /** @param extra phần thêm vào thẻ, ví dụ {@code , "questionCount": 20} */
    private static String ai(String extra) {
        return "{\"reply\": \"Em hiểu rồi.\", \"question\": {\"text\": \"\", \"quickReplies\": []}, \"understanding\": {"
                + "\"learningGoal\": \"Đếm trong phạm vi 20\", \"childAction\": \"Chọn đáp án\", "
                + "\"content\": [\"1-5\", \"6-10\", \"11-20\"], \"setting\": \"Nông trại\", \"gameType\": \"QUIZ\", "
                + "\"alternativeGameTypes\": [], \"unsupported\": [], \"assumptions\": []" + extra + "}}";
    }

    private static GameUnderstandingService service(String aiReply, boolean withPolicy) {
        var beans = new StaticListableBeanFactory();
        beans.addBean("generator", (GameUnderstandingGenerator) (system, user) -> aiReply);
        var service = new GameUnderstandingService(beans.getBeanProvider(GameUnderstandingGenerator.class),
                new UnderstandingPromptBuilder(MAPPER), MAPPER);
        if (withPolicy) service.setBudgetPolicy(new QuestionBudgetPolicy(AgeProfileCatalog.defaultInstance()));
        return service;
    }

    private static UnderstandGameRequest request(GradeLevel grade) {
        return new UnderstandGameRequest(Subject.MATH, grade,
                List.of(new ChatTurn(ChatTurn.Role.TEACHER, "Làm 20 câu đếm số")), null);
    }

    @Test
    void aRequestAboveTheCapIsCutToTheCapAndTheTeacherIsTold() {
        var result = service(ai(", \"questionCount\": 20, \"timerEnabled\": true"), true).understand(request(GradeLevel.GRADE_1));

        int max = result.limits().maxQuestions();
        assertThat(max).isLessThan(20);
        assertThat(result.understanding().questionCount()).isEqualTo(max);
        assertThat(result.reply()).startsWith("Em hiểu rồi.").contains("tối đa " + max + " câu").contains("phút");
        assertThat(result.limits().secondsPerQuestion()).isPositive();
        assertThat(result.limits().budgetMinutes()).isEqualTo(10);
    }

    @Test
    void aRequestInsideTheCapIsKeptAsIsWithoutANotice() {
        var result = service(ai(", \"questionCount\": 4, \"timerEnabled\": true"), true).understand(request(GradeLevel.GRADE_1));

        assertThat(result.understanding().questionCount()).isEqualTo(4);
        assertThat(result.reply()).isEqualTo("Em hiểu rồi.");
    }

    @Test
    void aMissingCountIsSuggestedFromTheContentAndStaysInsideTheCap() {
        var result = service(ai(""), true).understand(request(GradeLevel.GRADE_1));

        // 3 mục nội dung nằm trong khung 3-8 của lớp 1.
        assertThat(result.understanding().questionCount()).isEqualTo(3);
    }

    @Test
    void aMissingTimerFollowsTheAgeProfile() {
        var kindergarten = service(ai(", \"questionCount\": 4"), true).understand(request(GradeLevel.KINDERGARTEN));
        var gradeThree = service(ai(", \"questionCount\": 4"), true).understand(request(GradeLevel.GRADE_3));

        assertThat(kindergarten.understanding().timerEnabled()).isFalse();
        assertThat(gradeThree.understanding().timerEnabled()).isTrue();
    }

    @Test
    void anExplicitNoCountdownIsKeptEvenForOlderGrades() {
        var result = service(ai(", \"questionCount\": 6, \"timerEnabled\": false"), true).understand(request(GradeLevel.GRADE_3));

        assertThat(result.understanding().timerEnabled()).isFalse();
    }

    @Test
    void withoutAPolicyTheCardPassesThroughAndHasNoLimits() {
        var result = service(ai(", \"questionCount\": 20, \"timerEnabled\": true"), false).understand(request(GradeLevel.GRADE_1));

        assertThat(result.limits()).isNull();
        assertThat(result.understanding().questionCount()).isEqualTo(20);
    }

    @Test
    void theSystemPromptTellsTheAssistantAboutQuestionCountAndCountdown() {
        var prompt = new UnderstandingPromptBuilder(MAPPER).systemPrompt();

        assertThat(prompt).contains("questionCount").contains("timerEnabled");
    }
}
