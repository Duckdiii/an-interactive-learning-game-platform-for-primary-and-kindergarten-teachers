package com.aigameplatform.backend.service.classroom;

import com.aigameplatform.backend.dto.session.StudentChoice;
import com.aigameplatform.backend.entity.ClassroomStudent;
import com.aigameplatform.backend.entity.enums.SessionStatus;
import com.aigameplatform.backend.entity.session.GameSession;
import com.aigameplatform.backend.entity.session.Participant;
import com.aigameplatform.backend.entity.session.TeacherSession;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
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

    /**
     * Học sinh mà người vào phòng đã chọn; null khi phòng không dùng danh sách lớp (khi đó vào bằng biệt danh).
     * Phòng có danh sách thì bắt buộc chọn tên thuộc lớp, và tên đã có người vào bị khóa.
     */
    public ClassroomStudent pick(GameSession session, String studentId) {
        List<ClassroomStudent> classStudents = studentsOf(session);
        boolean chose = studentId != null && !studentId.isBlank();

        if (classStudents.isEmpty()) {
            if (chose) throw new ApiException(ErrorCode.VALIDATION_ERROR, "Phòng này không dùng danh sách lớp, hãy nhập biệt danh");
            return null;
        }
        if (!chose) throw new ApiException(ErrorCode.VALIDATION_ERROR, "Hãy chọn tên của em trong danh sách lớp");

        ClassroomStudent student = classStudents.stream().filter(s -> s.getId().equals(studentId)).findFirst()
                .orElseThrow(() -> new ApiException(ErrorCode.VALIDATION_ERROR, "Tên đã chọn không thuộc lớp của phòng này"));
        if (takenIds(session).contains(student.getId())) throw new ApiException(ErrorCode.CONFLICT, takenMessage(student));

        return student;
    }

    public static String takenMessage(ClassroomStudent student) {
        return "Tên '" + student.getDisplayName() + "' đã có bạn vào phòng. Hãy chọn tên khác nhé!";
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
