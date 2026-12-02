package com.aigameplatform.backend.dto.classroom;

import com.aigameplatform.backend.entity.ClassroomStudent;

public record ClassroomStudentDto(String studentId, String displayName) {

    public static ClassroomStudentDto of(ClassroomStudent student) {
        return new ClassroomStudentDto(student.getId(), student.getDisplayName());
    }
}
