package com.aigameplatform.backend.controller;

import com.aigameplatform.backend.dto.request.UnderstandGameRequest;
import com.aigameplatform.backend.dto.response.ApiResponse;
import com.aigameplatform.backend.dto.response.GameUnderstandingResponse;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.security.AuthenticatedTeacher;
import com.aigameplatform.backend.service.game.AiRequestRateLimiter;
import com.aigameplatform.backend.service.profile.TeacherProfileService;
import com.aigameplatform.backend.service.understanding.GameUnderstandingService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** {@code POST /games/understand} theo openapi.yaml; chỉ điều phối, nghiệp vụ ở {@link GameUnderstandingService}. */
@RestController
@RequestMapping("/api/games")
public class GameUnderstandingController {

    private final GameUnderstandingService understanding;
    private final TeacherProfileService profiles;
    private final AiRequestRateLimiter requests;

    public GameUnderstandingController(GameUnderstandingService understanding, TeacherProfileService profiles,
            AiRequestRateLimiter requests) {
        this.understanding = understanding;
        this.profiles = profiles;
        this.requests = requests;
    }

    @PostMapping("/understand")
    public ResponseEntity<ApiResponse<GameUnderstandingResponse>> understand(@Valid @RequestBody UnderstandGameRequest request,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        if (teacher == null) throw new ApiException(ErrorCode.UNAUTHORIZED, "Authentication required");
        // Khóa riêng: cuộc trò chuyện phân tích yêu cầu không ăn vào hạn mức sinh/sửa game của cùng giáo viên.
        try (AiRequestRateLimiter.Permit permit = requests.acquire("understand:" + teacher.teacherId(), 10,
                "Trợ lý đang đọc tin trước của thầy/cô, vui lòng đợi xong rồi nhắn tiếp")) {
            return ResponseEntity.ok(ApiResponse.ok(understanding.understand(request, profiles.honorific(teacher.teacherId()))));
        }
    }
}
