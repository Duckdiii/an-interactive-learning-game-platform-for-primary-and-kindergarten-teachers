package com.aigameplatform.backend.dto.dsl;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record DragDropQuestionDsl(
        String id,
        int timeLimitSeconds,
        int points,
        String audioText,
        String audioUrl,
        String visualPrompt,
        String imageUrl,
        List<DropZoneDsl> dropZones,
        List<DraggableItemDsl> items,
        String explanation) implements QuestionDsl {

    public DragDropQuestionDsl(String id, int timeLimitSeconds, int points, String audioText, String audioUrl,
            String visualPrompt, String imageUrl, List<DropZoneDsl> dropZones, List<DraggableItemDsl> items) {
        this(id, timeLimitSeconds, points, audioText, audioUrl, visualPrompt, imageUrl, dropZones, items, null);
    }
}
