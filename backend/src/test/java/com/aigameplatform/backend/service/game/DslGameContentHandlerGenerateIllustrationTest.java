package com.aigameplatform.backend.service.game;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.dto.request.GenerateGameRequest;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.entity.enums.VisualClozeMode;
import com.aigameplatform.backend.entity.question.QuestionGame;
import com.aigameplatform.backend.service.curriculum.review.CurriculumEvidence;
import com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview;
import com.aigameplatform.backend.service.generation.GameGenerationService;
import com.aigameplatform.backend.service.generation.GenerationResult;
import com.aigameplatform.backend.service.media.QuestionIllustrationEnricher;
import com.aigameplatform.backend.service.strategy.GameContentStrategy;
import com.aigameplatform.backend.service.strategy.GameContentStrategyRegistry;
import com.aigameplatform.backend.service.validation.GameValidationService;
import java.io.InputStream;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/** Lần sinh game đầu tiên cũng gắn ảnh thật Pexels như khi sinh lại (bộ gắn ảnh được mock, không gọi Pexels thật). */
class DslGameContentHandlerGenerateIllustrationTest {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void firstGenerationAttachesPexelsPhotosToTheGeneratedQuestions() throws Exception {
        GameDsl dsl;
        try (InputStream in = getClass().getResourceAsStream("/dsl-examples/quiz.json")) {
            dsl = MAPPER.readValue(in, GameDsl.class);
        }
        var generation = mock(GameGenerationService.class);
        when(generation.generateResult(any(), any())).thenReturn(
                new GenerationResult(dsl, CurriculumEvidence.empty(), CurriculumEvidenceReview.unavailable()));
        var strategies = mock(GameContentStrategyRegistry.class);
        GameContentStrategy strategy = mock(GameContentStrategy.class);
        List<QuestionGame> questions = List.of(mock(QuestionGame.class));
        when(strategies.get(GameType.QUIZ)).thenReturn(strategy);
        when(strategy.parseToQuestions(dsl)).thenReturn(questions);
        var illustrations = mock(QuestionIllustrationEnricher.class);
        var handler = new DslGameContentHandler(generation, mock(GameValidationService.class), strategies, MAPPER,
                null, illustrations);

        var content = handler.generate(GameType.QUIZ, "Con vật", new GenerateGameRequest(Subject.ENGLISH,
                GradeLevel.KINDERGARTEN, "Con vật", false, GameType.QUIZ, VisualClozeMode.TEXT, null, null, null));

        verify(illustrations).enrich(questions, java.time.Duration.ofSeconds(10));
        assertThat(content.questions()).isSameAs(questions);
    }
}
