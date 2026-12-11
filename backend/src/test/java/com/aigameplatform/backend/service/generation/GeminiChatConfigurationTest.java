package com.aigameplatform.backend.service.generation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import com.aigameplatform.backend.service.admin.AuditLogService;
import dev.langchain4j.model.chat.ChatModel;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.support.StaticApplicationContext;
import tools.jackson.databind.json.JsonMapper;

class GeminiChatConfigurationTest {

    private static final JsonMapper MAPPER = new JsonMapper();
    private static final Duration BUDGET = Duration.ofSeconds(55);

    @Test
    void autoModeBuildsGeminiAndOpenAiFallbacksWhenBothConfigured() {
        ChatModel primary = mock(ChatModel.class);
        var settings = new AiFallbackChainBuilder.Settings(
                true, "auto", 2, 250,
                "", "gemini-2.5-flash",
                "https://api.openai.com", "sk-openai-fixture", "gpt-4o-mini", 15);

        ChatModel wrapped = AiFallbackChainBuilder.wrap(
                "game-generation", "gemini-primary-key", "gemini-3-flash-preview",
                primary, Duration.ofSeconds(15), BUDGET, settings, null, null, MAPPER);

        assertThat(wrapped).isInstanceOf(FallbackChatModel.class);
        FallbackChatModel fallback = (FallbackChatModel) wrapped;
        assertThat(fallback.primary().modelName()).isEqualTo("gemini-3-flash-preview");
        assertThat(fallback.primaryRetries()).isEqualTo(2);
        assertThat(fallback.totalBudget()).isEqualTo(BUDGET);
        assertThat(fallback.fallbacks())
                .extracting(t -> t.provider() + ":" + t.modelName())
                .containsExactly("gemini-fallback:gemini-2.5-flash", "openai-fallback:gpt-4o-mini");
    }

    @Test
    void autoModeSkipsGeminiFallbackWhenModelAndKeyMatchPrimary() {
        ChatModel primary = mock(ChatModel.class);
        var settings = new AiFallbackChainBuilder.Settings(
                true, "auto", 2, 250,
                "gemini-primary-key", "gemini-2.5-flash",
                "https://api.openai.com", "sk-openai-fixture", "gpt-4o-mini", 15);

        ChatModel wrapped = AiFallbackChainBuilder.wrap(
                "game-generation", "gemini-primary-key", "gemini-2.5-flash",
                primary, Duration.ofSeconds(15), BUDGET, settings, null, null, MAPPER);

        assertThat(wrapped).isInstanceOf(FallbackChatModel.class);
        FallbackChatModel fallback = (FallbackChatModel) wrapped;
        assertThat(fallback.fallbacks())
                .extracting(t -> t.provider() + ":" + t.modelName())
                .containsExactly("openai-fallback:gpt-4o-mini");
    }

    @Test
    void autoModeIncludesGeminiFallbackWhenModelMatchesButBackupApiKeyDiffers() {
        ChatModel primary = mock(ChatModel.class);
        var settings = new AiFallbackChainBuilder.Settings(
                true, "auto", 2, 250,
                "gemini-backup-key", "gemini-2.5-flash",
                "https://api.openai.com", "", "gpt-4o-mini", 15);

        ChatModel wrapped = AiFallbackChainBuilder.wrap(
                "game-generation", "gemini-primary-key", "gemini-2.5-flash",
                primary, Duration.ofSeconds(15), BUDGET, settings, null, null, MAPPER);

        assertThat(wrapped).isInstanceOf(FallbackChatModel.class);
        FallbackChatModel fallback = (FallbackChatModel) wrapped;
        assertThat(fallback.fallbacks())
                .extracting(t -> t.provider() + ":" + t.modelName())
                .containsExactly("gemini-fallback:gemini-2.5-flash");
    }

    @Test
    void openaiOnlyModeBuildsOnlyOpenAiFallback() {
        ChatModel primary = mock(ChatModel.class);
        var settings = new AiFallbackChainBuilder.Settings(
                true, "openai", 2, 100,
                "", "gemini-2.5-flash",
                "https://api.openai.com", "sk-openai-fixture", "gpt-4o-mini", 15);

        ChatModel wrapped = AiFallbackChainBuilder.wrap(
                "game-generation", "gemini-primary-key", "gemini-3-flash-preview",
                primary, Duration.ofSeconds(15), BUDGET, settings, null, null, MAPPER);

        assertThat(wrapped).isInstanceOf(FallbackChatModel.class);
        FallbackChatModel fallback = (FallbackChatModel) wrapped;
        assertThat(fallback.fallbacks())
                .extracting(t -> t.provider() + ":" + t.modelName())
                .containsExactly("openai-fallback:gpt-4o-mini");
    }

    @Test
    void disabledOrNoneProviderReturnsRawPrimaryChatModel() {
        ChatModel primary = mock(ChatModel.class);
        var disabled = new AiFallbackChainBuilder.Settings(
                false, "auto", 2, 250,
                "", "gemini-2.5-flash",
                "https://api.openai.com", "sk-openai-fixture", "gpt-4o-mini", 15);
        assertThat(AiFallbackChainBuilder.wrap(
                "game-generation", "gemini-primary-key", "gemini-3-flash-preview",
                primary, Duration.ofSeconds(15), BUDGET, disabled, null, null, MAPPER))
                .isSameAs(primary);

        var none = new AiFallbackChainBuilder.Settings(
                true, "none", 2, 250,
                "", "gemini-2.5-flash",
                "https://api.openai.com", "sk-openai-fixture", "gpt-4o-mini", 15);
        assertThat(AiFallbackChainBuilder.wrap(
                "game-generation", "gemini-primary-key", "gemini-3-flash-preview",
                primary, Duration.ofSeconds(15), BUDGET, none, null, null, MAPPER))
                .isSameAs(primary);
    }

    @Test
    void rejectsUnsupportedFallbackProviderName() {
        ChatModel primary = mock(ChatModel.class);
        var settings = new AiFallbackChainBuilder.Settings(
                true, "unknown-provider", 2, 250,
                "", "gemini-2.5-flash",
                "https://api.openai.com", "", "gpt-4o-mini", 15);

        assertThatThrownBy(() -> AiFallbackChainBuilder.wrap(
                "game-generation", "gemini-primary-key", "gemini-3-flash-preview",
                primary, Duration.ofSeconds(15), BUDGET, settings, null, null, MAPPER))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("app.ai.fallback.provider");
    }

    @Test
    void questionRegenerationBeanClampsPrimaryRetriesAndTotalBudgetWithinPrm03() {
        try (StaticApplicationContext ctx = new StaticApplicationContext()) {
            ctx.refresh();
            ObjectProvider<AuditLogService> auditProvider = ctx.getBeanProvider(AuditLogService.class);
            ObjectProvider<MeterRegistry> meterProvider = ctx.getBeanProvider(MeterRegistry.class);
            ObjectProvider<JsonMapper> mapperProvider = ctx.getBeanProvider(JsonMapper.class);

            GeminiChatConfiguration config = new GeminiChatConfiguration();
            ChatModel regenModel = config.questionRegenerationChatModel(
                    "gemini-key-fixture", "gemini-3-flash-preview", 5,
                    true, "auto", 2, 250,
                    "", "gemini-2.5-flash",
                    "https://api.openai.com", "", "gpt-4o-mini", 15,
                    auditProvider, meterProvider, mapperProvider);

            assertThat(regenModel).isInstanceOf(FallbackChatModel.class);
            FallbackChatModel wrapped = (FallbackChatModel) regenModel;
            assertThat(wrapped.primaryRetries()).isEqualTo(1);
            assertThat(wrapped.totalBudget()).isEqualTo(Duration.ofSeconds(18));
            assertThat(wrapped.fallbacks())
                    .extracting(t -> t.provider() + ":" + t.modelName())
                    .containsExactly("gemini-fallback:gemini-2.5-flash");
        }
    }
}
