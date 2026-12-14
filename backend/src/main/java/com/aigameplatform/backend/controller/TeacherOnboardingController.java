package com.aigameplatform.backend.controller;

import com.aigameplatform.backend.dto.profile.OnboardingState;
import com.aigameplatform.backend.dto.profile.OnboardingUpdate;
import com.aigameplatform.backend.dto.response.ApiResponse;
import com.aigameplatform.backend.security.AuthenticatedTeacher;
import com.aigameplatform.backend.service.profile.TeacherOnboardingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/teacher/onboarding")
@RequiredArgsConstructor
public class TeacherOnboardingController {

    private final TeacherOnboardingService onboarding;

    @GetMapping
    public ApiResponse<OnboardingState> get(@AuthenticationPrincipal AuthenticatedTeacher teacher) {
        return ApiResponse.ok(onboarding.get(teacher.teacherId()));
    }

    @PostMapping
    public ApiResponse<OnboardingState> update(@AuthenticationPrincipal AuthenticatedTeacher teacher,
            @Valid @RequestBody OnboardingUpdate request) {
        return ApiResponse.ok(onboarding.update(teacher.teacherId(), request));
    }
}
