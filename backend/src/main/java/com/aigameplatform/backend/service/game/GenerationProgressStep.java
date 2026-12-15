package com.aigameplatform.backend.service.game;

/**
 * Các bước tiến trình SSE của {@code POST /api/games/generate} theo openapi.yaml (NFR-01).
 */
public enum GenerationProgressStep {
    ANALYZING,
    VALIDATING,
    FETCHING_IMAGES,
    GENERATING_AUDIO,
    SAVING
}
