package com.aigameplatform.backend.dto.response;

import com.aigameplatform.backend.dto.understanding.GameUnderstanding;
import java.util.List;

/**
 * {@code GameUnderstandingResponse} của openapi.yaml; {@code question} null khi đã đủ thông tin; {@code limits} là gợi ý số
 * câu và thời lượng cho loại game và khối lớp của thẻ.
 */
public record GameUnderstandingResponse(String reply, Question question, GameUnderstanding understanding, boolean ready,
        Limits limits) {

    /** Dạng chưa có {@code limits} (chuẩn hóa tĩnh, test); service luôn điền trước khi trả ra ngoài. */
    public GameUnderstandingResponse(String reply, Question question, GameUnderstanding understanding, boolean ready) {
        this(reply, question, understanding, ready, null);
    }

    public record Question(String text, List<String> quickReplies) {
    }

    /** {@code UnderstandingLimits} của openapi.yaml. */
    public record Limits(int suggestedQuestions, int secondsPerQuestion, int budgetMinutes) {
    }
}
