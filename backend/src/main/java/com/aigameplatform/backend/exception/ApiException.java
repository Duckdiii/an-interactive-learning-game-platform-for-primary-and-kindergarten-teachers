package com.aigameplatform.backend.exception;

public class ApiException extends RuntimeException {

    private final ErrorCode errorCode;
    private final String field;

    public ApiException(ErrorCode errorCode, String message) {
        this(errorCode, message, null);
    }

    public ApiException(ErrorCode errorCode, String message, Throwable cause) {
        this(errorCode, message, cause, null);
    }

    private ApiException(ErrorCode errorCode, String message, Throwable cause, String field) {
        super(message, cause);
        this.errorCode = errorCode;
        this.field = field;
    }

    public static ApiException forField(ErrorCode errorCode, String field, String message) {
        return new ApiException(errorCode, message, null, field);
    }

    public ErrorCode getErrorCode() {
        return errorCode;
    }

    public String getField() {
        return field;
    }
}
