package com.aigameplatform.backend.db;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.entity.Game;
import com.aigameplatform.backend.entity.Teacher;
import com.aigameplatform.backend.entity.enums.GameStatus;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.KpiEventType;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.repository.GameRepository;
import com.aigameplatform.backend.repository.TeacherRepository;
import com.aigameplatform.backend.service.game.KpiRecorder;
import jakarta.persistence.EntityManager;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/** Chạy đúng file scripts/db/kpi-report.sql trên Postgres thật, trên migration thật. */
@Transactional
class KpiReportPostgresTest extends AbstractPostgresTest {

    @Autowired private KpiRecorder recorder;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private TeacherRepository teachers;
    @Autowired private GameRepository games;
    @Autowired private EntityManager entityManager;

    @Test
    void reportComputesTheFourKpis() throws IOException {
        Teacher author = new Teacher();
        author.setEmail("kpi-" + UUID.randomUUID() + "@example.invalid");
        author.setFullName("KPI");
        author.setPasswordHash("fixture");
        String teacher = teachers.saveAndFlush(author).getId();
        jdbc.update("delete from kpi_events");
        String edited = game(author);
        String regenerated = game(author);
        String questionRedone = game(author);
        String aiRevised = game(author);
        String draft = game(author);
        String[] all = {edited, regenerated, questionRedone, aiRevised, draft};
        for (int i = 0; i < all.length; i++) generate(teacher, all[i], (i + 1) * 10_000L);
        recorder.generated(teacher, null, 90_000);
        editLog(edited, "[\"/a\"]");
        editLog(aiRevised, "[\"/a\",\"/b\",\"/c\",\"/d\"]");
        editLog(draft, "[\"/a\",\"/b\",\"/c\",\"/d\"]");
        recorder.record(KpiEventType.REGENERATE_GAME, teacher, regenerated);
        recorder.record(KpiEventType.REGENERATE_GAME, teacher, regenerated, false);
        recorder.record(KpiEventType.REGENERATE_QUESTION, teacher, questionRedone);
        recorder.record(KpiEventType.REVISE_GAME, teacher, aiRevised);
        for (String id : new String[] {edited, regenerated, questionRedone, aiRevised}) {
            recorder.record(KpiEventType.PUBLISH, teacher, id);
        }
        entityManager.flush();

        var rows = jdbc.queryForList(Files.readString(Path.of("..", "scripts", "db", "kpi-report.sql")));

        assertThat(rows).extracting(row -> row.get("value"))
                .containsExactly(new BigDecimal("48.0"), new BigDecimal("50.0"), new BigDecimal("25.0"), new BigDecimal("40.0"));
    }

    private void editLog(String gameId, String paths) {
        jdbc.update("insert into edit_logs (id, edited_at, edited_by, game_id, changed_paths) values (?, now(), 'TEACHER', ?, ?)",
                UUID.randomUUID().toString(), gameId, paths);
    }

    private void generate(String teacher, String gameId, long ms) {
        recorder.generated(teacher, JsonMapper.shared().createObjectNode()
                .put("gameId", gameId).put("a", 1).put("b", 2).put("c", 3).put("d", 4), ms);
    }

    private String game(Teacher author) {
        Game game = new Game();
        game.setAuthor(author);
        game.setTitle("KPI");
        game.setGameType(GameType.QUIZ);
        game.setGrade(GradeLevel.GRADE_1);
        game.setSubject(Subject.MATH);
        game.setSchemaVersion("1.0.0");
        game.setStatus(GameStatus.DRAFT);
        return games.saveAndFlush(game).getId();
    }
}
