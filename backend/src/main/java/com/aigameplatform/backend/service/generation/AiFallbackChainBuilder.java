package com.aigameplatform.backend.service.generation;

import com.aigameplatform.backend.service.admin.AuditLogService;
import com.aigameplatform.backend.service.generation.FallbackChatModel.ProviderTarget;
import dev.langchain4j.model.chat.Capability;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.googleai.GoogleAiGeminiChatModel;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.Executor;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import lombok.extern.slf4j.Slf4j;
import tools.jackson.databind.json.JsonMapper;

/**
 * Dựng {@link ChatModel} có cơ chế tự thử lại và chuyển sang tuyến AI dự phòng (NFR-03) từ cấu hình {@code app.ai.fallback.*}.
 * Hỗ trợ chế độ {@code auto} (Gemini dự phòng -> OpenAI nếu cấp key riêng), {@code gemini}, {@code openai}, và {@code none}.
 */
@Slf4j
public final class AiFallbackChainBuilder {

    /**
     * Executor riêng giới hạn 1 luồng daemon + hàng đợi 32 mục để ghi {@code audit_logs} bất đồng bộ khi chuyển tuyến AI,
     * tránh chiếm pool HikariCP (5 kết nối) và tránh làm chậm phản hồi AI đã thành công.
     */
    private static final Executor ASYNC_AUDIT_EXECUTOR = createAuditExecutor();

    private static Executor createAuditExecutor() {
        ThreadPoolExecutor executor = new ThreadPoolExecutor(
                0, 1, 30L, TimeUnit.SECONDS,
                new ArrayBlockingQueue<>(32),
                runnable -> {
                    Thread thread = new Thread(runnable, "ai-fallback-audit");
                    thread.setDaemon(true);
                    return thread;
                },
                new ThreadPoolExecutor.AbortPolicy());
        return executor;
    }

    public record Settings(
            boolean enabled,
            String provider,
            int primaryRetries,
            long retryBackoffMs,
            String fallbackGeminiApiKey,
            String fallbackGeminiModel,
            String openAiBaseUrl,
            String openAiApiKey,
            String openAiModel,
            long openAiTimeoutSeconds) {
        public Settings {
            if (primaryRetries < 0) {
                throw new IllegalArgumentException("app.ai.fallback.primary-retries must be >= 0");
            }
            if (retryBackoffMs < 0) {
                throw new IllegalArgumentException("app.ai.fallback.retry-backoff-ms must be >= 0");
            }
            if (openAiTimeoutSeconds <= 0) {
                throw new IllegalArgumentException("app.ai.fallback.openai.timeout-seconds must be positive");
            }
        }
    }

    private AiFallbackChainBuilder() {}

    public static ChatModel wrap(
            String pipelineName,
            String primaryApiKey,
            String primaryModelName,
            ChatModel primaryModel,
            Duration pipelineTimeout,
            Duration totalBudget,
            Settings settings,
            AuditLogService auditLogService,
            MeterRegistry meterRegistry,
            JsonMapper mapper) {
        if (!settings.enabled()) {
            return primaryModel;
        }
        String mode = settings.provider() == null ? "auto" : settings.provider().strip().toLowerCase(Locale.ROOT);
        if ("none".equals(mode)) {
            return primaryModel;
        }
        if (!"auto".equals(mode) && !"gemini".equals(mode) && !"openai".equals(mode)) {
            throw new IllegalArgumentException(
                    "Unsupported app.ai.fallback.provider: '" + settings.provider() + "' (expected auto, gemini, openai, or none)");
        }

        List<ProviderTarget> fallbacks = new ArrayList<>();
        if ("auto".equals(mode) || "gemini".equals(mode)) {
            addGeminiFallbackIfDistinct(fallbacks, primaryApiKey, primaryModelName, pipelineTimeout, settings);
        }
        if ("auto".equals(mode) || "openai".equals(mode)) {
            addOpenAiFallbackIfConfigured(fallbacks, pipelineTimeout, settings, mapper);
        }

        if (fallbacks.isEmpty() && settings.primaryRetries() == 0) {
            return primaryModel;
        }

        if (fallbacks.isEmpty()) {
            log.info("Tuyến AI [pipeline={}] chỉ bật thử lại tối đa {} lần trên Gemini chính (chưa cấu hình provider dự phòng khác).",
                    pipelineName, settings.primaryRetries());
        } else {
            List<String> summary = fallbacks.stream()
                    .map(t -> t.provider() + ":" + t.modelName())
                    .toList();
            log.info("Đã kích hoạt AI dự phòng [pipeline={}, primary=gemini:{}, primaryRetries={}, totalBudget={}s, fallbacks={}]",
                    pipelineName, primaryModelName, settings.primaryRetries(), totalBudget.toSeconds(), summary);
        }

        return new FallbackChatModel(
                pipelineName,
                new ProviderTarget("gemini", primaryModelName, primaryModel),
                fallbacks,
                settings.primaryRetries(),
                settings.retryBackoffMs(),
                totalBudget,
                auditLogService,
                meterRegistry,
                ASYNC_AUDIT_EXECUTOR);
    }

    private static void addGeminiFallbackIfDistinct(
            List<ProviderTarget> fallbacks,
            String primaryApiKey,
            String primaryModelName,
            Duration pipelineTimeout,
            Settings settings) {
        String fbModel = settings.fallbackGeminiModel() == null ? "" : settings.fallbackGeminiModel().strip();
        if (fbModel.isBlank()) return;

        String fbKey = settings.fallbackGeminiApiKey() != null && !settings.fallbackGeminiApiKey().isBlank()
                ? settings.fallbackGeminiApiKey().strip()
                : (primaryApiKey != null ? primaryApiKey.strip() : "");
        if (fbKey.isBlank()) return;

        boolean sameKey = fbKey.equals(primaryApiKey != null ? primaryApiKey.strip() : "");
        boolean sameModel = fbModel.equalsIgnoreCase(primaryModelName != null ? primaryModelName.strip() : "");
        if (sameKey && sameModel) {
            return;
        }

        ChatModel geminiFallback = GoogleAiGeminiChatModel.builder()
                .apiKey(fbKey)
                .modelName(fbModel)
                .supportedCapabilities(Set.of(Capability.RESPONSE_FORMAT_JSON_SCHEMA))
                .maxRetries(0)
                .timeout(pipelineTimeout)
                .logRequestsAndResponses(false)
                .build();
        fallbacks.add(new ProviderTarget("gemini-fallback", fbModel, geminiFallback));
    }

    private static void addOpenAiFallbackIfConfigured(
            List<ProviderTarget> fallbacks,
            Duration pipelineTimeout,
            Settings settings,
            JsonMapper mapper) {
        String openAiKey = settings.openAiApiKey() == null ? "" : settings.openAiApiKey().strip();
        String openAiModel = settings.openAiModel() == null ? "" : settings.openAiModel().strip();
        String openAiBaseUrl = settings.openAiBaseUrl() == null ? "" : settings.openAiBaseUrl().strip();
        if (openAiKey.isBlank() || openAiModel.isBlank() || openAiBaseUrl.isBlank()) {
            return;
        }
        long effectiveTimeoutSeconds = Math.max(1L,
                Math.min(settings.openAiTimeoutSeconds(), pipelineTimeout.toSeconds()));
        ChatModel openAiFallback = new OpenAiFallbackChatModel(
                openAiBaseUrl, openAiKey, openAiModel, effectiveTimeoutSeconds, mapper);
        fallbacks.add(new ProviderTarget("openai-fallback", openAiModel, openAiFallback));
    }
}
