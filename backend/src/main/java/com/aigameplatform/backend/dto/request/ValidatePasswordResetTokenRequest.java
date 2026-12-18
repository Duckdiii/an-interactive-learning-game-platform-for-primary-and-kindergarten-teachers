package com.aigameplatform.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ValidatePasswordResetTokenRequest(
        @NotBlank(message = "Liên kết đặt lại mật khẩu không hợp lệ")
        @Size(max = 128, message = "Liên kết đặt lại mật khẩu không hợp lệ")
        String token) {
}
