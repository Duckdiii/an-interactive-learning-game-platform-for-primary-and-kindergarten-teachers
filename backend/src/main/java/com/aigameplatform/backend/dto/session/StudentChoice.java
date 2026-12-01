package com.aigameplatform.backend.dto.session;

/** Một tên trong danh sách lớp hiện cho học sinh chọn khi vào phòng; `taken` khi đã có người vào bằng tên này. */
public record StudentChoice(String studentId, String displayName, boolean taken) {
}
