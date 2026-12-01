package com.aigameplatform.backend.controller;

import com.aigameplatform.backend.dto.response.ApiResponse;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.security.AuthenticatedTeacher;
import com.aigameplatform.backend.service.game.AiRequestRateLimiter;
import com.aigameplatform.backend.service.narration.GameNarrationService;
import com.aigameplatform.backend.service.narration.NarrationFeedbackService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/games")
public class GameNarrationController {
    private final GameNarrationService narration;
    private final NarrationFeedbackService feedback;
    private final AiRequestRateLimiter requests;

    public GameNarrationController(GameNarrationService narration, NarrationFeedbackService feedback,
            AiRequestRateLimiter requests) {
        this.requests = requests;
        this.narration = narration;
        this.feedback = feedback;
    }

    @PostMapping("/{gameId}/narration/preview")
    public ApiResponse<GameNarrationService.NarrationPreview> preview(@PathVariable String gameId,
            @Valid @RequestBody PreviewRequest request,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        if (teacher == null) throw new ApiException(ErrorCode.UNAUTHORIZED, "Authentication required");
        // Mỗi lần xem thử tốn một lượt TTS có phí. Khóa riêng để xem thử giọng đọc không chặn việc sinh/sửa game (cùng khóa không tiền tố).
        try (AiRequestRateLimiter.Permit permit = requests.acquire("narration:" + teacher.teacherId(), 10,
                "Đang tạo giọng đọc cho câu trước, vui lòng đợi xong rồi thử lại")) {
            return ApiResponse.ok(narration.generate(gameId, request.questionId(), teacher));
        }
    }

    @PostMapping("/{gameId}/narration/feedback")
    public ApiResponse<NarrationFeedbackService.FeedbackAudioUrls> feedback(@PathVariable String gameId,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        return ApiResponse.ok(feedback.getFeedbackAudioUrls(gameId, teacher));
    }

    public record PreviewRequest(@NotBlank String questionId) { }
}
