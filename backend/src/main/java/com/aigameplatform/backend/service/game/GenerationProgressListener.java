package com.aigameplatform.backend.service.game;

/** Nhận thông báo tiến trình khi sinh game để phát sự kiện SSE {@code progress} (NFR-01). */
@FunctionalInterface
public interface GenerationProgressListener {

    GenerationProgressListener NOOP = (step, percent) -> { };

    void onProgress(GenerationProgressStep step, int percent);
}
