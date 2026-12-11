package com.aigameplatform.backend.dto.dsl;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record MemoryCardQuestionDsl(
        String id,
        int timeLimitSeconds,
        int points,
        String audioText,
        String audioUrl,
        String visualPrompt,
        String imageUrl,
        List<MemoryPairDsl> pairs,
        String explanation) implements QuestionDsl {

    public MemoryCardQuestionDsl(String id, int timeLimitSeconds, int points, String audioText, String audioUrl,
            String visualPrompt, String imageUrl, List<MemoryPairDsl> pairs) {
        this(id, timeLimitSeconds, points, audioText, audioUrl, visualPrompt, imageUrl, pairs, null);
    }
}
