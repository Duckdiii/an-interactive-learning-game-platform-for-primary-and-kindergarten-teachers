package com.aigameplatform.backend.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.SimpleAsyncTaskExecutor;
import org.springframework.core.task.TaskExecutor;
import org.springframework.scheduling.annotation.Async;

class AsyncConfigTest {

    static class Worker {
        @Async
        public CompletableFuture<String> threadName() {
            return CompletableFuture.completedFuture(Thread.currentThread().getName());
        }
    }

    @Configuration
    static class WorkerConfig {
        @Bean
        Worker worker() {
            return new Worker();
        }
    }

    // Giống ứng dụng thật: ngoài executor của @Async còn có thêm các TaskExecutor khác (kênh WebSocket).
    @Configuration
    static class OtherExecutorsConfig {
        @Bean
        TaskExecutor clientInboundChannelExecutor() {
            return new SimpleAsyncTaskExecutor("other-in-");
        }

        @Bean
        TaskExecutor clientOutboundChannelExecutor() {
            return new SimpleAsyncTaskExecutor("other-out-");
        }
    }

    @Test
    void asyncRunsOnTaskExecutorBeanEvenWhenOtherTaskExecutorsExist() {
        new ApplicationContextRunner()
                .withUserConfiguration(AsyncConfig.class, OtherExecutorsConfig.class, WorkerConfig.class)
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    String thread = context.getBean(Worker.class).threadName().get(5, TimeUnit.SECONDS);
                    assertThat(thread).startsWith("async-");
                });
    }
}
