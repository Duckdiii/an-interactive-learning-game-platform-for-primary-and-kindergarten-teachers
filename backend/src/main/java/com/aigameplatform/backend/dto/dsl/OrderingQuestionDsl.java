package com.aigameplatform.backend.dto.dsl;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record OrderingQuestionDsl(
        String id,
        int timeLimitSeconds,
        int points,
        String audioText,
        String audioUrl,
        String visualPrompt,
        String imageUrl,
        List<OrderStepDsl> steps,
        String explanation) implements QuestionDsl {

    public OrderingQuestionDsl(String id, int timeLimitSeconds, int points, String audioText, String audioUrl,
            String visualPrompt, String imageUrl, List<OrderStepDsl> steps) {
        this(id, timeLimitSeconds, points, audioText, audioUrl, visualPrompt, imageUrl, steps, null);
    }
}
