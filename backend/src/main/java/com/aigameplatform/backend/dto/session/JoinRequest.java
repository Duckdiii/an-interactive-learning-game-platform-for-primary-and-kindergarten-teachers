package com.aigameplatform.backend.dto.session;

import jakarta.validation.constraints.Size;

/** `nickname` hoặc `studentId` (phiên có danh sách lớp) phải có; service kiểm từng trường hợp. */
public record JoinRequest(
        @Size(max = 20, message = "Biệt danh phải có độ dài từ 1 đến 20 ký tự")
        String nickname,
        String teamId,
        String studentId
) {
    public JoinRequest(String nickname, String teamId) {
        this(nickname, teamId, null);
    }
}
