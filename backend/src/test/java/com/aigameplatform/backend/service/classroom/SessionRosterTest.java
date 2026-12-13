package com.aigameplatform.backend.service.classroom;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.dto.session.StudentChoice;
import com.aigameplatform.backend.entity.Classroom;
import com.aigameplatform.backend.entity.ClassroomStudent;
import com.aigameplatform.backend.entity.session.Participant;
import com.aigameplatform.backend.entity.enums.SessionStatus;
import com.aigameplatform.backend.entity.session.SoloSession;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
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

    private SoloSession classSession(ClassroomStudent... classStudents) {
        Classroom classroom = new Classroom();
        classroom.setId("class-1");
        SoloSession session = new SoloSession();
        session.setClassroom(classroom);
        when(students.findByClassroom_IdOrderBySortOrderAsc("class-1")).thenReturn(List.of(classStudents));

        return session;
    }

    private void assertRejected(SoloSession session, String studentId, ErrorCode code) {
        assertThatThrownBy(() -> roster.pick(session, studentId))
                .isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).getErrorCode()).isEqualTo(code));
    }

    @Test
    void closedSessionDoesNotExposeTheRoster() {
        SoloSession session = classSession(student("st-1", "An"));
        session.setStatus(SessionStatus.CLOSED);

        assertThat(roster.choicesOf(session)).isEmpty();
    }

    @Test
    void pickReturnsTheChosenStudent() {
        ClassroomStudent an = student("st-1", "An");

        assertThat(roster.pick(classSession(an, student("st-2", "Bình")), "st-1")).isSameAs(an);
    }

    @Test
    void pickIsNullWhenTheRoomHasNoRosterAndNoStudentWasChosen() {
        assertThat(roster.pick(new SoloSession(), null)).isNull();
    }

    @Test
    void pickRejectsAStudentIdWhenTheRoomHasNoRoster() {
        assertRejected(new SoloSession(), "st-1", ErrorCode.VALIDATION_ERROR);
    }

    @Test
    void pickRequiresAChoiceWhenTheRoomHasARoster() {
        assertRejected(classSession(student("st-1", "An")), null, ErrorCode.VALIDATION_ERROR);
    }

    @Test
    void pickRejectsAStudentOfAnotherClass() {
        assertRejected(classSession(student("st-1", "An")), "st-other", ErrorCode.VALIDATION_ERROR);
    }

    @Test
    void pickRejectsANameAlreadyTaken() {
        ClassroomStudent an = student("st-1", "An");
        SoloSession session = classSession(an);
        Participant joined = new Participant();
        joined.setClassroomStudent(an);
        session.getParticipants().add(joined);

        assertRejected(session, "st-1", ErrorCode.CONFLICT);
    }
    @Test
    void roomInvitationIsSeparatedFromTheSaltAndInvalidWhenClosed() {
        SoloSession room = classSession(student("st-1", "An"));
        room.setStatus(SessionStatus.WAITING);
        room.setStudentOptionSalt("test-room-answer-salt");
        SoloSession other = new SoloSession();
        other.setStatus(SessionStatus.WAITING);
        other.setStudentOptionSalt("another-test-room-answer-salt");

        String accessKey = roster.accessKey(room);
        assertThat(accessKey).matches("[0-9a-f]{64}").isNotEqualTo(room.getStudentOptionSalt());
        assertThat(roster.requiresAccess(room)).isTrue();
        assertThat(roster.permitsAccess(room, accessKey)).isTrue();
        assertThat(roster.permitsAccess(other, accessKey)).isFalse();
        assertThat(roster.permitsAccess(room, null)).isFalse();

        room.setStatus(SessionStatus.CLOSED);
        assertThat(roster.requiresAccess(room)).isFalse();
        assertThat(roster.permitsAccess(room, accessKey)).isFalse();
    }
}
