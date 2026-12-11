package com.aigameplatform.backend.service.generation;

/** Không gọi được dịch vụ AI (hết thời gian, hết quota, sai key, lỗi mạng). Do bản cài đặt của cổng ném ra. */
public class AiServiceUnavailableException extends RuntimeException {

    private final boolean fallbackExhausted;

    public AiServiceUnavailableException(String message) {
        this(message, null, false);
    }

    public AiServiceUnavailableException(String message, Throwable cause) {
        this(message, cause, false);
    }

    public AiServiceUnavailableException(String message, Throwable cause, boolean fallbackExhausted) {
        super(message, cause);
        this.fallbackExhausted = fallbackExhausted;
    }

    public static AiServiceUnavailableException fallbackExhausted(String message, Throwable cause) {
        return new AiServiceUnavailableException(message, cause, true);
    }

    /** True khi {@link FallbackChatModel} đã hoàn tất thử lại tuyến chính và tuyến dự phòng (không nên lặp lại tầng ngoài). */
    public boolean isFallbackExhausted() {
        return fallbackExhausted;
    }
}
