package com.aigameplatform.backend.dto.profile;

import com.aigameplatform.backend.dto.media.SpeechVoice;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record TeacherProfileInput(
        @Size(max = 255, message = "Tên trường tối đa 255 ký tự") String school,
        @Size(max = 100, message = "Tên bộ sách tối đa 100 ký tự") String textbook,
        SpeechVoice voice, Subject subject, GradeLevel gradeLevel,
        @Pattern(regexp = "MALE|FEMALE|OTHER|PREFER_NOT_TO_SAY|UNSPECIFIED", message = "Lựa chọn giới tính không hợp lệ")
        String gender,
        @Pattern(regexp = "(?sU).*\\S.*", message = "Họ tên không được để trống")
        @Size(max = 255, message = "Họ tên tối đa 255 ký tự") String fullName,
        @Size(max = MAX_AVATAR_LENGTH, message = "Ảnh đại diện vượt quá giới hạn") String avatar) {

    public static final String CLEAR_GENDER = "UNSPECIFIED";
    public static final int MAX_AVATAR_LENGTH = 65_536;

    public TeacherProfileInput(String school, String textbook, SpeechVoice voice, Subject subject, GradeLevel gradeLevel) {
        this(school, textbook, voice, subject, gradeLevel, null);
    }

    public TeacherProfileInput(String school, String textbook, SpeechVoice voice, Subject subject, GradeLevel gradeLevel,
            String gender) {
        this(school, textbook, voice, subject, gradeLevel, gender, null, null);
    }
}
