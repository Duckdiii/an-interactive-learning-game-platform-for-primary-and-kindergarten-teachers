package com.aigameplatform.backend.service.play.grading;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.entity.Game;
import com.aigameplatform.backend.entity.question.QuizQuestion;
import com.aigameplatform.backend.entity.session.SelfSession;
import org.junit.jupiter.api.Test;

/** Game tắt đếm ngược: không hết giờ và không trừ điểm theo tốc độ; game bật giữ nguyên luật cũ. */
class PlayRecorderTimerTest {

    private static GradeContext context(boolean timerEnabled, int timeSpentMs) {
        Game game = new Game();
        game.setTimerEnabled(timerEnabled);
        SelfSession session = new SelfSession();
        session.setGame(game);
        QuizQuestion question = new QuizQuestion();
        question.setTimeLimit(10);
        question.setPoint(10);
        return new GradeContext(session, null, question, 0, null, null, null, timeSpentMs);
    }

    @Test
    void withTheTimerOnAnAnswerAfterTheLimitIsTimedOutAndSlowPointsAreHalved() {
        assertThat(PlayRecorder.isOverTime(context(true, 60_000))).isTrue();
        assertThat(PlayRecorder.points(context(true, 10_000))).isEqualTo(5);
        assertThat(PlayRecorder.points(context(true, 0))).isEqualTo(10);
    }

    @Test
    void withTheTimerOffNoAnswerIsEverTimedOutAndCorrectAlwaysGetsFullPoints() {
        assertThat(PlayRecorder.isOverTime(context(false, 3_600_000))).isFalse();
        assertThat(PlayRecorder.points(context(false, 3_600_000))).isEqualTo(10);
    }
}
