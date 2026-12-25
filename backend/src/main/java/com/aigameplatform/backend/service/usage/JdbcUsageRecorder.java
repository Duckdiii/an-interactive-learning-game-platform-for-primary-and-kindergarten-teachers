package com.aigameplatform.backend.service.usage;

import com.aigameplatform.backend.entity.enums.ServiceName;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.Executor;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Cộng dồn mỗi dịch vụ một dòng một ngày (UTC). Lỗi ghi chỉ log, không làm hỏng lời gọi dịch vụ. */
@Slf4j
@Component
public class JdbcUsageRecorder implements UsageRecorder {

    // Upsert một câu lệnh để hai lần ghi đồng thời không đè nhau; coalesce giữ NULL khi chưa từng biết token/chi phí.
    private static final String UPSERT = """
            INSERT INTO service_usage_records AS r
                (id, service_name, requests, success_count, failure_count, tokens_used, cost, record_date, created_at)
            VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (service_name, record_date) DO UPDATE SET
                requests = r.requests + 1,
                success_count = r.success_count + excluded.success_count,
                failure_count = r.failure_count + excluded.failure_count,
                tokens_used = coalesce(r.tokens_used + excluded.tokens_used, r.tokens_used, excluded.tokens_used),
                cost = coalesce(r.cost + excluded.cost, r.cost, excluded.cost)
            """;

    private final JdbcTemplate jdbc;
    private final Executor executor;
    private final Clock clock;

    @Autowired
    public JdbcUsageRecorder(JdbcTemplate jdbc, Clock clock) {
        this(jdbc, singleThread(), clock);
    }

    JdbcUsageRecorder(JdbcTemplate jdbc, Executor executor, Clock clock) {
        this.jdbc = jdbc;
        this.executor = executor;
        this.clock = clock;
    }

    // Một luồng, chạy nền: không giữ thêm nhiều kết nối trong pool 5 của Hikari và không làm chậm phản hồi.
    // shortcut: hàng đợi đầy hoặc tắt app giữa chừng thì mất số liệu; cần chính xác để tính tiền thì ghi đồng bộ.
    private static Executor singleThread() {
        return new ThreadPoolExecutor(0, 1, 30, TimeUnit.SECONDS, new ArrayBlockingQueue<>(500), runnable -> {
            Thread thread = new Thread(runnable, "service-usage");
            thread.setDaemon(true);
            return thread;
        }, (task, pool) -> log.warn("Hàng đợi ghi số liệu dịch vụ đã đầy, bỏ qua một lượt"));
    }

    @Override
    public void record(ServiceName service, boolean success, Integer tokens, Double cost) {
        Instant now = clock.instant();
        // Cột timestamp không múi giờ: ghi giờ UTC như Hibernate, không theo múi giờ của máy.
        LocalDateTime utc = LocalDateTime.ofInstant(now, ZoneOffset.UTC);
        LocalDate day = utc.toLocalDate();
        executor.execute(() -> {
            try {
                jdbc.update(UPSERT, UUID.randomUUID().toString(), service.name(), success ? 1 : 0, success ? 0 : 1,
                        tokens, cost, day, utc);
            } catch (RuntimeException ex) {
                log.warn("Không ghi được số liệu dịch vụ {} ({})", service, ex.getClass().getSimpleName());
            }
        });
    }
}
