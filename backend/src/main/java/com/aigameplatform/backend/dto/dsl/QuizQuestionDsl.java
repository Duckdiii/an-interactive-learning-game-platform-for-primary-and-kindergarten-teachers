package com.aigameplatform.backend.dto.dsl;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record QuizQuestionDsl(
        String id,
        int timeLimitSeconds,
        int points,
        String audioText,
        String audioUrl,
        String visualPrompt,
        String imageUrl,
        String questionText,
        List<TextChoiceDsl> options,
        String correctOptionId,
        String explanation) implements QuestionDsl {

    public QuizQuestionDsl(String id, int timeLimitSeconds, int points, String audioText, String audioUrl,
            String visualPrompt, String imageUrl, String questionText, List<TextChoiceDsl> options,
            String correctOptionId) {
        this(id, timeLimitSeconds, points, audioText, audioUrl, visualPrompt, imageUrl, questionText, options,
                correctOptionId, null);
    }
}
