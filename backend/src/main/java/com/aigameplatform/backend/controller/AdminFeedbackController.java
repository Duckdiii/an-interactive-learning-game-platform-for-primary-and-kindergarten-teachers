package com.aigameplatform.backend.controller;

import com.aigameplatform.backend.dto.admin.PageResultDto;
import com.aigameplatform.backend.dto.feedback.FeedbackDtos;
import com.aigameplatform.backend.dto.response.ApiResponse;
import com.aigameplatform.backend.entity.enums.FeedbackCategory;
import com.aigameplatform.backend.entity.enums.FeedbackStatus;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.service.feedback.UserFeedbackService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AdminFeedbackController {
    private final UserFeedbackService feedback;

    public AdminFeedbackController(UserFeedbackService feedback) {
        this.feedback = feedback;
    }

    @GetMapping("/api/admin/feedback")
    public ApiResponse<PageResultDto<FeedbackDtos.Item>> list(
            @RequestParam(required = false) FeedbackCategory category,
            @RequestParam(required = false) FeedbackStatus status,
            @RequestParam(defaultValue = "0") int page) {
        if (page < 0 || page > Integer.MAX_VALUE / 20) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Số trang không hợp lệ");
        }
        return ApiResponse.ok(feedback.list(category, status, page));
    }

    @PutMapping("/api/admin/feedback/{feedbackId}/status")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateStatus(@PathVariable UUID feedbackId, @Valid @RequestBody FeedbackDtos.StatusUpdate input) {
        feedback.updateStatus(feedbackId, FeedbackStatus.valueOf(input.status()));
    }
}
