package com.aigameplatform.backend.dto.response;

import com.aigameplatform.backend.dto.understanding.GameUnderstanding;
import java.util.List;

/**
 * {@code GameUnderstandingResponse} của openapi.yaml; {@code question} null khi đã đủ thông tin; {@code timing} là thời gian
 * chơi ước tính mỗi câu của loại game và khối lớp của thẻ.
 */
public record GameUnderstandingResponse(String reply, Question question, GameUnderstanding understanding, boolean ready,
        Timing timing) {

    /** Dạng chưa có {@code timing} (chuẩn hóa tĩnh, test); service luôn điền trước khi trả ra ngoài. */
    public GameUnderstandingResponse(String reply, Question question, GameUnderstanding understanding, boolean ready) {
        this(reply, question, understanding, ready, null);
    }

    public record Question(String text, List<String> quickReplies) {
    }

    /** {@code UnderstandingTiming} của openapi.yaml. */
    public record Timing(int secondsPerQuestion) {
    }
}
