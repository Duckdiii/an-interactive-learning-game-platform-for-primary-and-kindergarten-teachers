package com.aigameplatform.backend.controller;

import com.aigameplatform.backend.dto.media.PexelsImageDto;
import com.aigameplatform.backend.dto.media.PexelsSearchResult;
import com.aigameplatform.backend.dto.response.ApiResponse;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.security.AuthenticatedTeacher;
import com.aigameplatform.backend.service.game.AiRequestRateLimiter;
import com.aigameplatform.backend.service.media.PexelsClient;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/media")
public class PexelsController {

    private static final int SEARCHES_PER_MINUTE = 30;

    private final PexelsClient pexelsClient;
    private final AiRequestRateLimiter rateLimiter;

    public PexelsController(PexelsClient pexelsClient, AiRequestRateLimiter rateLimiter) {
        this.pexelsClient = pexelsClient;
        this.rateLimiter = rateLimiter;
    }

    @GetMapping("/pexels-search")
    public ApiResponse<PexelsSearchResult> search(
            @RequestParam(name = "query", defaultValue = "") String query,
            @RequestParam(name = "perPage", defaultValue = "12") int perPage,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        if (teacher == null) throw new ApiException(ErrorCode.UNAUTHORIZED, "Authentication required");
        // Khóa Pexels là hạn mức dùng chung của cả hệ thống: một tài khoản không được tiêu hết.
        rateLimiter.acquireWindow("pexels:" + teacher.teacherId(), SEARCHES_PER_MINUTE);
        List<PexelsImageDto> images = pexelsClient.search(query, perPage);
        return ApiResponse.success(new PexelsSearchResult(images));
    }
}
