package com.aigameplatform.backend.repository;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.entity.Game;
import com.aigameplatform.backend.entity.Teacher;
import com.aigameplatform.backend.entity.enums.GameStatus;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.entity.question.QuestionGame;
import com.aigameplatform.backend.entity.session.Participant;
import com.aigameplatform.backend.entity.session.SelfSession;
import com.aigameplatform.backend.entity.session.SoloSession;
import com.aigameplatform.backend.entity.session.TeacherSession;
import com.aigameplatform.backend.service.strategy.GameContentStrategyRegistry;
import jakarta.persistence.EntityManager;
import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/** Chạy thật hai truy vấn gom nhóm của GET /games (JPQL + ánh xạ projection) trên H2 chế độ PostgreSQL. */
@Tag("integration")
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:game_list_stats;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.moderation.required=false",
        "app.curriculum-rag.enabled=false",
        "app.ai.gemini.game-generation.enabled=false"
})
@ActiveProfiles("test")
@TestPropertySource(properties = {"spring.jpa.hibernate.ddl-auto=create-drop", "spring.flyway.enabled=false"})
class GameListStatsQueryTest {
    @Autowired private GameRepository games;
    @Autowired private GameSessionRepository sessions;
    @Autowired private TeacherRepository teachers;
    @Autowired private GameContentStrategyRegistry strategies;
    @Autowired private EntityManager entityManager;
    @Autowired private JsonMapper mapper;

    @Test
    @Transactional
    void countsActiveQuestionsAndOnlyTeacherSessionsThatStudentsJoined() throws Exception {
        Teacher teacher = teacher();
        Teacher other = teacher();
        Game quiz = game(teacher);
        // Câu đã bị thay (retired) không tính.
        quiz.getQuestions().get(0).setRetired(true);
        Game otherGame = game(other);
        games.saveAndFlush(quiz);

        LocalDateTime earlier = LocalDateTime.of(2026, 11, 20, 8, 0);
        LocalDateTime later = LocalDateTime.of(2026, 12, 1, 9, 30);
        sessions.save(solo(quiz, teacher, earlier, true));
        sessions.save(solo(quiz, teacher, later, true));
        // Phiên mở rồi bỏ, chưa ai vào: không tính, kể cả khi mới hơn.
        sessions.save(solo(quiz, teacher, later.plusDays(1), false));
        // Học sinh tự luyện qua liên kết: không tính.
        SelfSession self = new SelfSession();
        self.setGame(quiz);
        self.setCreatedAt(later.plusDays(2));
        self.getParticipants().add(participant());
        sessions.save(self);
        sessions.save(solo(otherGame, other, later, true));
        sessions.flush();
        entityManager.clear();

        var counts = games.countQuestionsByAuthor(teacher.getId());
        assertThat(counts).singleElement().satisfies(count -> {
            assertThat(count.getGameId()).isEqualTo(quiz.getId());
            assertThat(count.getQuestionCount()).isEqualTo(quizQuestions - 1L);
        });

        var plays = sessions.findPlayStatsByAuthor(teacher.getId());
        assertThat(plays).singleElement().satisfies(stats -> {
            assertThat(stats.getGameId()).isEqualTo(quiz.getId());
            assertThat(stats.getPlayCount()).isEqualTo(2);
            assertThat(stats.getLastPlayedAt()).isEqualTo(later);
        });
    }

    @Test
    @Transactional
    void abandonedSelfSessionNoLongerLocksEditsButRecentOneAndRoomDo() throws Exception {
        Teacher teacher = teacher();
        Game quiz = game(teacher);
        LocalDateTime now = LocalDateTime.of(2026, 12, 7, 12, 0);
        var active = List.of(com.aigameplatform.backend.entity.enums.SessionStatus.WAITING,
                com.aigameplatform.backend.entity.enums.SessionStatus.ACTIVE);

        // Em mở link cách đây 5 giờ rồi bỏ đi (phiên còn hạn 24 giờ): không khóa.
        sessions.saveAndFlush(self(quiz, now.minusHours(5), now.plusHours(19)));
        assertThat(sessions.hasUnfinishedSession(quiz.getId(), active, now, now.minusHours(2))).isFalse();

        // Em vừa mở cách đây 10 phút: khóa.
        sessions.saveAndFlush(self(quiz, now.minusMinutes(10), now.plusHours(23)));
        assertThat(sessions.hasUnfinishedSession(quiz.getId(), active, now, now.minusHours(2))).isTrue();
    }

    @Test
    @Transactional
    void waitingRoomStillLocksEdits() throws Exception {
        Teacher teacher = teacher();
        Game quiz = game(teacher);
        LocalDateTime now = LocalDateTime.of(2026, 12, 7, 12, 0);
        sessions.saveAndFlush(solo(quiz, teacher, now.minusDays(1), false));
        assertThat(sessions.hasUnfinishedSession(quiz.getId(),
                List.of(com.aigameplatform.backend.entity.enums.SessionStatus.WAITING), now, now.minusHours(2))).isTrue();
    }

    private static SelfSession self(Game game, LocalDateTime createdAt, LocalDateTime expiresAt) {
        SelfSession session = new SelfSession();
        session.setGame(game);
        session.setCreatedAt(createdAt);
        session.setSessionExpiresAt(expiresAt);
        return session;
    }

    // Số câu của bộ mẫu quiz.json, ghi lại khi dựng game.
    private int quizQuestions;

    private Teacher teacher() {
        Teacher teacher = new Teacher();
        teacher.setEmail("list-stats-" + UUID.randomUUID() + "@example.invalid");
        teacher.setFullName("GET /games stats fixture");
        teacher.setPasswordHash("not-a-login-credential");
        return teachers.saveAndFlush(teacher);
    }

    private Game game(Teacher author) throws Exception {
        GameDsl dsl;
        try (InputStream input = getClass().getResourceAsStream("/dsl-examples/quiz.json")) {
            dsl = mapper.readValue(input, GameDsl.class);
        }
        List<QuestionGame> questions = strategies.get(GameType.QUIZ).parseToQuestions(dsl);
        quizQuestions = questions.size();
        Game game = new Game();
        game.setAuthor(author);
        game.setTitle("GET /games stats fixture");
        game.setTopic("Synthetic query test");
        game.setGameType(GameType.QUIZ);
        game.setGrade(GradeLevel.GRADE_1);
        game.setSubject(Subject.MATH);
        game.setSchemaVersion(dsl.schemaVersion());
        game.setQuestionNum(questions.size());
        game.setStatus(GameStatus.PUBLISHED);
        game.setQuestions(questions);
        return games.saveAndFlush(game);
    }

    private static TeacherSession solo(Game game, Teacher teacher, LocalDateTime createdAt, boolean joined) {
        SoloSession session = new SoloSession();
        session.setGame(game);
        session.setTeacher(teacher);
        session.setCreatedAt(createdAt);
        if (joined) session.getParticipants().add(participant());
        return session;
    }

    private static Participant participant() {
        Participant participant = new Participant();
        participant.setStudentNickname("Bé An");
        return participant;
    }
}
