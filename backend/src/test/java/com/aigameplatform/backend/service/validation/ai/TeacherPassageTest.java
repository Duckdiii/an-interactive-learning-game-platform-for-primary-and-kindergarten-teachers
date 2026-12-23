package com.aigameplatform.backend.service.validation.ai;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.dto.dsl.ai.VisualClozeAiOutput;
import com.aigameplatform.backend.dto.dsl.ai.VisualClozeAiQuestion;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class TeacherPassageTest {

    private static final String PASSAGE = "Sáng nay, em đến trường sớm. Sân trường rộng và sạch. Các bạn đang đọc sách.";

    private static int errors(String idea, String template, String answer) {
        var question = JsonMapper.builder().build().convertValue(
                Map.of("sentenceTemplate", template, "correctAnswer", answer), VisualClozeAiQuestion.class);
        return TeacherPassage.check(idea, new VisualClozeAiOutput(List.of(question), "t", null)).size();
    }

    @Test
    void sentencesMustComeFromTheTeachersPassage() {
        for (String idea : List.of("Điền từ, giữ nguyên: \"" + PASSAGE + "\"", "Đoạn văn cho sẵn: " + PASSAGE,
                "Đoạn văn giữ nguyên: «" + PASSAGE + "»")) {
            assertThat(errors(idea, "Sân trường ___ và sạch.", "rộng")).isZero();
            assertThat(errors(idea, "Sân tr___ rộng và sạch.", "ường")).isZero();
            assertThat(errors(idea, "Con mèo ___ trên ghế.", "nằm")).isEqualTo(1);
        }
        String blanked = "Đoạn văn sau: Sáng nay, em đến ___ sớm. Sân trường ___ và sạch.";
        assertThat(errors(blanked, "Sân trường ___ và sạch.", "rộng")).isZero();
        assertThat(errors(blanked, "Con mèo ___ trên ghế.", "nằm")).isEqualTo(1);
    }

    @Test
    void instructionsAreNotAPassage() {
        for (String idea : List.of("Điền từ về trường học",
                "Dùng từ \"rộng\" trong các câu nói về sân trường thân yêu. Viết ngắn. Không dùng từ \"sạch\"",
                "Yêu cầu đoạn văn: Nói về trường lớp. Mỗi câu một chỗ trống, dễ đọc.",
                "Mục tiêu: Đọc hiểu đoạn văn: điền đúng từ.\nTrẻ sẽ: đọc câu. Chọn từ thích hợp.",
                "Ôn lại\n\n[Dữ liệu kết quả lớp: - Câu \"Bé đi đâu. Bé làm gì vào buổi sáng hôm nay?\": 40%]")) {
            assertThat(TeacherPassage.find(idea)).as(idea).isEmpty();
        }
    }
}
