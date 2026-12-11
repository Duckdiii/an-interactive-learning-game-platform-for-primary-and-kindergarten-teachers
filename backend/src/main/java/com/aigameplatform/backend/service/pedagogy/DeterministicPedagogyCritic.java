package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import java.util.List;
import java.util.Objects;
import tools.jackson.databind.JsonNode;

/**
 * Tầng 1 (xác định, không tốn chi phí LLM) của Pedagogy Critic: áp bộ luật lứa tuổi dùng chung
 * ({@link AgeProfileChecker}) cho cả game DSL và game CPF.
 */
public class DeterministicPedagogyCritic implements PedagogyCritic {

    public static final String REVIEWER_ID = "deterministic-age-critic-v1";

    private final AgeProfileChecker ageChecker;

    public DeterministicPedagogyCritic(AgeProfileChecker ageChecker) {
        this.ageChecker = Objects.requireNonNull(ageChecker, "ageChecker is required");
    }

    @Override
    public PedagogyCritique critiqueDsl(GameDsl game, String teacherTopic, String curriculumContext) {
        List<PedagogyCritique.CritiqueIssue> issues = toIssues(ageChecker.checkDsl(game));
        return PedagogyCritique.fromIssues(issues, REVIEWER_ID);
    }

    @Override
    public PedagogyCritique critiqueCpf(JsonNode cpfGame, Subject subject, GradeLevel gradeLevel, String teacherIdea) {
        List<PedagogyCritique.CritiqueIssue> issues = toIssues(ageChecker.checkCpf(cpfGame));
        return PedagogyCritique.fromIssues(issues, REVIEWER_ID);
    }

    private static List<PedagogyCritique.CritiqueIssue> toIssues(List<AgeProfileChecker.AgeRuleFinding> findings) {
        return findings.stream()
                .map(f -> new PedagogyCritique.CritiqueIssue(
                        f.path(),
                        f.severity() == AgeProfileChecker.Severity.ERROR
                                ? PedagogyCritique.Severity.ERROR
                                : PedagogyCritique.Severity.WARN,
                        f.ruleCode(),
                        f.message()))
                .toList();
    }
}
