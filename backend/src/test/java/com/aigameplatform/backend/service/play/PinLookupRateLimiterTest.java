package com.aigameplatform.backend.service.play;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.aigameplatform.backend.exception.RateLimitedException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class PinLookupRateLimiterTest {

    private final AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-01T00:00:00Z"));
    private final Clock clock = new Clock() {
        @Override public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
        @Override public Instant instant() { return now.get(); }
    };
    private final PinLookupRateLimiter limiter = new PinLookupRateLimiter(clock);

    private void misses(String caller, int times) {
        for (int i = 0; i < times; i++) limiter.recordMiss(caller);
    }

    @Test
    void blocksACallerAfterTooManyMissesButNotOthers() {
        misses("1.1.1.1", PinLookupRateLimiter.MAX_MISSES);

        assertThatThrownBy(() -> limiter.check("1.1.1.1")).isInstanceOf(RateLimitedException.class);
        assertThatCode(() -> limiter.check("2.2.2.2")).doesNotThrowAnyException();
    }

    @Test
    void staysOpenBelowTheLimit() {
        misses("1.1.1.1", PinLookupRateLimiter.MAX_MISSES - 1);

        assertThatCode(() -> limiter.check("1.1.1.1")).doesNotThrowAnyException();
    }

    @Test
    void forgetsMissesOutsideTheWindow() {
        misses("1.1.1.1", PinLookupRateLimiter.MAX_MISSES);
        now.set(now.get().plus(PinLookupRateLimiter.WINDOW).plusSeconds(1));

        assertThatCode(() -> limiter.check("1.1.1.1")).doesNotThrowAnyException();
    }
}
