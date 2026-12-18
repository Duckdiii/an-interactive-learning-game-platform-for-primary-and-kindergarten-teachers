package com.aigameplatform.backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

// Bật @Async, hiện cho SmtpPasswordResetMailer. Trong context có nhiều TaskExecutor (kênh WebSocket...), nên Spring chỉ
// chọn được executor cho @Async khi có bean tên "taskExecutor"; thiếu thì nó ghi cảnh báo "More than one TaskExecutor bean found".
@Configuration
@EnableAsync
public class AsyncConfig {

    @Bean(name = "taskExecutor")
    ThreadPoolTaskExecutor taskExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(4);
        executor.setQueueCapacity(100);
        executor.setThreadNamePrefix("async-");
        return executor;
    }

    /**
     * Executor riêng có giới hạn cho luồng SSE của {@code POST /api/games/generate} (NFR-01), tách khỏi
     * {@code taskExecutor} của email để một đợt sinh game không chặn tác vụ nền khác.
     */
    @Bean(name = "gameGenerationSseExecutor")
    ThreadPoolTaskExecutor gameGenerationSseExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(4);
        executor.setMaxPoolSize(8);
        executor.setQueueCapacity(16);
        executor.setThreadNamePrefix("gen-sse-");
        return executor;
    }
}
