package com.aigameplatform.backend.service.classroom;

import com.aigameplatform.backend.dto.session.StudentChoice;
import com.aigameplatform.backend.entity.ClassroomStudent;
import com.aigameplatform.backend.entity.enums.SessionStatus;
import com.aigameplatform.backend.entity.session.GameSession;
import com.aigameplatform.backend.entity.session.Participant;
import com.aigameplatform.backend.entity.session.TeacherSession;
import com.aigameplatform.backend.repository.ClassroomStudentRepository;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Danh sách học sinh mà một phiên cho chọn khi vào phòng: lấy từ lớp gắn với phiên, rỗng nếu phiên không có lớp hoặc lớp chưa nhập danh sách. */
@Component
public class SessionRoster {

    private final ClassroomStudentRepository students;

    public SessionRoster(ClassroomStudentRepository students) {
        this.students = students;
    }

    public List<ClassroomStudent> studentsOf(GameSession session) {
        if (!(session instanceof TeacherSession teacherSession) || teacherSession.getClassroom() == null) return List.of();

        return students.findByClassroom_IdOrderBySortOrderAsc(teacherSession.getClassroom().getId());
    }

    public static Set<String> takenIds(GameSession session) {
        return session.getParticipants().stream()
                .map(Participant::getClassroomStudent)
                .filter(student -> student != null)
                .map(ClassroomStudent::getId)
                .collect(Collectors.toSet());
    }

    /** Phiên đã đóng thì không lộ danh sách lớp qua mã vào công khai. */
    public List<StudentChoice> choicesOf(GameSession session) {
        if (session.getStatus() == SessionStatus.CLOSED) return List.of();

        Set<String> taken = takenIds(session);

        return studentsOf(session).stream()
                .map(student -> new StudentChoice(student.getId(), student.getDisplayName(), taken.contains(student.getId())))
                .toList();
    }
}
