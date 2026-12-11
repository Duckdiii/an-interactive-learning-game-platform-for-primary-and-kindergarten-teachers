package com.aigameplatform.backend.service.generation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.entity.enums.AuditResult;
import com.aigameplatform.backend.service.admin.AuditLogService;
import com.aigameplatform.backend.service.generation.FallbackChatModel.ProviderTarget;
import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.UserMessage;
import dev.langchain4j.exception.AuthenticationException;
import dev.langchain4j.exception.HttpException;
import dev.langchain4j.model.chat.Capability;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

class FallbackChatModelTest {

    private static final Duration DEFAULT_BUDGET = Duration.ofSeconds(55);
    private static final ChatRequest SAMPLE_REQUEST = ChatRequest.builder()
            .messages(UserMessage.from("CANARY_TEACHER_TOPIC_SECRET"))
            .build();

    private static ChatResponse okResponse(String text) {
        return ChatResponse.builder().aiMessage(AiMessage.from(text)).build();
    }

    private static ChatModel stubModel(java.util.function.Function<ChatRequest, ChatResponse> handler) {
        return new ChatModel() {
            @Override
            public Set<Capability> supportedCapabilities() {
                return Set.of(Capability.RESPONSE_FORMAT_JSON_SCHEMA);
            }

            @Override
            public ChatResponse doChat(ChatRequest request) {
                return handler.apply(request);
            }
        };
    }

    @Test
    void primarySucceedsOnFirstAttemptWithoutCallingFallbackOrAudit() {
        AtomicInteger primaryCalls = new AtomicInteger();
        AtomicInteger fallbackCalls = new AtomicInteger();
        AuditLogService audit = mock(AuditLogService.class);
        SimpleMeterRegistry metrics = new SimpleMeterRegistry();

        FallbackChatModel model = new FallbackChatModel(
                "game-generation",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    primaryCalls.incrementAndGet();
                    return okResponse("{\"ok\":true}");
                })),
                List.of(new ProviderTarget("openai-fallback", "gpt-4o-mini", stubModel(req -> {
                    fallbackCalls.incrementAndGet();
                    return okResponse("{\"from\":\"fallback\"}");
                }))),
                2, 0, DEFAULT_BUDGET, audit, metrics, Runnable::run, millis -> {}, Clock.systemUTC());

        ChatResponse response = model.chat(SAMPLE_REQUEST);

        assertThat(response.aiMessage().text()).isEqualTo("{\"ok\":true}");
        assertThat(primaryCalls).hasValue(1);
        assertThat(fallbackCalls).hasValue(0);
        assertThat(model.supportedCapabilities()).contains(Capability.RESPONSE_FORMAT_JSON_SCHEMA);
        verify(audit, never()).logActionInNewTransaction(any(), any(), any(), any(), any(), any(), any());
        assertThat(metrics.find("ai.fallback.activations").counter()).isNull();
    }

    @Test
    void primaryRetriesTransientFailureTwiceThenSucceedsWithoutFallback() {
        AtomicInteger primaryCalls = new AtomicInteger();
        AtomicInteger fallbackCalls = new AtomicInteger();
        AtomicInteger sleeps = new AtomicInteger();
        AuditLogService audit = mock(AuditLogService.class);

        FallbackChatModel model = new FallbackChatModel(
                "game-generation",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    int attempt = primaryCalls.incrementAndGet();
                    if (attempt <= 2) {
                        throw new HttpException(503, "Service Unavailable");
                    }
                    return okResponse("{\"recovered\":true}");
                })),
                List.of(new ProviderTarget("openai-fallback", "gpt-4o-mini", stubModel(req -> {
                    fallbackCalls.incrementAndGet();
                    return okResponse("{\"from\":\"fallback\"}");
                }))),
                2, 10, DEFAULT_BUDGET, audit, null, Runnable::run, millis -> sleeps.incrementAndGet(), Clock.systemUTC());

        ChatResponse response = model.chat(SAMPLE_REQUEST);

        assertThat(response.aiMessage().text()).isEqualTo("{\"recovered\":true}");
        assertThat(primaryCalls).hasValue(3);
        assertThat(sleeps).hasValue(2);
        assertThat(fallbackCalls).hasValue(0);
        verify(audit, never()).logActionInNewTransaction(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void primaryExhaustsRetriesThenSwitchesToFallbackAndLogsAuditAndMetric() {
        AtomicInteger primaryCalls = new AtomicInteger();
        AtomicInteger fallbackCalls = new AtomicInteger();
        AuditLogService audit = mock(AuditLogService.class);
        SimpleMeterRegistry metrics = new SimpleMeterRegistry();

        FallbackChatModel model = new FallbackChatModel(
                "game-generation",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    primaryCalls.incrementAndGet();
                    throw new HttpException(429, "Quota exceeded");
                })),
                List.of(new ProviderTarget("gemini-fallback", "gemini-2.5-flash", stubModel(req -> {
                    fallbackCalls.incrementAndGet();
                    return okResponse("{\"from\":\"gemini-fallback\"}");
                }))),
                2, 5, DEFAULT_BUDGET, audit, metrics, Runnable::run, millis -> {}, Clock.systemUTC());

        ChatResponse response = model.chat(SAMPLE_REQUEST);

        assertThat(response.aiMessage().text()).isEqualTo("{\"from\":\"gemini-fallback\"}");
        assertThat(primaryCalls).hasValue(3);
        assertThat(fallbackCalls).hasValue(1);
        assertThat(metrics.counter("ai.fallback.activations",
                "pipeline", "game-generation",
                "from_provider", "gemini",
                "to_provider", "gemini-fallback",
                "outcome", "success").count()).isEqualTo(1.0);

        ArgumentCaptor<String> detailsCaptor = ArgumentCaptor.forClass(String.class);
        verify(audit).logActionInNewTransaction(
                eq("system"), eq("SYSTEM"), isNull(),
                eq(FallbackChatModel.AUDIT_ACTION_FALLBACK), eq(AuditResult.SUCCESS),
                isNull(), detailsCaptor.capture());
        assertThat(detailsCaptor.getValue())
                .contains("pipeline=game-generation")
                .contains("primary=gemini:gemini-3-flash-preview")
                .contains("HttpException HTTP 429")
                .contains("fallback=gemini-fallback:gemini-2.5-flash");
    }

    @Test
    void primaryNonRetryableHttpErrorFailsFastDirectlyToFallback() {
        AtomicInteger primaryCalls = new AtomicInteger();
        AtomicInteger fallbackCalls = new AtomicInteger();

        FallbackChatModel model = new FallbackChatModel(
                "game-generation",
                new ProviderTarget("gemini", "gemini-deprecated-model", stubModel(req -> {
                    primaryCalls.incrementAndGet();
                    throw new HttpException(404, "Model not found");
                })),
                List.of(new ProviderTarget("gemini-fallback", "gemini-2.5-flash", stubModel(req -> {
                    fallbackCalls.incrementAndGet();
                    return okResponse("{\"ok\":true}");
                }))),
                2, 50, DEFAULT_BUDGET, null, null, Runnable::run, millis -> {
                    throw new AssertionError("Should not sleep/retry on HTTP 404");
                }, Clock.systemUTC());

        ChatResponse response = model.chat(SAMPLE_REQUEST);

        assertThat(response.aiMessage().text()).isEqualTo("{\"ok\":true}");
        assertThat(primaryCalls).hasValue(1);
        assertThat(fallbackCalls).hasValue(1);
    }

    @Test
    void nonRetriableExceptionWithoutHttpStatusFailsFastDirectlyToFallback() {
        AtomicInteger primaryCalls = new AtomicInteger();
        AtomicInteger fallbackCalls = new AtomicInteger();

        FallbackChatModel model = new FallbackChatModel(
                "game-generation",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    primaryCalls.incrementAndGet();
                    throw new AuthenticationException("Invalid API key");
                })),
                List.of(new ProviderTarget("openai-fallback", "gpt-4o-mini", stubModel(req -> {
                    fallbackCalls.incrementAndGet();
                    return okResponse("{\"ok\":true}");
                }))),
                2, 50, DEFAULT_BUDGET, null, null, Runnable::run, millis -> {
                    throw new AssertionError("Should not retry on NonRetriableException");
                }, Clock.systemUTC());

        ChatResponse response = model.chat(SAMPLE_REQUEST);

        assertThat(response.aiMessage().text()).isEqualTo("{\"ok\":true}");
        assertThat(primaryCalls).hasValue(1);
        assertThat(fallbackCalls).hasValue(1);
    }

    @Test
    void programmingErrorIllegalArgumentExceptionIsNotRetriedOrFailedOver() {
        AtomicInteger primaryCalls = new AtomicInteger();
        AtomicInteger fallbackCalls = new AtomicInteger();

        FallbackChatModel model = new FallbackChatModel(
                "game-generation",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    primaryCalls.incrementAndGet();
                    throw new IllegalArgumentException("Bad local schema argument");
                })),
                List.of(new ProviderTarget("openai-fallback", "gpt-4o-mini", stubModel(req -> {
                    fallbackCalls.incrementAndGet();
                    return okResponse("{\"ok\":true}");
                }))),
                2, 0, DEFAULT_BUDGET, null, null, Runnable::run, millis -> {}, Clock.systemUTC());

        assertThatThrownBy(() -> model.chat(SAMPLE_REQUEST))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(primaryCalls).hasValue(1);
        assertThat(fallbackCalls).hasValue(0);
    }

    @Test
    void primaryBudgetCutoffSwitchesEarlyToFallbackWhenHalfBudgetConsumed() {
        AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-11T00:00:00Z"));
        Clock fakeClock = new Clock() {
            @Override public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
            @Override public Clock withZone(java.time.ZoneId zone) { return this; }
            @Override public Instant instant() { return now.get(); }
        };
        AtomicInteger primaryCalls = new AtomicInteger();
        AtomicInteger fallbackCalls = new AtomicInteger();

        FallbackChatModel model = new FallbackChatModel(
                "game-generation",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    primaryCalls.incrementAndGet();
                    // Một lần gọi tuyến chính đã ngốn 30s (> nửa ngân sách 55s) -> phải chuyển dự phòng ngay.
                    now.set(now.get().plusSeconds(30));
                    throw new HttpException(504, "Gateway Timeout");
                })),
                List.of(new ProviderTarget("gemini-fallback", "gemini-2.5-flash", stubModel(req -> {
                    fallbackCalls.incrementAndGet();
                    return okResponse("{\"ok\":true}");
                }))),
                2, 100, Duration.ofSeconds(55), null, null, Runnable::run, millis -> {}, fakeClock);

        ChatResponse response = model.chat(SAMPLE_REQUEST);

        assertThat(response.aiMessage().text()).isEqualTo("{\"ok\":true}");
        assertThat(primaryCalls).hasValue(1);
        assertThat(fallbackCalls).hasValue(1);
    }

    @Test
    void interruptedThreadDuringDelegateAbortsWithoutCallingFallback() {
        AtomicInteger fallbackCalls = new AtomicInteger();

        FallbackChatModel model = new FallbackChatModel(
                "game-generation",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    Thread.currentThread().interrupt();
                    throw new RuntimeException("Interrupted while waiting for response");
                })),
                List.of(new ProviderTarget("gemini-fallback", "gemini-2.5-flash", stubModel(req -> {
                    fallbackCalls.incrementAndGet();
                    return okResponse("{\"ok\":true}");
                }))),
                2, 0, DEFAULT_BUDGET, null, null, Runnable::run, millis -> {}, Clock.systemUTC());

        try {
            assertThatThrownBy(() -> model.chat(SAMPLE_REQUEST))
                    .isInstanceOf(AiServiceUnavailableException.class)
                    .satisfies(ex -> assertThat(((AiServiceUnavailableException) ex).isFallbackExhausted()).isTrue());
            assertThat(Thread.currentThread().isInterrupted()).isTrue();
            assertThat(fallbackCalls).hasValue(0);
        } finally {
            Thread.interrupted(); // Dọn cờ interrupt cho các test sau.
        }
    }

    @Test
    void primaryEmptyResponseTreatedAsFailureAndSwitchesToFallback() {
        AtomicInteger primaryCalls = new AtomicInteger();
        AtomicInteger fallbackCalls = new AtomicInteger();

        FallbackChatModel model = new FallbackChatModel(
                "question-regeneration",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    primaryCalls.incrementAndGet();
                    return okResponse("   ");
                })),
                List.of(new ProviderTarget("openai-fallback", "gpt-4o-mini", stubModel(req -> {
                    fallbackCalls.incrementAndGet();
                    return okResponse("{\"question\":\"ok\"}");
                }))),
                1, 0, DEFAULT_BUDGET, null, null, Runnable::run, millis -> {}, Clock.systemUTC());

        ChatResponse response = model.chat(SAMPLE_REQUEST);

        assertThat(response.aiMessage().text()).isEqualTo("{\"question\":\"ok\"}");
        assertThat(primaryCalls).hasValue(2);
        assertThat(fallbackCalls).hasValue(1);
    }

    @Test
    void fallbackChainFallsThroughFromFirstFallbackToSecondFallback() {
        AtomicInteger firstFallbackCalls = new AtomicInteger();
        AtomicInteger secondFallbackCalls = new AtomicInteger();
        AuditLogService audit = mock(AuditLogService.class);

        FallbackChatModel model = new FallbackChatModel(
                "game-generation",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    throw new HttpException(503, "Primary down");
                })),
                List.of(
                        new ProviderTarget("gemini-fallback", "gemini-2.5-flash", stubModel(req -> {
                            firstFallbackCalls.incrementAndGet();
                            throw new HttpException(429, "Gemini quota exhausted");
                        })),
                        new ProviderTarget("openai-fallback", "gpt-4o-mini", stubModel(req -> {
                            secondFallbackCalls.incrementAndGet();
                            return okResponse("{\"from\":\"openai\"}");
                        }))),
                0, 0, DEFAULT_BUDGET, audit, null, Runnable::run, millis -> {}, Clock.systemUTC());

        ChatResponse response = model.chat(SAMPLE_REQUEST);

        assertThat(response.aiMessage().text()).isEqualTo("{\"from\":\"openai\"}");
        assertThat(firstFallbackCalls).hasValue(1);
        assertThat(secondFallbackCalls).hasValue(1);
        verify(audit).logActionInNewTransaction(
                eq("system"), eq("SYSTEM"), isNull(),
                eq(FallbackChatModel.AUDIT_ACTION_FALLBACK), eq(AuditResult.SUCCESS),
                isNull(), any());
    }

    @Test
    void allProvidersFailRecordsFailureAuditSetsFallbackExhaustedAndSanitizesCauseChain() {
        AuditLogService audit = mock(AuditLogService.class);
        SimpleMeterRegistry metrics = new SimpleMeterRegistry();

        FallbackChatModel model = new FallbackChatModel(
                "game-generation",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    throw new HttpException(503, "CANARY_PRIMARY_RAW_BODY");
                })),
                List.of(new ProviderTarget("gemini-fallback", "gemini-2.5-flash", stubModel(req -> {
                    throw new HttpException(502, "CANARY_FALLBACK_RAW_BODY");
                }))),
                1, 0, DEFAULT_BUDGET, audit, metrics, Runnable::run, millis -> {}, Clock.systemUTC());

        assertThatThrownBy(() -> model.chat(SAMPLE_REQUEST))
                .isInstanceOf(AiServiceUnavailableException.class)
                .hasCauseInstanceOf(HttpException.class)
                .satisfies(ex -> {
                    AiServiceUnavailableException unavailable = (AiServiceUnavailableException) ex;
                    assertThat(unavailable.isFallbackExhausted()).isTrue();
                    HttpException http = (HttpException) unavailable.getCause();
                    assertThat(http.statusCode()).isEqualTo(502);
                    assertThat(unavailable.getMessage())
                            .doesNotContain("CANARY_PRIMARY_RAW_BODY")
                            .doesNotContain("CANARY_FALLBACK_RAW_BODY");
                    assertThat(http.getMessage())
                            .doesNotContain("CANARY_PRIMARY_RAW_BODY")
                            .doesNotContain("CANARY_FALLBACK_RAW_BODY");
                });

        verify(audit).logActionInNewTransaction(
                eq("system"), eq("SYSTEM"), isNull(),
                eq(FallbackChatModel.AUDIT_ACTION_FALLBACK), eq(AuditResult.FAILURE),
                isNull(), any());
        assertThat(metrics.counter("ai.fallback.activations",
                "pipeline", "game-generation",
                "from_provider", "gemini",
                "to_provider", "all_failed",
                "outcome", "failure").count()).isEqualTo(1.0);
    }

    @Test
    void auditLogFailureOrQueueRejectionNeverBreaksFallbackResponse() {
        AuditLogService audit = mock(AuditLogService.class);
        when(audit.logActionInNewTransaction(any(), any(), any(), any(), any(), any(), any()))
                .thenThrow(new RuntimeException("DB connection pool exhausted"));

        FallbackChatModel dbFailingModel = new FallbackChatModel(
                "lesson-preparation",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    throw new HttpException(503, "Primary down");
                })),
                List.of(new ProviderTarget("gemini-fallback", "gemini-2.5-flash", stubModel(req ->
                        okResponse("{\"lesson\":\"ok\"}")))),
                0, 0, DEFAULT_BUDGET, audit, null, Runnable::run, millis -> {}, Clock.systemUTC());

        assertThat(dbFailingModel.chat(SAMPLE_REQUEST).aiMessage().text()).isEqualTo("{\"lesson\":\"ok\"}");

        FallbackChatModel queueFullModel = new FallbackChatModel(
                "lesson-preparation",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    throw new HttpException(503, "Primary down");
                })),
                List.of(new ProviderTarget("gemini-fallback", "gemini-2.5-flash", stubModel(req ->
                        okResponse("{\"lesson\":\"ok-2\"}")))),
                0, 0, DEFAULT_BUDGET, audit, null, task -> {
                    throw new RejectedExecutionException("Queue full");
                }, millis -> {}, Clock.systemUTC());

        assertThat(queueFullModel.chat(SAMPLE_REQUEST).aiMessage().text()).isEqualTo("{\"lesson\":\"ok-2\"}");
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void fallbackLogsAndAuditNeverLeakApiKeysOrTeacherOrProviderPayload(CapturedOutput output) {
        AuditLogService audit = mock(AuditLogService.class);

        FallbackChatModel model = new FallbackChatModel(
                "game-generation",
                new ProviderTarget("gemini", "gemini-3-flash-preview", stubModel(req -> {
                    throw new HttpException(503, "CANARY_PROVIDER_BODY_SECRET sk-canary-api-key-999");
                })),
                List.of(new ProviderTarget("openai-fallback", "gpt-4o-mini", stubModel(req ->
                        okResponse("{\"secret\":\"CANARY_OUTPUT_SECRET\"}")))),
                1, 0, DEFAULT_BUDGET, audit, null, Runnable::run, millis -> {}, Clock.systemUTC());

        model.chat(SAMPLE_REQUEST);

        ArgumentCaptor<String> detailsCaptor = ArgumentCaptor.forClass(String.class);
        verify(audit).logActionInNewTransaction(any(), any(), any(), any(), any(), any(), detailsCaptor.capture());

        String allLogs = output.getAll();
        String auditDetails = detailsCaptor.getValue();
        assertThat(allLogs)
                .contains("HttpException HTTP 503")
                .doesNotContain("CANARY_PROVIDER_BODY_SECRET")
                .doesNotContain("sk-canary-api-key-999")
                .doesNotContain("CANARY_TEACHER_TOPIC_SECRET")
                .doesNotContain("CANARY_OUTPUT_SECRET");
        assertThat(auditDetails)
                .contains("HttpException HTTP 503")
                .doesNotContain("CANARY_PROVIDER_BODY_SECRET")
                .doesNotContain("sk-canary-api-key-999")
                .doesNotContain("CANARY_TEACHER_TOPIC_SECRET")
                .doesNotContain("CANARY_OUTPUT_SECRET");
    }
}
