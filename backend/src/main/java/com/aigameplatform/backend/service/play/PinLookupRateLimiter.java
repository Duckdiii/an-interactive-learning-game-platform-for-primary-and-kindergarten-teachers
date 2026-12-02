package com.aigameplatform.backend.service.play;

import com.aigameplatform.backend.exception.RateLimitedException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Chặn việc dò mã PIN phòng ({@code GET /sessions/by-code/{code}}, công khai) theo địa chỉ gọi. Chỉ đếm lần tra
 * không ra phòng: học sinh vào đúng mã, hoặc màn vào phòng tải lại nhiều lần, không bị tính.
 *
 * <p>shortcut: đếm trong RAM của một instance, theo địa chỉ TCP (sau reverse proxy thì mọi người cùng một địa chỉ nên
 * cần cấu hình forward-headers), bộ nhớ có trần. {@code check} và {@code recordMiss} là hai bước tách rời nên một đợt request
 * song song có thể vượt ngưỡng một lần. Chạy nhiều instance thì chuyển sang Redis hoặc bảng DB.
 */
@Component
public class PinLookupRateLimiter {

    static final int MAX_MISSES = 10;
    static final Duration WINDOW = Duration.ofMinutes(1);
    static final int MAX_TRACKED = 10_000;
    private static final String MESSAGE = "Bạn nhập sai mã phòng quá nhiều lần. Vui lòng thử lại sau.";

    private final Clock clock;
    private final Map<String, Deque<Instant>> missesByCaller = new HashMap<>();

    public PinLookupRateLimiter(Clock clock) {
        this.clock = clock;
    }

    /** Ném {@link RateLimitedException} nếu địa chỉ này đã tra sai quá nhiều lần trong cửa sổ hiện tại. */
    public synchronized void check(String caller) {
        Deque<Instant> times = missesByCaller.get(caller);
        if (times == null) return;
        Instant now = clock.instant();
        evictOld(times, now);
        if (times.size() >= MAX_MISSES) {
            throw new RateLimitedException(MESSAGE, Math.max(1, Duration.between(now, times.peekFirst().plus(WINDOW)).toSeconds()));
        }
    }

    public synchronized void recordMiss(String caller) {
        Instant now = clock.instant();
        if (!missesByCaller.containsKey(caller) && missesByCaller.size() >= MAX_TRACKED) {
            missesByCaller.values().removeIf(times -> times.isEmpty() || !times.peekLast().isAfter(now.minus(WINDOW)));
            if (missesByCaller.size() >= MAX_TRACKED) return;
        }
        Deque<Instant> times = missesByCaller.computeIfAbsent(caller, key -> new ArrayDeque<>());
        evictOld(times, now);
        times.addLast(now);
    }

    private static void evictOld(Deque<Instant> times, Instant now) {
        Instant windowStart = now.minus(WINDOW);
        while (!times.isEmpty() && !times.peekFirst().isAfter(windowStart)) times.pollFirst();
    }
}
