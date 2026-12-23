package com.aigameplatform.backend.dto.request;

import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.entity.enums.VisualClozeMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import tools.jackson.databind.JsonNode;

/**
 * {@code GenerateGameRequest} của openapi.yaml (hỗ trợ cả JSON đồng bộ và SSE tiến trình). Phải có ít nhất một trong
 * {@code idea}, {@code randomTopic}; {@code CUSTOM} bắt buộc {@code idea}. {@code mode=IMAGE} chỉ dùng cho VISUAL_CLOZE
 * (cần {@code sceneImageUrl} và {@code optionImages}), ODD_ONE_OUT và AUDIO_VISUAL_MATCH (chọn hình từ thư viện Noto).
 * Giáo án được chuẩn bị qua {@code POST /api/games/prepare}; request này nhận ý tưởng đã được giáo viên xác nhận.
 * Giọng đọc dùng thuộc tính {@code region} (NORTH/CENTRAL/SOUTH) và {@code gender} (MALE/FEMALE) nếu nhà cung cấp TTS hỗ trợ.
 */
public record GenerateGameRequest(
        @NotNull(message = "Vui lòng chọn môn học") Subject subject,
        @NotNull(message = "Vui lòng chọn khối lớp") GradeLevel gradeLevel,
        @Size(min = 10, max = 2000, message = "Ý tưởng cần từ 10 đến 2000 ký tự") String idea,
        Boolean randomTopic,
        GameType gameType,
        VisualClozeMode mode,
        @Size(max = 2048) String sceneImageUrl,
        @Size(max = 8) List<@Valid OptionImage> optionImages,
        JsonNode voice,
        @Valid ReviewFrom reviewFrom,
        @Size(max = 64, message = "Mã lớp không hợp lệ") String classroomId,
        @Min(value = 1, message = "Số câu phải từ 1 đến 20") @Max(value = 20, message = "Số câu phải từ 1 đến 20") Integer questionCount,
        Boolean timerEnabled) {

    /** Dạng không có số câu và công tắc đếm ngược (null = để backend chọn theo hồ sơ tuổi). */
    public GenerateGameRequest(Subject subject, GradeLevel gradeLevel, String idea, Boolean randomTopic,
            GameType gameType, VisualClozeMode mode, String sceneImageUrl, List<OptionImage> optionImages,
            JsonNode voice, ReviewFrom reviewFrom, String classroomId) {
        this(subject, gradeLevel, idea, randomTopic, gameType, mode, sceneImageUrl, optionImages, voice, reviewFrom,
                classroomId, null, null);
    }

    public GenerateGameRequest(Subject subject, GradeLevel gradeLevel, String idea, Boolean randomTopic,
            GameType gameType, VisualClozeMode mode, String sceneImageUrl, List<OptionImage> optionImages,
            JsonNode voice, ReviewFrom reviewFrom) {
        this(subject, gradeLevel, idea, randomTopic, gameType, mode, sceneImageUrl, optionImages, voice, reviewFrom, null);
    }

    public GenerateGameRequest(Subject subject, GradeLevel gradeLevel, String idea, Boolean randomTopic,
            GameType gameType, JsonNode voice) {
        this(subject, gradeLevel, idea, randomTopic, gameType, null, null, null, voice, null);
    }

    public GenerateGameRequest(Subject subject, GradeLevel gradeLevel, String idea, Boolean randomTopic,
            GameType gameType, VisualClozeMode mode, String sceneImageUrl, List<OptionImage> optionImages,
            JsonNode voice) {
        this(subject, gradeLevel, idea, randomTopic, gameType, mode, sceneImageUrl, optionImages, voice, null);
    }

    /** Tạo game ôn tập từ lỗi hay gặp (UC-18 bước 5a): các câu của game cũ mà giáo viên muốn ôn lại. */
    public record ReviewFrom(@NotBlank String gameId,
            @NotNull @Size(min = 1, max = 10) List<@NotBlank @Size(max = 64) String> questionIds) { }

    public record OptionImage(@NotBlank @Size(max = 2048) String imageUrl,
            @NotBlank @Size(max = 255) String visualPrompt) { }

    public boolean hasIdea() {
        return idea != null && !idea.isBlank();
    }

    public boolean wantsRandomTopic() {
        return Boolean.TRUE.equals(randomTopic);
    }

    public VisualClozeMode effectiveMode() {
        return mode == null ? VisualClozeMode.TEXT : mode;
    }
}
