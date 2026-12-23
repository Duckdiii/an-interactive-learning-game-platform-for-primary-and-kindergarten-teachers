package com.aigameplatform.backend.service.play;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.entity.Game;
import com.aigameplatform.backend.entity.Teacher;
import com.aigameplatform.backend.entity.enums.SessionStatus;
import com.aigameplatform.backend.entity.session.SoloSession;
import com.aigameplatform.backend.repository.GameRepository;
import com.aigameplatform.backend.repository.GameSessionRepository;
import com.aigameplatform.backend.repository.ParticipantRepository;
import com.aigameplatform.backend.repository.SessionParticipantScoreRepository;
import com.aigameplatform.backend.repository.TeacherRepository;
import com.aigameplatform.backend.repository.TeamRepository;
import com.aigameplatform.backend.security.AuthenticatedTeacher;
import com.aigameplatform.backend.service.classroom.ClassroomService;
import com.aigameplatform.backend.service.classroom.SessionRoster;
import com.aigameplatform.backend.service.validation.safety.BlockedWordList;
import java.util.Optional;
import org.springframework.messaging.simp.SimpMessagingTemplate;

/** {@link SessionService} với phụ thuộc giả và một phòng SOLO, cho các test thiết kế theo bảng. */
final class SessionServiceFixture {

    final AuthenticatedTeacher teacher = new AuthenticatedTeacher("t1", "t@example.com", "s1");
    final GameSessionRepository sessions = mock(GameSessionRepository.class);
    final LiveArenaService liveArena = mock(LiveArenaService.class);
    final SessionService service;

    SessionServiceFixture() {
        BlockedWordList words = mock(BlockedWordList.class);
        when(words.findIn(any())).thenReturn(Optional.empty());
        service = new SessionService(sessions, mock(GameRepository.class), mock(TeacherRepository.class),
                mock(ParticipantRepository.class), mock(TeamRepository.class), mock(SessionParticipantScoreRepository.class),
                words, liveArena, mock(LeaderboardRegistry.class), mock(SimpMessagingTemplate.class),
                mock(ClassroomService.class), mock(SessionRoster.class));
    }

    SoloSession session(SessionStatus status) {
        Teacher author = new Teacher();
        author.setId("t1");
        Game game = new Game();
        game.setId("g1");
        game.setAuthor(author);
        SoloSession session = new SoloSession();
        session.setId("s1");
        session.setGame(game);
        session.setTeacher(author);
        session.setStatus(status);
        when(sessions.findById("s1")).thenReturn(Optional.of(session));
        when(sessions.findByIdForUpdate("s1")).thenReturn(Optional.of(session));
        return session;
    }

    String join(String nickname) {
        return service.joinSession("s1", new com.aigameplatform.backend.dto.session.JoinRequest(nickname, null), null)
                .nickname();
    }
}
