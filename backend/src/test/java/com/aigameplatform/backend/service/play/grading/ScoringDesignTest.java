package com.aigameplatform.backend.service.play.grading;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import com.aigameplatform.backend.entity.Game;
import com.aigameplatform.backend.entity.question.QuizQuestion;
import com.aigameplatform.backend.entity.session.Participant;
import com.aigameplatform.backend.entity.session.SelfSession;
import com.aigameplatform.backend.repository.GameSessionRepository;
import com.aigameplatform.backend.repository.SelfSessionRepository;
import java.util.Map;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import tools.jackson.databind.json.JsonMapper;

/** BVA và decision table của chấm điểm, xem mục 2 và 3 của docs/testing/test-design-vao-phong-cham-diem.md. */
class ScoringDesignTest {

    private final PlayRecorder recorder = new PlayRecorder(JsonMapper.builder().build(),
            mock(SelfSessionRepository.class), mock(GameSessionRepository.class));

    private static GradeContext context(boolean timer, String outcome, int timeSpentMs) {
        Game game = new Game();
        game.setTimerEnabled(timer);
        SelfSession session = new SelfSession();
        session.setGame(game);
        QuizQuestion question = new QuizQuestion();
        question.setTimeLimit(10);
        question.setPoint(10);
        return new GradeContext(session, new Participant(), question, 0, null, null, outcome, timeSpentMs);
    }

    @ParameterizedTest(name = "{0} ms -> {1} điểm, hết giờ: {2}")
    @CsvSource({"0, 10, false", "5000, 8, false", "10000, 5, false", "11000, 5, false", "11001, 5, true"})
    void timeBoundaries(int timeSpentMs, int points, boolean overTime) {
        GradeContext context = context(true, null, timeSpentMs);

        assertThat(PlayRecorder.points(context)).isEqualTo(points);
        assertThat(PlayRecorder.isOverTime(context)).isEqualTo(overTime);
    }

    @ParameterizedTest(name = "{0}: đếm giờ {1}, {3} ms, outcome {2}, đúng {4} -> {5}, {6} điểm")
    @CsvSource({
            "R1,  true,  SKIPPED, 11001,   true,  TIMEOUT,   0",
            "R1b, true,  ,        11001,   true,  TIMEOUT,   0",
            "R2,  false, ,        3600000, true,  CORRECT,   10",
            "R3,  false, TIMEOUT, 1000,    true,  TIMEOUT,   0",
            "R4,  true,  SKIPPED, 1000,    true,  SKIPPED,   0",
            "R5,  true,  ,        10000,   true,  CORRECT,   5",
            "R6,  true,  ,        1000,    false, INCORRECT, 0",
    })
    void outcomeTable(String rule, boolean timer, String outcome, int timeSpentMs, boolean correct, String status,
            int points) {
        Map<String, Object> result = recorder.recordGraded(context(timer, outcome, timeSpentMs),
                Map.of("answer", "a"), Map.of("answer", "b"), correct);

        assertThat(result.get("status")).isEqualTo(status);
        assertThat(result.get("pointsEarned")).isEqualTo(points);
    }
}
