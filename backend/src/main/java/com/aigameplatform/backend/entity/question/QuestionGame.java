package com.aigameplatform.backend.entity.question;

import com.aigameplatform.backend.entity.EditLog;
import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "question_games")
@Inheritance(strategy = InheritanceType.JOINED)
@Getter
@Setter
@NoArgsConstructor
public abstract class QuestionGame {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    protected String id;

    protected int itemIndex;

    @Column(nullable = false)
    protected boolean retired;

    protected int timeLimit;

    protected int point;

    // Media của màn chơi. AI chỉ sinh audioText/visualPrompt; audioUrl/imageUrl do Backend điền sau
    // (TTS, Pexels). Ảnh minh họa hoặc ảnh nền dùng chung imageUrl.
    protected String audioText;

    @Column(length = 2048)
    protected String audioUrl;

    protected String visualPrompt;

    @Column(length = 2048)
    protected String imageUrl;

    /** Giải thích hoặc gợi ý sư phạm do giáo viên nhập (FLD-13, tối đa 300 ký tự). */
    @Column(length = 300)
    protected String explanation;

    // Association: QuestionGame 1 - 0..* EditLog. EditLog giữ khóa ngoại (mappedBy), không cascade.
    @OneToMany(mappedBy = "question", fetch = FetchType.LAZY)
    protected List<EditLog> editLogs = new ArrayList<>();

    /** Nhãn ngắn của câu cho giáo viên xem thống kê; loại game có nội dung chữ thì ghi đè. */
    public String insightLabel() {
        // Loại game không có chữ đề riêng (kéo thả, ghép đôi...) lấy lời đọc của câu làm nhãn.
        return labelOrDefault(audioText);
    }

    protected String labelOrDefault(String text) {
        return text == null || text.isBlank() ? "Câu " + (itemIndex + 1) : text;
    }
}
