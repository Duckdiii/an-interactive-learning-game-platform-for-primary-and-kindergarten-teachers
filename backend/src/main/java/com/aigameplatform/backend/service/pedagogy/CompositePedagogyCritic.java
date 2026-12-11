package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import tools.jackson.databind.JsonNode;

/**
 * Kết hợp Pedagogy Critic 2 tầng:
 * Tầng 1 ({@link DeterministicPedagogyCritic}) luôn chạy bằng luật độ tuổi dùng chung;
 * Tầng 2 ({@link GeminiPedagogyCritic}, tùy chọn) chạy thêm lượt phản biện sư phạm độc lập bằng LLM khi được bật.
 */
public class CompositePedagogyCritic implements PedagogyCritic {

    private final DeterministicPedagogyCritic deterministic;
    private final PedagogyCritic llmCritic;

    public CompositePedagogyCritic(DeterministicPedagogyCritic deterministic, PedagogyCritic llmCritic) {
        this.deterministic = Objects.requireNonNull(deterministic, "deterministic critic is required");
        this.llmCritic = llmCritic;
    }

    @Override
    public PedagogyCritique critiqueDsl(GameDsl game, String teacherTopic, String curriculumContext) {
        PedagogyCritique first = deterministic.critiqueDsl(game, teacherTopic, curriculumContext);
        if (llmCritic == null) return first;
        PedagogyCritique second = llmCritic.critiqueDsl(game, teacherTopic, curriculumContext);
        return merge(first, second);
    }

    @Override
    public PedagogyCritique critiqueCpf(JsonNode cpfGame, Subject subject, GradeLevel gradeLevel, String teacherIdea) {
        PedagogyCritique first = deterministic.critiqueCpf(cpfGame, subject, gradeLevel, teacherIdea);
        if (llmCritic == null) return first;
        PedagogyCritique second = llmCritic.critiqueCpf(cpfGame, subject, gradeLevel, teacherIdea);
        return merge(first, second);
    }

    private static PedagogyCritique merge(PedagogyCritique first, PedagogyCritique second) {
        List<PedagogyCritique.CritiqueIssue> all = new ArrayList<>(first.issues());
        if (second != null && second.issues() != null) {
            all.addAll(second.issues());
        }
        String reviewer = second != null && second.reviewerModel() != null
                ? first.reviewerModel() + "+" + second.reviewerModel()
                : first.reviewerModel();
        return PedagogyCritique.fromIssues(all, reviewer);
    }
}
