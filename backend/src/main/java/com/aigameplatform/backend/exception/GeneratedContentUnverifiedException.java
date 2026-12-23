package com.aigameplatform.backend.exception;

/** The draft could not be deterministically verified; it must not be returned as curriculum-grounded. */
public class GeneratedContentUnverifiedException extends ApiException {
    private final String reasonCode;

    public GeneratedContentUnverifiedException(String reasonCode) {
        super(ErrorCode.GENERATED_CONTENT_UNVERIFIED, guidance(reasonCode));
        this.reasonCode = reasonCode;
    }

    public String reasonCode() {
        return reasonCode;
    }

    /** Nói cho giáo viên biết vì sao chưa có game và nên làm gì, ngắn gọn, không kèm mã nội bộ. */
    private static String guidance(String reasonCode) {
        if (reasonCode != null && reasonCode.endsWith("REVIEWER_UNAVAILABLE"))
            return "Hệ thống chưa kiểm tra được nội dung game lúc này (lỗi tạm thời). Thầy/cô thử lại sau ít phút.";
        return "Em chưa chắc đáp án trong game đã đúng nên chưa tạo. Thầy/cô thử lại hoặc chọn kiểu game khác.";
    }
}
