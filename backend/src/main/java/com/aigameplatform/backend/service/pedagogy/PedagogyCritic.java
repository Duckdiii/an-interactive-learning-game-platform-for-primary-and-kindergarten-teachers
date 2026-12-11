package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import tools.jackson.databind.JsonNode;

/** Cổng phản biện sư phạm độc lập (Pedagogy Critic - SRS B.8.2) cho cả game DSL và game CPF. */
public interface PedagogyCritic {

    PedagogyCritique critiqueDsl(GameDsl game, String teacherTopic, String curriculumContext);

    PedagogyCritique critiqueCpf(JsonNode cpfGame, Subject subject, GradeLevel gradeLevel, String teacherIdea);
}
