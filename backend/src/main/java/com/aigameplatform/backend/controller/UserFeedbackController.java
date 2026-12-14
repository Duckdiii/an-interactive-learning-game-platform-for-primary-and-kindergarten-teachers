package com.aigameplatform.backend.controller;

import com.aigameplatform.backend.dto.feedback.FeedbackDtos;
import com.aigameplatform.backend.dto.response.ApiResponse;
import com.aigameplatform.backend.security.AuthenticatedTeacher;
import com.aigameplatform.backend.service.feedback.UserFeedbackService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class UserFeedbackController {
    private final UserFeedbackService feedback;

    public UserFeedbackController(UserFeedbackService feedback) {
        this.feedback = feedback;
    }

    @PostMapping("/api/feedback")
    public ApiResponse<FeedbackDtos.Receipt> submit(@AuthenticationPrincipal AuthenticatedTeacher teacher,
            @Valid @RequestBody FeedbackDtos.Input input) {
        return ApiResponse.ok(feedback.submit(teacher.teacherId(), input));
    }
}
