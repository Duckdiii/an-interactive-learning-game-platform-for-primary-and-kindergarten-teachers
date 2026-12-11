package com.aigameplatform.backend.service.generation;

import com.aigameplatform.backend.service.admin.AuditLogService;
import dev.langchain4j.model.chat.Capability;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.googleai.GoogleAiGeminiChatModel;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Duration;
import java.util.Set;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.databind.json.JsonMapper;

/** Creates the Gemini game-generation chat models with NFR-03 retry & fallback chain when enabled. */
@Configuration
@ConditionalOnProperty(name = "app.ai.gemini.game-generation.enabled", havingValue = "true")
public class GeminiChatConfiguration {

    /** Ngân sách tổng dưới giới hạn 60s của SRS D.7 cho sinh game và chuẩn bị bài học. */
    private static final Duration GENERATION_TOTAL_BUDGET = Duration.ofSeconds(55);
    /** Ngân sách tổng dưới ngưỡng 20s của SRS PRM-03 cho sinh lại 1 câu hỏi. */
    private static final Duration QUESTION_REGEN_TOTAL_BUDGET = Duration.ofSeconds(18);

    @Bean
    ChatModel gameGenerationChatModel(
            @Value("${app.ai.gemini.api-key:}") String apiKey,
            @Value("${app.ai.gemini.model:gemini-3-flash-preview}") String modelName,
            @Value("${app.ai.gemini.timeout-seconds:15}") long timeoutSeconds,
            @Value("${app.ai.fallback.enabled:true}") boolean fallbackEnabled,
            @Value("${app.ai.fallback.provider:auto}") String fallbackProvider,
            @Value("${app.ai.fallback.primary-retries:2}") int primaryRetries,
            @Value("${app.ai.fallback.retry-backoff-ms:250}") long retryBackoffMs,
            @Value("${app.ai.fallback.gemini.api-key:}") String fallbackGeminiApiKey,
            @Value("${app.ai.fallback.gemini.model:gemini-2.5-flash}") String fallbackGeminiModel,
            @Value("${app.ai.fallback.openai.base-url:https://api.openai.com}") String openAiBaseUrl,
            @Value("${app.ai.fallback.openai.api-key:}") String openAiApiKey,
            @Value("${app.ai.fallback.openai.model:gpt-4o-mini}") String openAiModel,
            @Value("${app.ai.fallback.openai.timeout-seconds:15}") long openAiTimeoutSeconds,
            ObjectProvider<AuditLogService> auditLogService,
            ObjectProvider<MeterRegistry> meterRegistry,
            ObjectProvider<JsonMapper> jsonMapper) {
        if (timeoutSeconds <= 0) {
            throw new IllegalArgumentException("Game generation timeout must be positive");
        }
        Duration timeout = Duration.ofSeconds(timeoutSeconds);
        ChatModel primary = modelBuilder(apiKey, modelName).timeout(timeout).build();
        var settings = new AiFallbackChainBuilder.Settings(
                fallbackEnabled, fallbackProvider, primaryRetries, retryBackoffMs,
                fallbackGeminiApiKey, fallbackGeminiModel,
                openAiBaseUrl, openAiApiKey, openAiModel, openAiTimeoutSeconds);
        return AiFallbackChainBuilder.wrap(
                "game-generation", apiKey, modelName, primary, timeout, GENERATION_TOTAL_BUDGET, settings,
                auditLogService.getIfAvailable(), meterRegistry.getIfAvailable(),
                jsonMapper.getIfAvailable(JsonMapper::new));
    }

    @Bean
    ChatModel questionRegenerationChatModel(
            @Value("${app.ai.gemini.api-key:}") String apiKey,
            @Value("${app.ai.gemini.model:gemini-3-flash-preview}") String modelName,
            @Value("${app.ai.gemini.question-regeneration.timeout-seconds:5}") long timeoutSeconds,
            @Value("${app.ai.fallback.enabled:true}") boolean fallbackEnabled,
            @Value("${app.ai.fallback.provider:auto}") String fallbackProvider,
            @Value("${app.ai.fallback.primary-retries:2}") int primaryRetries,
            @Value("${app.ai.fallback.retry-backoff-ms:250}") long retryBackoffMs,
            @Value("${app.ai.fallback.gemini.api-key:}") String fallbackGeminiApiKey,
            @Value("${app.ai.fallback.gemini.model:gemini-2.5-flash}") String fallbackGeminiModel,
            @Value("${app.ai.fallback.openai.base-url:https://api.openai.com}") String openAiBaseUrl,
            @Value("${app.ai.fallback.openai.api-key:}") String openAiApiKey,
            @Value("${app.ai.fallback.openai.model:gpt-4o-mini}") String openAiModel,
            @Value("${app.ai.fallback.openai.timeout-seconds:15}") long openAiTimeoutSeconds,
            ObjectProvider<AuditLogService> auditLogService,
            ObjectProvider<MeterRegistry> meterRegistry,
            ObjectProvider<JsonMapper> jsonMapper) {
        if (timeoutSeconds <= 0) {
            throw new IllegalArgumentException("Question regeneration timeout must be positive");
        }
        Duration timeout = Duration.ofSeconds(timeoutSeconds);
        ChatModel primary = modelBuilder(apiKey, modelName).timeout(timeout).build();
        // Sinh lại 1 câu cần phản hồi nhanh (< 20s theo PRM-03): giới hạn tối đa 1 lần thử lại tuyến chính trước khi chuyển dự phòng.
        int regenPrimaryRetries = Math.min(primaryRetries, 1);
        var settings = new AiFallbackChainBuilder.Settings(
                fallbackEnabled, fallbackProvider, regenPrimaryRetries, retryBackoffMs,
                fallbackGeminiApiKey, fallbackGeminiModel,
                openAiBaseUrl, openAiApiKey, openAiModel, openAiTimeoutSeconds);
        return AiFallbackChainBuilder.wrap(
                "question-regeneration", apiKey, modelName, primary, timeout, QUESTION_REGEN_TOTAL_BUDGET, settings,
                auditLogService.getIfAvailable(), meterRegistry.getIfAvailable(),
                jsonMapper.getIfAvailable(JsonMapper::new));
    }

    @Bean
    @Qualifier("lessonPreparationChatModel")
    ChatModel lessonPreparationChatModel(
            @Value("${app.ai.gemini.api-key:}") String apiKey,
            @Value("${app.ai.gemini.model:gemini-3-flash-preview}") String modelName,
            @Value("${app.ai.gemini.lesson-preparation.timeout-seconds:20}") long timeoutSeconds,
            @Value("${app.ai.fallback.enabled:true}") boolean fallbackEnabled,
            @Value("${app.ai.fallback.provider:auto}") String fallbackProvider,
            @Value("${app.ai.fallback.primary-retries:2}") int primaryRetries,
            @Value("${app.ai.fallback.retry-backoff-ms:250}") long retryBackoffMs,
            @Value("${app.ai.fallback.gemini.api-key:}") String fallbackGeminiApiKey,
            @Value("${app.ai.fallback.gemini.model:gemini-2.5-flash}") String fallbackGeminiModel,
            @Value("${app.ai.fallback.openai.base-url:https://api.openai.com}") String openAiBaseUrl,
            @Value("${app.ai.fallback.openai.api-key:}") String openAiApiKey,
            @Value("${app.ai.fallback.openai.model:gpt-4o-mini}") String openAiModel,
            @Value("${app.ai.fallback.openai.timeout-seconds:15}") long openAiTimeoutSeconds,
            ObjectProvider<AuditLogService> auditLogService,
            ObjectProvider<MeterRegistry> meterRegistry,
            ObjectProvider<JsonMapper> jsonMapper) {
        if (timeoutSeconds <= 0) throw new IllegalArgumentException("Lesson preparation timeout must be positive");
        Duration timeout = Duration.ofSeconds(timeoutSeconds);
        ChatModel primary = modelBuilder(apiKey, modelName).timeout(timeout).build();
        var settings = new AiFallbackChainBuilder.Settings(
                fallbackEnabled, fallbackProvider, primaryRetries, retryBackoffMs,
                fallbackGeminiApiKey, fallbackGeminiModel,
                openAiBaseUrl, openAiApiKey, openAiModel, openAiTimeoutSeconds);
        return AiFallbackChainBuilder.wrap(
                "lesson-preparation", apiKey, modelName, primary, timeout, GENERATION_TOTAL_BUDGET, settings,
                auditLogService.getIfAvailable(), meterRegistry.getIfAvailable(),
                jsonMapper.getIfAvailable(JsonMapper::new));
    }

    private static GoogleAiGeminiChatModel.GoogleAiGeminiChatModelBuilder modelBuilder(String apiKey, String modelName) {
        if (apiKey.isBlank()) {
            throw new IllegalStateException("GEMINI_API_KEY is required when Gemini game generation is enabled");
        }
        return GoogleAiGeminiChatModel.builder().apiKey(apiKey).modelName(modelName)
                .supportedCapabilities(Set.of(Capability.RESPONSE_FORMAT_JSON_SCHEMA))
                .maxRetries(0).logRequestsAndResponses(false);
    }

    @Bean
    GeneratedContentReviewer generatedContentReviewer(
            @Qualifier("gameGenerationChatModel") ChatModel gameGenerationChatModel,
            JsonMapper mapper,
            @Value("${app.ai.gemini.model:gemini-3-flash-preview}") String modelName,
            com.aigameplatform.backend.service.validation.rule.OddOneOutRule oddOneOutRule,
            com.aigameplatform.backend.service.media.NotoEmojiCatalog notoCatalog) {
        return new GeminiGeneratedContentReviewer(gameGenerationChatModel, mapper, modelName, oddOneOutRule, notoCatalog);
    }
}
