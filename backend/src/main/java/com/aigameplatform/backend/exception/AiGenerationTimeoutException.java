package com.aigameplatform.backend.exception;

/** AI không sinh được game hợp lệ: dịch vụ AI hoặc kiểm duyệt không dùng được, hoặc hết số lần thử lại. */
public class AiGenerationTimeoutException extends ApiException {

    private final boolean fallbackExhausted;

    public AiGenerationTimeoutException(String message) {
        this(message, null, false);
    }

    public AiGenerationTimeoutException(String message, Throwable cause) {
        this(message, cause, false);
    }

    public AiGenerationTimeoutException(String message, Throwable cause, boolean fallbackExhausted) {
        super(ErrorCode.AI_GENERATION_TIMEOUT, message, cause);
        this.fallbackExhausted = fallbackExhausted;
    }

    public boolean isFallbackExhausted() {
        return fallbackExhausted;
    }
}
