package com.aigameplatform.backend.service.profile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.entity.Teacher;
import com.aigameplatform.backend.entity.enums.TeacherGender;
import com.aigameplatform.backend.repository.TeacherRepository;
import com.aigameplatform.backend.service.validation.safety.BlockedWordList;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class TeacherHonorificTest {

    private final TeacherRepository teachers = mock(TeacherRepository.class);
    private final TeacherProfileService service = new TeacherProfileService(teachers, mock(BlockedWordList.class));

    @Test
    void followsTheGenderInTheProfile() {
        Teacher teacher = mock(Teacher.class);
        when(teachers.findById("t")).thenReturn(Optional.of(teacher));
        when(teacher.getGender()).thenReturn(TeacherGender.MALE, TeacherGender.FEMALE, null);

        assertThat(service.honorific("t")).isEqualTo("thầy");
        assertThat(service.honorific("t")).isEqualTo("cô");
        assertThat(service.honorific("t")).isEqualTo("thầy/cô");
        assertThat(service.honorific("unknown")).isEqualTo("thầy/cô");
    }
}
