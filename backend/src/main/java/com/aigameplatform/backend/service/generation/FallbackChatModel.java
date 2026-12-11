package com.aigameplatform.backend.service.generation;

import com.aigameplatform.backend.entity.enums.AuditResult;
import com.aigameplatform.backend.service.admin.AuditLogService;
import dev.langchain4j.exception.HttpException;
import dev.langchain4j.exception.NonRetriableException;
import dev.langchain4j.model.chat.Capability;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.client.RestClientResponseException;

/**
 * Decorator cho {@link ChatModel} thực hiện NFR-03: tự thử lại tuyến AI chính tối đa {@code primaryRetries} lần
 * với lỗi tạm thời (timeout, 429, 5xx, lỗi mạng, phản hồi rỗng), trong ngân sách thời gian tổng ({@code totalBudget}),
 * sau đó tự động chuyển sang chuỗi tuyến AI dự phòng (ví dụ Gemini model dự phòng -> OpenAI).
 *
 * <p>Quy tắc bảo mật/quyền riêng tư: tuyệt đối không ghi prompt, nội dung giáo viên, phản hồi AI, API key hay
 * {@code exception.getMessage()} ra log, {@code audit_logs} hoặc chuỗi cause ngoại lệ ném ra; chỉ giữ siêu dữ liệu
 * kỹ thuật (tuyến, model, tên lớp ngoại lệ gốc, mã HTTP).
 */
@Slf4j
public class FallbackChatModel implements ChatModel {

    public static final String AUDIT_ACTION_FALLBACK = "AI_FALLBACK_ACTIVATED";

    public record ProviderTarget(String provider, String modelName, ChatModel delegate) {
        public ProviderTarget {
            if (provider == null || provider.isBlank()) {
                throw new IllegalArgumentException("Provider name must not be blank");
            }
            if (modelName == null || modelName.isBlank()) {
                throw new IllegalArgumentException("Model name must not be blank");
            }
            Objects.requireNonNull(delegate, "ChatModel delegate must not be null");
        }
    }

    @FunctionalInterface
    interface Sleeper {
        void sleep(long millis) throws InterruptedException;
    }

    private final String pipelineName;
    private final ProviderTarget primary;
    private final List<ProviderTarget> fallbacks;
    private final int primaryRetries;
    private final long retryBackoffMs;
    private final Duration totalBudget;
    private final AuditLogService auditLogService;
    private final MeterRegistry meterRegistry;
    private final Executor auditExecutor;
    private final Sleeper sleeper;
    private final Clock clock;

    public FallbackChatModel(
            String pipelineName,
            ProviderTarget primary,
            List<ProviderTarget> fallbacks,
            int primaryRetries,
            long retryBackoffMs,
            Duration totalBudget,
            AuditLogService auditLogService,
            MeterRegistry meterRegistry,
            Executor auditExecutor) {
        this(pipelineName, primary, fallbacks, primaryRetries, retryBackoffMs, totalBudget,
                auditLogService, meterRegistry, auditExecutor, Thread::sleep, Clock.systemUTC());
    }

    FallbackChatModel(
            String pipelineName,
            ProviderTarget primary,
            List<ProviderTarget> fallbacks,
            int primaryRetries,
            long retryBackoffMs,
            Duration totalBudget,
            AuditLogService auditLogService,
            MeterRegistry meterRegistry,
            Executor auditExecutor,
            Sleeper sleeper,
            Clock clock) {
        if (pipelineName == null || pipelineName.isBlank()) {
            throw new IllegalArgumentException("Pipeline name must not be blank");
        }
        this.pipelineName = pipelineName;
        this.primary = Objects.requireNonNull(primary, "Primary provider target must not be null");
        this.fallbacks = fallbacks == null ? List.of() : List.copyOf(fallbacks);
        if (primaryRetries < 0) {
            throw new IllegalArgumentException("primaryRetries must be >= 0");
        }
        if (retryBackoffMs < 0) {
            throw new IllegalArgumentException("retryBackoffMs must be >= 0");
        }
        if (totalBudget == null || totalBudget.isZero() || totalBudget.isNegative()) {
            throw new IllegalArgumentException("totalBudget must be positive");
        }
        this.primaryRetries = primaryRetries;
        this.retryBackoffMs = retryBackoffMs;
        this.totalBudget = totalBudget;
        this.auditLogService = auditLogService;
        this.meterRegistry = meterRegistry;
        this.auditExecutor = auditExecutor != null ? auditExecutor : Runnable::run;
        this.sleeper = Objects.requireNonNull(sleeper, "Sleeper must not be null");
        this.clock = Objects.requireNonNull(clock, "Clock must not be null");
    }

    @Override
    public Set<Capability> supportedCapabilities() {
        return primary.delegate().supportedCapabilities();
    }

    @Override
    public ChatResponse chat(ChatRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("ChatRequest must not be null");
        }
        Instant startedAt = clock.instant();
        Instant deadline = startedAt.plus(totalBudget);
        Instant primaryCutoff = fallbacks.isEmpty() ? deadline : startedAt.plus(totalBudget.dividedBy(2));

        RuntimeException primaryFailure = null;
        int totalPrimaryAttempts = primaryRetries + 1;
        for (int attempt = 1; attempt <= totalPrimaryAttempts; attempt++) {
            try {
                return invokeNonEmpty(primary, request);
            } catch (IllegalArgumentException | NullPointerException programmingError) {
                throw programmingError;
            } catch (RuntimeException ex) {
                primaryFailure = ex;
                if (Thread.currentThread().isInterrupted()) {
                    throw sanitizeFailure("AI request interrupted", ex, true);
                }
                Integer httpStatus = extractHttpStatus(ex);
                boolean retryable = isRetryablePrimaryFailure(ex, httpStatus);
                log.warn("Tuyến AI chính gặp lỗi [pipeline={}, provider={}, model={}, attempt={}/{}, retryable={}, error={}{}]",
                        pipelineName, primary.provider(), primary.modelName(),
                        attempt, totalPrimaryAttempts, retryable,
                        rootSimpleName(ex), statusSuffix(httpStatus));

                if (!retryable || attempt >= totalPrimaryAttempts) {
                    break;
                }
                long sleepMs = retryBackoffMs * attempt;
                if (!clock.instant().plusMillis(sleepMs).isBefore(primaryCutoff)) {
                    log.warn("Ngân sách thời gian tuyến chính đã chạm ngưỡng, chuyển sớm sang tuyến AI dự phòng [pipeline={}]",
                            pipelineName);
                    break;
                }
                if (sleepMs > 0) {
                    try {
                        sleeper.sleep(sleepMs);
                    } catch (InterruptedException interrupted) {
                        Thread.currentThread().interrupt();
                        throw sanitizeFailure("AI request interrupted during retry backoff", primaryFailure, true);
                    }
                }
            }
        }

        if (fallbacks.isEmpty()) {
            throw sanitizeFailure("Primary AI provider failed", primaryFailure, true);
        }

        Integer primaryStatus = extractHttpStatus(primaryFailure);
        String primaryErrorSummary = rootSimpleName(primaryFailure) + statusSuffix(primaryStatus);
        RuntimeException lastFailure = primaryFailure;
        int attemptedFallbacks = 0;

        for (ProviderTarget fallback : fallbacks) {
            if (Thread.currentThread().isInterrupted()) {
                throw sanitizeFailure("AI request interrupted", lastFailure, true);
            }
            if (attemptedFallbacks > 0 && !clock.instant().isBefore(deadline)) {
                log.error("Hết ngân sách thời gian cho các tuyến AI dự phòng còn lại [pipeline={}]", pipelineName);
                break;
            }
            attemptedFallbacks++;
            try {
                ChatResponse response = invokeNonEmpty(fallback, request);
                log.warn("Đã chuyển sang tuyến AI dự phòng thành công [pipeline={}, from={}:{}, to={}:{}, primaryError={}]",
                        pipelineName, primary.provider(), primary.modelName(),
                        fallback.provider(), fallback.modelName(), primaryErrorSummary);
                recordMetrics(fallback.provider(), "success");
                recordAudit(AuditResult.SUCCESS,
                        "pipeline=" + pipelineName
                                + "; primary=" + primary.provider() + ":" + primary.modelName()
                                + "; primaryError=" + primaryErrorSummary
                                + "; fallback=" + fallback.provider() + ":" + fallback.modelName());
                return response;
            } catch (IllegalArgumentException | NullPointerException programmingError) {
                throw programmingError;
            } catch (RuntimeException fbEx) {
                lastFailure = fbEx;
                if (Thread.currentThread().isInterrupted()) {
                    throw sanitizeFailure("AI request interrupted", fbEx, true);
                }
                Integer fbStatus = extractHttpStatus(fbEx);
                log.error("Tuyến AI dự phòng gặp lỗi [pipeline={}, provider={}, model={}, error={}{}]",
                        pipelineName, fallback.provider(), fallback.modelName(),
                        rootSimpleName(fbEx), statusSuffix(fbStatus));
            }
        }

        recordMetrics("all_failed", "failure");
        recordAudit(AuditResult.FAILURE,
                "pipeline=" + pipelineName
                        + "; primary=" + primary.provider() + ":" + primary.modelName()
                        + "; primaryError=" + primaryErrorSummary
                        + "; fallbacksAttempted=" + attemptedFallbacks);
        throw sanitizeFailure("Primary and fallback AI providers failed", lastFailure, true);
    }

    @Override
    public ChatResponse doChat(ChatRequest request) {
        return chat(request);
    }

    private static ChatResponse invokeNonEmpty(ProviderTarget target, ChatRequest request) {
        ChatResponse response = target.delegate().chat(request);
        if (response == null || response.aiMessage() == null
                || response.aiMessage().text() == null || response.aiMessage().text().isBlank()) {
            throw new AiServiceUnavailableException("AI provider returned an empty response");
        }
        return response;
    }

    /**
     * Lỗi cấu hình/xác thực cố định (400, 401, 403, 404, 422 hoặc {@link NonRetriableException}) chuyển ngay sang
     * tuyến dự phòng thay vì chờ thử lại. Lỗi tạm thời (408, 429, 5xx, timeout/mạng) thử lại tối đa {@code primaryRetries} lần.
     */
    private static boolean isRetryablePrimaryFailure(Throwable ex, Integer httpStatus) {
        if (containsNonRetriable(ex)) return false;
        if (httpStatus == null) return true;
        return httpStatus == 408 || httpStatus == 429 || httpStatus >= 500;
    }

    private static boolean containsNonRetriable(Throwable ex) {
        Throwable cursor = ex;
        for (int depth = 0; depth < 10 && cursor != null; depth++) {
            if (cursor instanceof NonRetriableException) {
                return true;
            }
            cursor = cursor.getCause();
        }
        return false;
    }

    /**
     * Làm sạch ngoại lệ trước khi ném ra ngoài: chỉ giữ mã HTTP (bọc lại không kèm response body) hoặc tên lớp lỗi gốc,
     * đảm bảo không bao giờ rò rỉ payload nhà cung cấp hay API key qua chuỗi {@code getCause()}.
     */
    private static AiServiceUnavailableException sanitizeFailure(String summary, Throwable ex, boolean fallbackExhausted) {
        Integer httpStatus = extractHttpStatus(ex);
        if (httpStatus != null) {
            HttpException safeCause = new HttpException(httpStatus, "AI provider HTTP " + httpStatus);
            return new AiServiceUnavailableException(summary, safeCause, fallbackExhausted);
        }
        String rootName = ex != null ? rootSimpleName(ex) : "UnknownError";
        return new AiServiceUnavailableException(summary + " (" + rootName + ")", null, fallbackExhausted);
    }

    private static Integer extractHttpStatus(Throwable ex) {
        Throwable cursor = ex;
        for (int depth = 0; depth < 10 && cursor != null; depth++) {
            if (cursor instanceof HttpException http) {
                return http.statusCode();
            }
            if (cursor instanceof RestClientResponseException restEx) {
                return restEx.getStatusCode().value();
            }
            cursor = cursor.getCause();
        }
        return null;
    }

    private static String rootSimpleName(Throwable ex) {
        Throwable root = ex;
        for (int depth = 0; depth < 10 && root.getCause() != null; depth++) {
            root = root.getCause();
        }
        return root.getClass().getSimpleName();
    }

    private static String statusSuffix(Integer httpStatus) {
        return httpStatus != null ? " HTTP " + httpStatus : "";
    }

    private void recordMetrics(String toProvider, String outcome) {
        if (meterRegistry == null) return;
        try {
            meterRegistry.counter("ai.fallback.activations",
                    "pipeline", pipelineName,
                    "from_provider", primary.provider(),
                    "to_provider", toProvider,
                    "outcome", outcome).increment();
        } catch (RuntimeException ex) {
            log.warn("Không ghi được metric chuyển tuyến AI dự phòng ({})", ex.getClass().getSimpleName());
        }
    }

    private void recordAudit(AuditResult result, String safeDetails) {
        if (auditLogService == null) return;
        Runnable writeTask = () -> {
            try {
                auditLogService.logActionInNewTransaction(
                        "system",
                        "SYSTEM",
                        null,
                        AUDIT_ACTION_FALLBACK,
                        result,
                        null,
                        safeDetails);
            } catch (RuntimeException ex) {
                // Không bao giờ làm hỏng phản hồi AI dự phòng khi DB nhật ký gặp sự cố.
                log.warn("Không ghi được nhật ký sự cố AI dự phòng ({})", ex.getClass().getSimpleName());
            }
        };
        try {
            auditExecutor.execute(writeTask);
        } catch (RejectedExecutionException ex) {
            log.warn("Bỏ qua ghi nhật ký sự cố AI dự phòng vì hàng đợi ghi nhật ký đang đầy");
        }
    }

    ProviderTarget primary() {
        return primary;
    }

    List<ProviderTarget> fallbacks() {
        return fallbacks;
    }

    int primaryRetries() {
        return primaryRetries;
    }

    Duration totalBudget() {
        return totalBudget;
    }
}
