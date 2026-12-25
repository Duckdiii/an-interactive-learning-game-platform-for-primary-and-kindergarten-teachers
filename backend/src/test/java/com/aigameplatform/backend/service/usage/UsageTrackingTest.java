package com.aigameplatform.backend.service.usage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.anything;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.aigameplatform.backend.entity.enums.ServiceName;
import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.UserMessage;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.chat.listener.ChatModelListener;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.output.TokenUsage;
import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class UsageTrackingTest {

    private record Call(ServiceName service, boolean success, Integer tokens, Double cost) {}

    private final List<Call> calls = new ArrayList<>();
    private final UsageRecorder recorder =
            (service, success, tokens, cost) -> calls.add(new Call(service, success, tokens, cost));
    private final ChatRequest request = ChatRequest.builder().messages(UserMessage.from("hi")).build();
    private final ChatModel answering = new ChatModel() {
        @Override
        public ChatResponse chat(ChatRequest r) {
            return ChatResponse.builder().aiMessage(AiMessage.from("ok"))
                    .tokenUsage(new TokenUsage(1_000, 2_000)).build();
        }
    };

    @Test
    void recordsTokensAndEstimatedCost() {
        new UsageTrackingChatModel(answering, recorder, 1.0, 4.0).chat(request);

        assertThat(calls).containsExactly(new Call(ServiceName.GENERATIVE_AI, true, 3_000, 0.009));
    }

    @Test
    void billsThinkingTokensAsOutput() {
        ChatModel thinking = new ChatModel() {
            @Override
            public ChatResponse chat(ChatRequest r) {
                return ChatResponse.builder().aiMessage(AiMessage.from("ok"))
                        .tokenUsage(new TokenUsage(1_000, 500, 4_500)).build();
            }
        };

        new UsageTrackingChatModel(thinking, recorder, 1.0, 4.0).chat(request);

        assertThat(calls).containsExactly(new Call(ServiceName.GENERATIVE_AI, true, 4_500, 0.015));
    }

    @Test
    void postProcessorWrapsOnlyChatModelsAndReadsPrices() {
        var beans = new StaticListableBeanFactory();
        beans.addBean("usage", recorder);
        var environment = new MockEnvironment()
                .withProperty("app.ai.price.input-per-million", "1")
                .withProperty("app.ai.price.output-per-million", "4");
        var processor = new ChatModelUsagePostProcessor(beans.getBeanProvider(UsageRecorder.class), environment);

        assertThat(processor.postProcessAfterInitialization("plain", "plain")).isEqualTo("plain");
        ((ChatModel) processor.postProcessAfterInitialization(answering, "model")).chat(request);

        assertThat(calls).containsExactly(new Call(ServiceName.GENERATIVE_AI, true, 3_000, 0.009));
    }

    @Test
    void startsWithoutARecorderBean() {
        var processor = new ChatModelUsagePostProcessor(
                new StaticListableBeanFactory().getBeanProvider(UsageRecorder.class), new MockEnvironment());

        var wrapped = (ChatModel) processor.postProcessAfterInitialization(answering, "model");

        assertThat(wrapped.chat(request).aiMessage().text()).isEqualTo("ok");
    }

    @Test
    void exposesTheListenersOfTheWrappedModel() {
        ChatModelListener listener = new ChatModelListener() {};
        ChatModel listened = new ChatModel() {
            @Override
            public List<ChatModelListener> listeners() {
                return List.of(listener);
            }
        };

        assertThat(new UsageTrackingChatModel(listened, recorder, null, null).listeners()).containsExactly(listener);
    }

    @Test
    void databaseFailureDoesNotBreakTheCaller() {
        JdbcTemplate jdbc = org.mockito.Mockito.mock(JdbcTemplate.class, invocation -> {
            throw new DataAccessResourceFailureException("db down");
        });
        var failing = new JdbcUsageRecorder(jdbc, Runnable::run, java.time.Clock.systemUTC());

        org.assertj.core.api.Assertions.assertThatCode(
                () -> failing.record(ServiceName.TTS, true, null, null)).doesNotThrowAnyException();
    }

    @Test
    void leavesCostEmptyWithoutPrices() {
        new UsageTrackingChatModel(answering, recorder, null, null).chat(request);

        assertThat(calls).containsExactly(new Call(ServiceName.GENERATIVE_AI, true, 3_000, null));
    }

    @Test
    void recordsFailureAndRethrows() {
        ChatModel failing = new ChatModel() {
            @Override
            public ChatResponse chat(ChatRequest r) {
                throw new IllegalStateException("boom");
            }
        };

        assertThatThrownBy(() -> new UsageTrackingChatModel(failing, recorder, 1.0, 4.0).chat(request))
                .hasMessage("boom");
        assertThat(calls).containsExactly(new Call(ServiceName.GENERATIVE_AI, false, null, null));
    }

    @Test
    void interceptorCountsSuccessAndHttpFailure() {
        RestClient.Builder builder = RestClient.builder().requestInterceptor(recorder.interceptor(ServiceName.TTS));
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(anything()).andRespond(withSuccess());
        server.expect(anything()).andRespond(withServerError());
        RestClient client = builder.build();

        client.get().uri("http://tts.test/a").retrieve().toBodilessEntity();
        assertThatThrownBy(() -> client.get().uri("http://tts.test/b").retrieve().toBodilessEntity())
                .isInstanceOf(RuntimeException.class);

        assertThat(calls).containsExactly(
                new Call(ServiceName.TTS, true, null, null), new Call(ServiceName.TTS, false, null, null));
    }
}
