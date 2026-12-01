package com.aigameplatform.backend.service.classroom;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.dto.session.StudentChoice;
import com.aigameplatform.backend.entity.Classroom;
import com.aigameplatform.backend.entity.ClassroomStudent;
import com.aigameplatform.backend.entity.session.Participant;
import com.aigameplatform.backend.entity.session.SoloSession;
import com.aigameplatform.backend.repository.ClassroomStudentRepository;
import java.util.List;
import org.junit.jupiter.api.Test;

class SessionRosterTest {

    private final ClassroomStudentRepository students = mock(ClassroomStudentRepository.class);
    private final SessionRoster roster = new SessionRoster(students);

    private static ClassroomStudent student(String id, String name) {
        ClassroomStudent student = new ClassroomStudent();
        student.setId(id);
        student.setDisplayName(name);
        return student;
    }

    @Test
    void sessionWithoutAClassHasNoRoster() {
        SoloSession session = new SoloSession();

        assertThat(roster.studentsOf(session)).isEmpty();
        assertThat(roster.choicesOf(session)).isEmpty();
    }

    @Test
    void choicesMarkTheNamesAlreadyTaken() {
        Classroom classroom = new Classroom();
        classroom.setId("class-1");
        SoloSession session = new SoloSession();
        session.setClassroom(classroom);
        ClassroomStudent an = student("st-1", "An");
        when(students.findByClassroom_IdOrderBySortOrderAsc("class-1")).thenReturn(List.of(an, student("st-2", "Bình")));
        Participant joined = new Participant();
        joined.setClassroomStudent(an);
        Participant free = new Participant();
        session.getParticipants().addAll(List.of(joined, free));

        assertThat(roster.choicesOf(session)).containsExactly(
                new StudentChoice("st-1", "An", true), new StudentChoice("st-2", "Bình", false));
    }
}
