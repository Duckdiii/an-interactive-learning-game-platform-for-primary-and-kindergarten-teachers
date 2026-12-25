package com.aigameplatform.backend.service.generation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import dev.langchain4j.data.message.ImageContent;
import dev.langchain4j.data.message.SystemMessage;
import dev.langchain4j.data.message.TextContent;
import dev.langchain4j.data.message.UserMessage;
import dev.langchain4j.exception.HttpException;
import dev.langchain4j.model.chat.Capability;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.request.ChatRequestParameters;
import dev.langchain4j.model.chat.request.ResponseFormat;
import dev.langchain4j.model.chat.request.ResponseFormatType;
import dev.langchain4j.model.chat.request.json.JsonRawSchema;
import dev.langchain4j.model.chat.request.json.JsonSchema;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.output.FinishReason;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;

class OpenAiFallbackChatModelTest {

    private static final JsonMapper MAPPER = new JsonMapper();
    private static final String TEST_API_KEY = "sk-test-fallback-key-12345";

    @Test
    void sendsBearerAuthMessagesJsonSchemaAndParsesResponseWithModelMetadata() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.openai.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenAiFallbackChatModel model = new OpenAiFallbackChatModel(builder, TEST_API_KEY, "gpt-4o-mini", MAPPER);

        server.expect(requestTo("https://api.openai.com/v1/chat/completions"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer " + TEST_API_KEY))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.model").value("gpt-4o-mini"))
                .andExpect(jsonPath("$.temperature").value(0.4))
                .andExpect(jsonPath("$.max_completion_tokens").value(2048))
                .andExpect(jsonPath("$.messages[0].role").value("system"))
                .andExpect(jsonPath("$.messages[0].content").value("System instruction"))
                .andExpect(jsonPath("$.messages[1].role").value("user"))
                .andExpect(jsonPath("$.messages[1].content").value("User prompt"))
                .andExpect(jsonPath("$.response_format.type").value("json_schema"))
                .andExpect(jsonPath("$.response_format.json_schema.name").value("structured_output"))
                .andExpect(jsonPath("$.response_format.json_schema.strict").value(false))
                .andExpect(jsonPath("$.response_format.json_schema.schema.type").value("object"))
                .andRespond(withSuccess("""
                        {
                          "model": "gpt-4o-mini-2024-07-18",
                          "choices": [
                            {
                              "message": {"role": "assistant", "content": "{\\"questions\\":[]}"},
                              "finish_reason": "stop"
                            }
                          ],
                          "usage": {"prompt_tokens": 11, "completion_tokens": 7, "total_tokens": 18}
                        }
                        """, MediaType.APPLICATION_JSON));

        ResponseFormat schemaFormat = ResponseFormat.builder()
                .type(ResponseFormatType.JSON)
                .jsonSchema(JsonSchema.builder()
                        .rootElement(JsonRawSchema.builder()
                                .schema("{\"type\":\"object\",\"properties\":{\"questions\":{\"type\":\"array\"}}}")
                                .build())
                        .build())
                .build();

        ChatResponse response = model.chat(ChatRequest.builder()
                .messages(SystemMessage.from("System instruction"), UserMessage.from("User prompt"))
                .parameters(ChatRequestParameters.builder()
                        .temperature(0.4)
                        .maxOutputTokens(2048)
                        .responseFormat(schemaFormat)
                        .build())
                .build());

        server.verify();
        assertThat(model.supportedCapabilities()).contains(Capability.RESPONSE_FORMAT_JSON_SCHEMA);
        assertThat(response.aiMessage().text()).isEqualTo("{\"questions\":[]}");
        assertThat(response.finishReason()).isEqualTo(FinishReason.STOP);
        assertThat(response.tokenUsage()).isEqualTo(new dev.langchain4j.model.output.TokenUsage(11, 7, 18));
        assertThat(response.metadata().modelName()).isEqualTo("gpt-4o-mini-2024-07-18");
    }

    @Test
    void encodesMultimodalImageContentAsBase64DataUrl() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.openai.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenAiFallbackChatModel model = new OpenAiFallbackChatModel(builder, TEST_API_KEY, "gpt-4o-mini", MAPPER);

        server.expect(requestTo("https://api.openai.com/v1/chat/completions"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(jsonPath("$.messages[0].role").value("user"))
                .andExpect(jsonPath("$.messages[0].content[0].type").value("text"))
                .andExpect(jsonPath("$.messages[0].content[0].text").value("Inspect image"))
                .andExpect(jsonPath("$.messages[0].content[1].type").value("image_url"))
                .andExpect(jsonPath("$.messages[0].content[1].image_url.url").value("data:image/png;base64,iVBORw0KGgo="))
                .andRespond(withSuccess("""
                        {"choices":[{"message":{"content":"{\\"ok\\":true}"},"finish_reason":"length"}]}
                        """, MediaType.APPLICATION_JSON));

        ChatResponse response = model.chat(ChatRequest.builder()
                .messages(UserMessage.from("Inspect image", ImageContent.from("iVBORw0KGgo=", "image/png")))
                .build());

        server.verify();
        assertThat(response.aiMessage().text()).isEqualTo("{\"ok\":true}");
        assertThat(response.finishReason()).isEqualTo(FinishReason.LENGTH);
        assertThat(response.metadata().modelName()).isEqualTo("gpt-4o-mini");
    }

    @Test
    void encodesTextAndImageContentPartsInOrder() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.openai.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenAiFallbackChatModel model = new OpenAiFallbackChatModel(builder, TEST_API_KEY, "gpt-4o-mini", MAPPER);

        server.expect(requestTo("https://api.openai.com/v1/chat/completions"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(jsonPath("$.messages[0].content[0].type").value("text"))
                .andExpect(jsonPath("$.messages[0].content[0].text").value("Describe scene"))
                .andExpect(jsonPath("$.messages[0].content[1].type").value("image_url"))
                .andExpect(jsonPath("$.messages[0].content[1].image_url.url").value("data:image/jpeg;base64,AAAA"))
                .andRespond(withSuccess("""
                        {"choices":[{"message":{"content":"{\\"ok\\":true}"},"finish_reason":"content_filter"}]}
                        """, MediaType.APPLICATION_JSON));

        ChatResponse response = model.chat(ChatRequest.builder()
                .messages(UserMessage.from(TextContent.from("Describe scene"), ImageContent.from("AAAA", "image/jpeg")))
                .build());

        server.verify();
        assertThat(response.finishReason()).isEqualTo(FinishReason.CONTENT_FILTER);
    }

    @Test
    void throwsAiServiceUnavailableWithHttpStatusWithoutLeakingProviderBodyOrApiKey() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.openai.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenAiFallbackChatModel model = new OpenAiFallbackChatModel(builder, TEST_API_KEY, "gpt-4o-mini", MAPPER);

        server.expect(requestTo("https://api.openai.com/v1/chat/completions"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"error\":{\"message\":\"CANARY_OPENAI_ERROR_BODY\"}}"));

        assertThatThrownBy(() -> model.chat(ChatRequest.builder()
                .messages(UserMessage.from("hello"))
                .build()))
                .isInstanceOf(AiServiceUnavailableException.class)
                .hasCauseInstanceOf(HttpException.class)
                .satisfies(ex -> {
                    HttpException http = (HttpException) ex.getCause();
                    assertThat(http.statusCode()).isEqualTo(503);
                    assertThat(ex.getMessage()).doesNotContain("CANARY_OPENAI_ERROR_BODY").doesNotContain(TEST_API_KEY);
                    assertThat(http.getMessage()).doesNotContain("CANARY_OPENAI_ERROR_BODY").doesNotContain(TEST_API_KEY);
                });
        server.verify();
    }

    @Test
    void sanitizesMalformedJsonResponseWithoutLeakingRawPayload() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.openai.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenAiFallbackChatModel model = new OpenAiFallbackChatModel(builder, TEST_API_KEY, "gpt-4o-mini", MAPPER);

        server.expect(requestTo("https://api.openai.com/v1/chat/completions"))
                .andRespond(withSuccess("<html>CANARY_PROXY_HTML_SECRET</html>", MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> model.chat(ChatRequest.builder()
                .messages(UserMessage.from("hello"))
                .build()))
                .isInstanceOf(AiServiceUnavailableException.class)
                .satisfies(ex -> {
                    assertThat(ex.getCause()).isNull();
                    assertThat(ex.getMessage())
                            .doesNotContain("CANARY_PROXY_HTML_SECRET")
                            .doesNotContain(TEST_API_KEY);
                });
        server.verify();
    }

    @Test
    void throwsAiServiceUnavailableWhenResponseHasEmptyContent() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.openai.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        OpenAiFallbackChatModel model = new OpenAiFallbackChatModel(builder, TEST_API_KEY, "gpt-4o-mini", MAPPER);

        server.expect(requestTo("https://api.openai.com/v1/chat/completions"))
                .andRespond(withSuccess("{\"choices\":[{\"message\":{\"content\":\"   \"}}]}", MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> model.chat(ChatRequest.builder()
                .messages(UserMessage.from("hello"))
                .build()))
                .isInstanceOf(AiServiceUnavailableException.class);
        server.verify();
    }

    @Test
    void rejectsApiKeyWithControlCharsWithoutEchoingSecret() {
        String badKey = "sk-secret-canary\r\nX-Injected: true";
        assertThatThrownBy(() -> new OpenAiFallbackChatModel(
                "https://api.openai.com", badKey, "gpt-4o-mini", 10, MAPPER))
                .isInstanceOf(IllegalArgumentException.class)
                .satisfies(ex -> assertThat(ex.getMessage()).doesNotContain("sk-secret-canary"));
    }

    @Test
    void normalizeBaseUrlEnforcesHttpsExceptLoopbackAndStripsTrailingV1() {
        assertThat(OpenAiFallbackChatModel.normalizeBaseUrl("https://api.openai.com/"))
                .isEqualTo("https://api.openai.com");
        assertThat(OpenAiFallbackChatModel.normalizeBaseUrl("https://api.openai.com/v1/"))
                .isEqualTo("https://api.openai.com");
        assertThat(OpenAiFallbackChatModel.normalizeBaseUrl("http://localhost:8089/v1"))
                .isEqualTo("http://localhost:8089");

        assertThatThrownBy(() -> OpenAiFallbackChatModel.normalizeBaseUrl("http://api.openai.com"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> OpenAiFallbackChatModel.normalizeBaseUrl("http://169.254.169.254/latest"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> OpenAiFallbackChatModel.normalizeBaseUrl("https://user:pass@api.openai.com"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
