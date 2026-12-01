package com.aigameplatform.backend.repository;

import com.aigameplatform.backend.entity.ClassroomStudent;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClassroomStudentRepository extends JpaRepository<ClassroomStudent, String> {

    List<ClassroomStudent> findByClassroom_IdOrderBySortOrderAsc(String classroomId);
}
