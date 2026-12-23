package com.aigameplatform.backend.service.play;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.entity.Game;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.SessionStatus;
import com.aigameplatform.backend.entity.session.Participant;
import com.aigameplatform.backend.entity.session.SelfSession;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.repository.GameRepository;
import com.aigameplatform.backend.repository.GameSessionRepository;
import com.aigameplatform.backend.repository.ParticipantRepository;
import com.aigameplatform.backend.repository.SelfSessionRepository;
import com.aigameplatform.backend.service.strategy.GameContentStrategyRegistry;
import java.time.LocalDateTime;
import java.util.Optional;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import tools.jackson.databind.json.JsonMapper;

/** Biên của timeSpentMs do client khai. Game không có câu hỏi nên giá trị hợp lệ đi tiếp tới 404. */
class AnswerTimeBoundaryTest {

    @ParameterizedTest(name = "timeSpentMs {0} -> {1}")
    @CsvSource({"-1, VALIDATION_ERROR", "0, NOT_FOUND", "3600000, NOT_FOUND", "3600001, VALIDATION_ERROR"})
    void timeSpentLimits(int timeSpentMs, ErrorCode expected) {
        JsonMapper mapper = JsonMapper.builder().build();
        SelfSessionRepository sessions = mock(SelfSessionRepository.class);
        Game game = new Game();
        game.setGameType(GameType.QUIZ);
        Participant participant = new Participant();
        participant.setId("p1");
        SelfSession session = new SelfSession();
        session.setGame(game);
        session.setStatus(SessionStatus.ACTIVE);
        session.setSessionExpiresAt(LocalDateTime.now().plusHours(1));
        session.getParticipants().add(participant);
        when(sessions.findByIdForUpdate("s1")).thenReturn(Optional.of(session));
        StudentPlayService service = StudentPlayTestSupport.service(mock(GameRepository.class), sessions,
                mock(GameSessionRepository.class), mock(ParticipantRepository.class),
                mock(GameContentStrategyRegistry.class), mapper);

        assertThatThrownBy(() -> service.interact("s1", "p1",
                mapper.createObjectNode().put("questionId", "q1").put("timeSpentMs", timeSpentMs)))
                .isInstanceOf(ApiException.class).extracting("errorCode").isEqualTo(expected);
    }
}
