package com.aigameplatform.backend.dto.dsl;

import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import com.fasterxml.jackson.annotation.JsonInclude;

/** {@code timerEnabled} null nghĩa là bật đếm ngược (game cũ); {@code false} = cả game không đếm ngược. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record GameMetadata(
        String title,
        Subject subject,
        GradeLevel gradeLevel,
        String topic,
        PresentationDsl presentation,
        Boolean timerEnabled) {

    public GameMetadata(String title, Subject subject, GradeLevel gradeLevel, String topic,
            PresentationDsl presentation) {
        this(title, subject, gradeLevel, topic, presentation, null);
    }

    /** Game chưa có cách trình bày riêng: frontend tự chọn. */
    public GameMetadata(String title, Subject subject, GradeLevel gradeLevel, String topic) {
        this(title, subject, gradeLevel, topic, null, null);
    }

    public boolean timerOn() {
        return timerEnabled == null || timerEnabled;
    }
}
