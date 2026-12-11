package com.aigameplatform.backend.dto.dsl;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record SpotTheTargetQuestionDsl(
        String id,
        int timeLimitSeconds,
        int points,
        String audioText,
        String audioUrl,
        String visualPrompt,
        String imageUrl,
        String targetDescription,
        HitRegionDsl hitRegion,
        String explanation) implements QuestionDsl {

    public SpotTheTargetQuestionDsl(String id, int timeLimitSeconds, int points, String audioText, String audioUrl,
            String visualPrompt, String imageUrl, String targetDescription, HitRegionDsl hitRegion) {
        this(id, timeLimitSeconds, points, audioText, audioUrl, visualPrompt, imageUrl, targetDescription, hitRegion,
                null);
    }
}
