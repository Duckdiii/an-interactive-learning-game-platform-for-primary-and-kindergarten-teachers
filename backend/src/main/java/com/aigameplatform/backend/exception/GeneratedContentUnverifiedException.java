package com.aigameplatform.backend.exception;

/** The draft could not be deterministically verified; it must not be returned as curriculum-grounded. */
public class GeneratedContentUnverifiedException extends ApiException {
    public GeneratedContentUnverifiedException(String reasonCode) {
        super(ErrorCode.GENERATED_CONTENT_UNVERIFIED, guidance(reasonCode) + " (mã lý do: " + reasonCode + ")");
    }

    /** Nói cho giáo viên biết vì sao chưa có game và nên làm gì; mã lý do giữ ở cuối để tra nhật ký. */
    private static String guidance(String reasonCode) {
        if (reasonCode != null && reasonCode.endsWith("REVIEWER_UNAVAILABLE"))
            return "Hệ thống chưa kiểm tra được nội dung game lúc này (lỗi tạm thời). Thầy/cô thử lại sau ít phút.";
        return "Em chưa chắc nội dung game khớp bài học nên chưa tạo ra. Thầy/cô thử nêu rõ hơn lớp, môn và bài học,"
                + " hoặc chọn kiểu game khác (ví dụ Trắc nghiệm).";
    }
}
