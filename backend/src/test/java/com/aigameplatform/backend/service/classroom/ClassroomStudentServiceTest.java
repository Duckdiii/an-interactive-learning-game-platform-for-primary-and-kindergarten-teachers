package com.aigameplatform.backend.service.classroom;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.dto.classroom.ClassroomStudentDto;
import com.aigameplatform.backend.dto.classroom.ClassroomStudentsRequest;
import com.aigameplatform.backend.dto.classroom.ClassroomStudentsRequest.Item;
import com.aigameplatform.backend.entity.Classroom;
import com.aigameplatform.backend.entity.ClassroomStudent;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.exception.UnsafeContentException;
import com.aigameplatform.backend.repository.ClassroomStudentRepository;
import com.aigameplatform.backend.service.validation.safety.BlockedWordList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ClassroomStudentServiceTest {

    private final ClassroomService classrooms = mock(ClassroomService.class);
    private final ClassroomStudentRepository students = mock(ClassroomStudentRepository.class);
    private final ClassroomStudentService service =
            new ClassroomStudentService(classrooms, students, new BlockedWordList(List.of("xấu")));
    private final Classroom classroom = new Classroom();
    private ClassroomStudent an;
    private ClassroomStudent binh;
    private int nextId = 1;

    @BeforeEach
    void setUp() {
        classroom.setId("class-1");
        when(classrooms.owned("teacher-1", "class-1")).thenReturn(classroom);
        an = student("st-1", "An", 0);
        binh = student("st-2", "Bình", 1);
        when(students.findByClassroom_IdOrderBySortOrderAsc("class-1")).thenReturn(List.of(an, binh));
        when(students.saveAll(any())).thenAnswer(invocation -> {
            List<ClassroomStudent> saved = invocation.getArgument(0);
            saved.stream().filter(s -> s.getId() == null).forEach(s -> s.setId("new-" + nextId++));
            return saved;
        });
    }

    private ClassroomStudent student(String id, String name, int order) {
        ClassroomStudent student = new ClassroomStudent();
        student.setId(id);
        student.setClassroom(classroom);
        student.setDisplayName(name);
        student.setSortOrder(order);
        return student;
    }

    private static ClassroomStudentsRequest request(Item... items) {
        return new ClassroomStudentsRequest(List.of(items));
    }

    @Test
    void listReturnsTheClassStudentsInOrder() {
        assertThat(service.list("teacher-1", "class-1")).extracting(ClassroomStudentDto::displayName).containsExactly("An", "Bình");
    }

    @Test
    void replaceKeepsExistingIdsRenamesCreatesNewAndDeletesTheRest() {
        List<ClassroomStudentDto> result = service.replace("teacher-1", "class-1",
                request(new Item("st-2", " Bình nhỏ "), new Item(null, "Cúc")));

        assertThat(result).extracting(ClassroomStudentDto::studentId, ClassroomStudentDto::displayName)
                .containsExactly(org.assertj.core.groups.Tuple.tuple("st-2", "Bình nhỏ"), org.assertj.core.groups.Tuple.tuple("new-1", "Cúc"));
        verify(students).delete(an);
        assertThat(binh.getSortOrder()).isZero();
    }

    @Test
    void replaceRejectsADuplicateNameIgnoringCase() {
        assertThatThrownBy(() -> service.replace("teacher-1", "class-1", request(new Item(null, "An"), new Item(null, " an "))))
                .isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
        verify(students, never()).saveAll(any());
    }

    @Test
    void replaceRejectsAStudentIdOfAnotherClassOrUsedTwice() {
        assertThatThrownBy(() -> service.replace("teacher-1", "class-1", request(new Item("st-other", "Dũng"))))
                .isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
        assertThatThrownBy(() -> service.replace("teacher-1", "class-1", request(new Item("st-1", "An"), new Item("st-1", "Anh"))))
                .isInstanceOf(ApiException.class);
    }

    @Test
    void replaceRejectsABlankLongOrUnsafeName() {
        assertThatThrownBy(() -> service.replace("teacher-1", "class-1", request(new Item(null, "   "))))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> service.replace("teacher-1", "class-1", request(new Item(null, "a".repeat(31)))))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> service.replace("teacher-1", "class-1", request(new Item(null, "bé xấu"))))
                .isInstanceOf(UnsafeContentException.class);
    }

    @Test
    void anotherTeachersClassIsNotFoundBeforeAnythingElse() {
        when(classrooms.owned("teacher-2", "class-1")).thenThrow(new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy lớp học"));

        assertThatThrownBy(() -> service.replace("teacher-2", "class-1", request(new Item(null, "An"))))
                .isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).getErrorCode()).isEqualTo(ErrorCode.NOT_FOUND));
        verify(students, never()).delete(any(ClassroomStudent.class));
    }
}
