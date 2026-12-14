package com.aigameplatform.backend.dto.request;

import com.aigameplatform.backend.dto.request.validation.StrongPassword;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "Họ tên không được để trống")
        @Size(max = 255, message = "Họ tên tối đa 255 ký tự")
        String fullName,

        @NotBlank(message = "Email không được để trống")
        @Email(regexp = "[^@]+@gmail\\.com", flags = Pattern.Flag.CASE_INSENSITIVE,
                message = "Chỉ chấp nhận địa chỉ email @gmail.com")
        @Size(max = 255, message = "Email tối đa 255 ký tự")
        String email,

        @StrongPassword
        String password,

        @Size(max = 255, message = "Tên trường tối đa 255 ký tự")
        String school,

        @NotNull(message = "Vui lòng đọc và đồng ý với chính sách bảo vệ dữ liệu cá nhân trước khi đăng ký")
        @AssertTrue(message = "Vui lòng đọc và đồng ý với chính sách bảo vệ dữ liệu cá nhân trước khi đăng ký")
        Boolean acceptedPolicy) {

    public RegisterRequest(String fullName, String email, String password, Boolean acceptedPolicy) {
        this(fullName, email, password, null, acceptedPolicy);
    }
}
