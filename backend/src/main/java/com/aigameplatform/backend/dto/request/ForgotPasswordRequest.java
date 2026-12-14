package com.aigameplatform.backend.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ForgotPasswordRequest(
        @NotBlank(message = "Email không được để trống")
        @Email(regexp = "[^@]+@gmail\\.com", flags = Pattern.Flag.CASE_INSENSITIVE,
                message = "Chỉ chấp nhận địa chỉ email @gmail.com")
        @Size(max = 255, message = "Email tối đa 255 ký tự")
        String email) {
}
