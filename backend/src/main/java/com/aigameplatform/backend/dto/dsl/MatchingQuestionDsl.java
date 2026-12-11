package com.aigameplatform.backend.dto.dsl;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record MatchingQuestionDsl(
        String id,
        int timeLimitSeconds,
        int points,
        String audioText,
        String audioUrl,
        String visualPrompt,
        String imageUrl,
        List<MatchingPairDsl> pairs,
        String explanation) implements QuestionDsl {

    public MatchingQuestionDsl(String id, int timeLimitSeconds, int points, String audioText, String audioUrl,
            String visualPrompt, String imageUrl, List<MatchingPairDsl> pairs) {
        this(id, timeLimitSeconds, points, audioText, audioUrl, visualPrompt, imageUrl, pairs, null);
    }
}
