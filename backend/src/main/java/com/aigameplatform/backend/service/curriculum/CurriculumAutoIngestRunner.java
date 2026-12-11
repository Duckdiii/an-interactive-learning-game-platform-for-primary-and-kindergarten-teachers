package com.aigameplatform.backend.service.curriculum;

import java.util.Objects;
import java.util.concurrent.Executor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;

/**
 * Runner tùy chọn (chỉ bật khi đặt {@code CURRICULUM_RAG_ENABLED=true} và {@code CURRICULUM_RAG_AUTO_INGEST=true})
 * để tự động nạp idempotent toàn bộ 16 tập YCCĐ còn thiếu vào bảng {@code public.curriculum_embeddings}.
 *
 * <p>Giữ nguyên khởi tạo trễ ({@code ObjectProvider}) cho các bean embedding, chạy bất đồng bộ trên luồng daemon
 * để không chặn startup/healthcheck, và chỉ ghi log siêu dữ liệu an toàn (không lộ bí mật).
 */
@Slf4j
public class CurriculumAutoIngestRunner implements ApplicationRunner {

    private final ObjectProvider<CurriculumEmbeddingIngestService> ingestServiceProvider;
    private final Executor executor;

    public CurriculumAutoIngestRunner(ObjectProvider<CurriculumEmbeddingIngestService> ingestServiceProvider) {
        this(ingestServiceProvider, CurriculumAutoIngestRunner::startDaemonThread);
    }

    CurriculumAutoIngestRunner(ObjectProvider<CurriculumEmbeddingIngestService> ingestServiceProvider, Executor executor) {
        this.ingestServiceProvider = Objects.requireNonNull(ingestServiceProvider, "ingestServiceProvider is required");
        this.executor = Objects.requireNonNull(executor, "executor is required");
    }

    private static void startDaemonThread(Runnable task) {
        Thread thread = new Thread(task, "curriculum-auto-ingest");
        thread.setDaemon(true);
        thread.start();
    }

    @Override
    public void run(ApplicationArguments args) {
        executor.execute(this::runSafely);
    }

    void runSafely() {
        try {
            var summary = ingestServiceProvider.getObject().ingestAll();
            if (summary.skippedDueToLock()) {
                log.info("Auto-ingest YCCĐ bỏ qua vì replica khác đang nạp");
                return;
            }
            if (summary.datasetsFailed() > 0) {
                log.warn("Auto-ingest YCCĐ hoàn tất một phần [datasets={}, failed={}, written={}, skipped={}, totalChunks={}]",
                        summary.datasetsProcessed(), summary.datasetsFailed(),
                        summary.totalWritten(), summary.totalSkipped(), summary.totalChunks());
            } else {
                log.info("Auto-ingest YCCĐ hoàn tất [datasets={}, written={}, skipped={}, totalChunks={}]",
                        summary.datasetsProcessed(), summary.totalWritten(), summary.totalSkipped(), summary.totalChunks());
            }
        } catch (RuntimeException ex) {
            // Không ghi ex.getMessage() để tránh rò rỉ chuỗi kết nối DB hoặc API key/payload nhà cung cấp.
            log.error("Auto-ingest YCCĐ chưa hoàn tất ({}); các phạm vi chưa đủ vector vẫn ở trạng thái fail-closed",
                    CurriculumEmbeddingIngestService.safeErrorSummary(ex));
        }
    }
}
