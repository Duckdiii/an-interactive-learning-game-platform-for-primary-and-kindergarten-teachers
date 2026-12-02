package com.aigameplatform.backend.service.classroom;

import com.aigameplatform.backend.dto.classroom.ClassroomStudentDto;
import com.aigameplatform.backend.dto.classroom.ClassroomStudentsRequest;
import com.aigameplatform.backend.entity.Classroom;
import com.aigameplatform.backend.entity.ClassroomStudent;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.exception.UnsafeContentException;
import com.aigameplatform.backend.repository.ClassroomStudentRepository;
import com.aigameplatform.backend.service.validation.safety.BlockedWordList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Danh sách học sinh của lớp (tên gọi ở lớp, không họ tên đầy đủ). Lớp của giáo viên khác trả 404 như lớp không tồn tại. */
@Service
public class ClassroomStudentService {

    private final ClassroomService classrooms;
    private final ClassroomStudentRepository students;
    private final BlockedWordList blockedWords;

    public ClassroomStudentService(ClassroomService classrooms, ClassroomStudentRepository students, BlockedWordList blockedWords) {
        this.classrooms = classrooms;
        this.students = students;
        this.blockedWords = blockedWords;
    }

    @Transactional(readOnly = true)
    public List<ClassroomStudentDto> list(String teacherId, String classroomId) {
        Classroom classroom = classrooms.owned(teacherId, classroomId);

        return students.findByClassroom_IdOrderBySortOrderAsc(classroom.getId()).stream().map(ClassroomStudentDto::of).toList();
    }

    /** Thay cả danh sách: giữ định danh của mục có studentId, tạo mới mục chưa có, xóa mục không còn. */
    @Transactional
    public List<ClassroomStudentDto> replace(String teacherId, String classroomId, ClassroomStudentsRequest request) {
        Classroom classroom = classrooms.owned(teacherId, classroomId);
        Map<String, ClassroomStudent> existing = new LinkedHashMap<>();
        for (ClassroomStudent student : students.findByClassroom_IdOrderBySortOrderAsc(classroom.getId())) {
            existing.put(student.getId(), student);
        }

        Set<String> names = new HashSet<>();
        Set<String> kept = new HashSet<>();
        List<ClassroomStudent> result = new java.util.ArrayList<>();
        int order = 0;
        for (ClassroomStudentsRequest.Item item : request.students()) {
            String name = item.displayName().trim();
            if (name.isEmpty() || name.length() > 30) {
                throw new ApiException(ErrorCode.VALIDATION_ERROR, "Tên học sinh phải có từ 1 đến 30 ký tự");
            }
            if (blockedWords.findIn(name).isPresent()) {
                throw new UnsafeContentException("Tên học sinh chưa đạt chuẩn an toàn dành cho học sinh. Vui lòng điều chỉnh lại.");
            }
            if (!names.add(name.toLowerCase(Locale.ROOT))) {
                throw new ApiException(ErrorCode.VALIDATION_ERROR, "Tên '" + name + "' bị trùng trong lớp");
            }
            ClassroomStudent student;
            if (item.studentId() == null || item.studentId().isBlank()) {
                student = new ClassroomStudent();
                student.setClassroom(classroom);
            } else {
                student = existing.get(item.studentId());
                if (student == null || !kept.add(student.getId())) {
                    throw new ApiException(ErrorCode.VALIDATION_ERROR, "Học sinh không thuộc lớp này");
                }
            }
            student.setDisplayName(name);
            student.setSortOrder(order++);
            result.add(student);
        }

        existing.values().stream().filter(student -> !kept.contains(student.getId())).forEach(students::delete);
        students.flush();

        return students.saveAll(result).stream().map(ClassroomStudentDto::of).toList();
    }
}
