package com.aigameplatform.backend.dto.classroom;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Danh sách học sinh mới của lớp theo thứ tự hiển thị; mục có studentId giữ học sinh cũ, không có thì tạo mới. */
public record ClassroomStudentsRequest(
        @NotNull(message = "Vui lòng gửi danh sách học sinh")
        @Size(max = 200, message = "Một lớp tối đa 200 học sinh")
        List<@Valid Item> students) {

    public record Item(
            String studentId,
            @NotNull(message = "Vui lòng nhập tên học sinh")
            @Size(max = 30, message = "Tên học sinh tối đa 30 ký tự") String displayName) {
    }
}
