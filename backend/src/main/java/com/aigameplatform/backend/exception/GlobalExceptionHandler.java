package com.aigameplatform.backend.exception;

import com.aigameplatform.backend.dto.response.ApiError;
import com.aigameplatform.backend.dto.response.ApiResponse;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.lang.Nullable;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Chuyển mọi lỗi thành envelope {success:false, error:{code, message}} theo contract. */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ApiResponse<Void>> handleApiException(ApiException ex) {
        ErrorCode code = ex.getErrorCode();
        ApiResponse<Void> response = ex.getField() == null
                ? ApiResponse.fail(code.name(), ex.getMessage())
                : new ApiResponse<>(false, null, new ApiError(code.name(), ex.getMessage(), Map.of(ex.getField(), ex.getMessage())));
        return ResponseEntity.status(code.getStatus())
                .contentType(MediaType.APPLICATION_JSON)
                .body(response);
    }

    @ExceptionHandler(RateLimitedException.class)
    public ResponseEntity<ApiResponse<Void>> handleRateLimited(RateLimitedException ex) {
        ErrorCode code = ex.getErrorCode();
        return ResponseEntity.status(code.getStatus())
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.RETRY_AFTER, String.valueOf(ex.getRetryAfterSeconds()))
                .body(ApiResponse.fail(code.name(), ex.getMessage()));
    }

    /** Khóa dòng quá thời gian chờ (hai lần nộp sát nhau của cùng một em): báo xung đột để thử lại, không phải lỗi hệ thống. */
    @ExceptionHandler(org.springframework.dao.PessimisticLockingFailureException.class)
    public ResponseEntity<ApiResponse<Void>> handleLockTimeout(org.springframework.dao.PessimisticLockingFailureException ex) {
        log.warn("Khóa dòng quá thời gian chờ", ex);
        return ResponseEntity.status(ErrorCode.CONFLICT.getStatus())
                .contentType(MediaType.APPLICATION_JSON)
                .body(ApiResponse.fail(ErrorCode.CONFLICT.name(), "Thao tác đang được xử lý, vui lòng thử lại"));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleUnexpected(Exception ex) {
        log.error("Lỗi không xác định", ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .contentType(MediaType.APPLICATION_JSON)
                .body(ApiResponse.fail(ErrorCode.INTERNAL_ERROR.name(), "Lỗi hệ thống, vui lòng thử lại sau"));
    }

    @Override
    protected ResponseEntity<Object> handleMaxUploadSizeExceededException(
            MaxUploadSizeExceededException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ErrorCode code = ErrorCode.FILE_TOO_LARGE_OR_INVALID_FORMAT;
        return ResponseEntity.status(code.getStatus()).headers(headers)
                .contentType(MediaType.APPLICATION_JSON)
                .body(ApiResponse.fail(code.name(), "Tệp vượt quá dung lượng tải lên cho phép."));
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        FieldError fieldError = ex.getBindingResult().getFieldError();
        String message = fieldError != null && fieldError.getDefaultMessage() != null
                ? fieldError.getDefaultMessage()
                : "Dữ liệu không hợp lệ";
        Map<String, String> details = new LinkedHashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            if (error.getDefaultMessage() != null) details.putIfAbsent(error.getField(), error.getDefaultMessage());
        }
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .contentType(MediaType.APPLICATION_JSON)
                .body(new ApiResponse<>(false, null, new ApiError(ErrorCode.VALIDATION_ERROR.name(), message, details)));
    }

    // Các lỗi MVC chuẩn (sai JSON, sai method, không tìm thấy đường dẫn...) cũng đi qua envelope.
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception ex, @Nullable Object body, HttpHeaders headers, HttpStatusCode statusCode, WebRequest request) {
        ErrorCode code = codeFor(statusCode);
        return ResponseEntity.status(statusCode).headers(headers)
                .contentType(MediaType.APPLICATION_JSON)
                .body(ApiResponse.fail(code.name(), messageFor(code)));
    }

    private static ErrorCode codeFor(HttpStatusCode status) {
        if (status.value() == 404) {
            return ErrorCode.NOT_FOUND;
        }
        return status.is5xxServerError() ? ErrorCode.INTERNAL_ERROR : ErrorCode.VALIDATION_ERROR;
    }

    // 5xx (ví dụ timeout của xử lý bất đồng bộ trong Spring MVC) không phải lỗi của client, nên không được
    // ghi là "yêu cầu không hợp lệ".
    private static String messageFor(ErrorCode code) {
        return switch (code) {
            case NOT_FOUND -> "Không tìm thấy tài nguyên";
            case INTERNAL_ERROR -> "Lỗi hệ thống, vui lòng thử lại sau";
            default -> "Yêu cầu không hợp lệ";
        };
    }
}
