package com.aigameplatform.backend.service.generation;

import dev.langchain4j.data.image.Image;
import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.Content;
import dev.langchain4j.data.message.ImageContent;
import dev.langchain4j.data.message.SystemMessage;
import dev.langchain4j.data.message.TextContent;
import dev.langchain4j.data.message.UserMessage;
import dev.langchain4j.exception.HttpException;
import dev.langchain4j.model.chat.Capability;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.request.ChatRequestParameters;
import dev.langchain4j.model.chat.request.ResponseFormat;
import dev.langchain4j.model.chat.request.ResponseFormatType;
import dev.langchain4j.model.chat.request.json.JsonRawSchema;
import dev.langchain4j.model.chat.request.json.JsonSchema;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.chat.response.ChatResponseMetadata;
import dev.langchain4j.model.output.FinishReason;
import dev.langchain4j.model.output.TokenUsage;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * LangChain4j {@link ChatModel} dự phòng gọi OpenAI Chat Completions API qua Spring {@link RestClient}
 * (không cần thêm dependency ngoài). Hỗ trợ Structured Outputs ({@code json_schema} / {@code json_object})
 * và đầu vào đa phương thức (ảnh base64/URL). Không bao giờ ghi API key hay payload nhà cung cấp vào log/ngoại lệ.
 */
public class OpenAiFallbackChatModel implements ChatModel {

    private static final String COMPLETIONS_PATH = "/v1/chat/completions";
    private static final String DEFAULT_SCHEMA_NAME = "structured_output";
    private static final Pattern VALID_SCHEMA_NAME = Pattern.compile("^[a-zA-Z0-9_-]{1,64}$");
    private static final Set<String> LOOPBACK_HOSTS = Set.of("localhost", "127.0.0.1", "::1", "[::1]");

    private final RestClient restClient;
    private final String apiKey;
    private final String model;
    private final JsonMapper mapper;

    public OpenAiFallbackChatModel(String baseUrl, String apiKey, String model, long timeoutSeconds, JsonMapper mapper) {
        this(RestClient.builder()
                        .baseUrl(normalizeBaseUrl(baseUrl))
                        .requestFactory(requestFactory(timeoutSeconds)),
                apiKey, model, mapper);
    }

    /** Dùng cho unit test với MockRestServiceServer. */
    OpenAiFallbackChatModel(RestClient.Builder builder, String apiKey, String model, JsonMapper mapper) {
        if (builder == null) throw new IllegalArgumentException("RestClient.Builder must not be null");
        String validatedKey = validateApiKey(apiKey);
        if (model == null || model.isBlank()) throw new IllegalArgumentException("OpenAI fallback model must not be blank");
        this.restClient = builder.build();
        this.apiKey = validatedKey;
        this.model = model.strip();
        this.mapper = mapper != null ? mapper : new JsonMapper();
    }

    private static String validateApiKey(String rawKey) {
        if (rawKey == null || rawKey.isBlank()) {
            throw new IllegalArgumentException("OpenAI fallback API key must not be blank");
        }
        String trimmed = rawKey.strip();
        // Chặn ký tự điều khiển / xuống dòng / khoảng trắng / non-ASCII để tránh HTTP header injection
        // và tránh JDK HttpClient ném IllegalArgumentException chứa nguyên văn API key.
        for (int i = 0; i < trimmed.length(); i++) {
            char c = trimmed.charAt(i);
            if (c <= 0x20 || c >= 0x7F) {
                throw new IllegalArgumentException("OpenAI fallback API key contains invalid header characters");
            }
        }
        return trimmed;
    }

    static String normalizeBaseUrl(String baseUrl) {
        if (baseUrl == null || baseUrl.isBlank()) {
            throw new IllegalArgumentException("OpenAI fallback base URL must not be blank");
        }
        String trimmed = baseUrl.strip();
        URI uri;
        try {
            uri = URI.create(trimmed);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("OpenAI fallback base URL is not a valid URI");
        }
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
        if (host.isBlank()) {
            throw new IllegalArgumentException("OpenAI fallback base URL must include a host");
        }
        if (uri.getRawUserInfo() != null || uri.getRawQuery() != null || uri.getRawFragment() != null) {
            throw new IllegalArgumentException("OpenAI fallback base URL must not contain userinfo, query, or fragment");
        }
        if (!"https".equals(scheme) && !("http".equals(scheme) && LOOPBACK_HOSTS.contains(host))) {
            throw new IllegalArgumentException("OpenAI fallback base URL must use https (http is only allowed for loopback)");
        }
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        // Chấp nhận cả https://api.openai.com và https://api.openai.com/v1 mà không tạo /v1/v1/chat/completions.
        if (trimmed.endsWith("/v1")) {
            trimmed = trimmed.substring(0, trimmed.length() - 3);
        }
        return trimmed;
    }

    private static JdkClientHttpRequestFactory requestFactory(long timeoutSeconds) {
        if (timeoutSeconds <= 0) {
            throw new IllegalArgumentException("OpenAI fallback timeout must be positive");
        }
        Duration timeout = Duration.ofSeconds(timeoutSeconds);
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(timeout).build());
        factory.setReadTimeout(timeout);
        return factory;
    }

    @Override
    public Set<Capability> supportedCapabilities() {
        return Set.of(Capability.RESPONSE_FORMAT_JSON_SCHEMA);
    }

    @Override
    public ChatResponse doChat(ChatRequest request) {
        if (request == null || request.messages() == null || request.messages().isEmpty()) {
            throw new IllegalArgumentException("ChatRequest must contain at least one message");
        }
        Map<String, Object> body = buildRequestBody(request);
        JsonNode response;
        try {
            response = restClient.post()
                    .uri(COMPLETIONS_PATH)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("Authorization", "Bearer " + apiKey)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientResponseException ex) {
            int status = ex.getStatusCode().value();
            // Chỉ giữ mã trạng thái HTTP, tuyệt đối không sao chép body hay message gốc của nhà cung cấp.
            throw new AiServiceUnavailableException(
                    "OpenAI fallback request failed",
                    new HttpException(status, "OpenAI fallback HTTP " + status));
        } catch (RestClientException ex) {
            // Không đính kèm nguyên ngoại lệ Jackson/RestClient vì message có thể chứa một phần payload phản hồi.
            Throwable root = ex;
            for (int depth = 0; depth < 10 && root.getCause() != null; depth++) {
                root = root.getCause();
            }
            throw new AiServiceUnavailableException(
                    "OpenAI fallback request failed (" + root.getClass().getSimpleName() + ")");
        }

        return parseResponse(response);
    }

    private Map<String, Object> buildRequestBody(ChatRequest request) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("messages", toOpenAiMessages(request.messages()));

        ChatRequestParameters params = request.parameters();
        if (params != null) {
            if (params.temperature() != null) {
                body.put("temperature", params.temperature());
            }
            if (params.maxOutputTokens() != null && params.maxOutputTokens() > 0) {
                body.put("max_completion_tokens", params.maxOutputTokens());
            }
            Map<String, Object> responseFormat = toResponseFormat(params.responseFormat());
            if (responseFormat != null) {
                body.put("response_format", responseFormat);
            }
        }
        return body;
    }

    private List<Map<String, Object>> toOpenAiMessages(List<ChatMessage> messages) {
        List<Map<String, Object>> result = new ArrayList<>(messages.size());
        for (ChatMessage message : messages) {
            if (message instanceof SystemMessage sys) {
                result.add(Map.of("role", "system", "content", sys.text() != null ? sys.text() : ""));
            } else if (message instanceof AiMessage ai) {
                result.add(Map.of("role", "assistant", "content", ai.text() != null ? ai.text() : ""));
            } else if (message instanceof UserMessage user) {
                if (user.hasSingleText()) {
                    result.add(Map.of("role", "user", "content", user.singleText()));
                } else {
                    result.add(Map.of("role", "user", "content", toMultimodalParts(user)));
                }
            }
        }
        return result;
    }

    private List<Map<String, Object>> toMultimodalParts(UserMessage user) {
        List<Map<String, Object>> parts = new ArrayList<>();
        boolean hasTextPart = false;
        if (user.contents() != null) {
            for (Content content : user.contents()) {
                if (content instanceof TextContent text && text.text() != null) {
                    parts.add(Map.of("type", "text", "text", text.text()));
                    hasTextPart = true;
                } else if (content instanceof ImageContent img && img.image() != null) {
                    String url = toImageUrl(img.image());
                    if (url != null) {
                        parts.add(Map.of("type", "image_url", "image_url", Map.of("url", url)));
                    }
                }
            }
        }
        // Tương thích với UserMessage.from(promptText, ImageContent...) đang dùng trong GeminiGameContentGenerator
        // và GeminiGeneratedContentReviewer (LangChain4j đặt tham số String đầu vào user.name()).
        if (!hasTextPart && user.name() != null && !user.name().isBlank()) {
            parts.add(0, Map.of("type", "text", "text", user.name()));
        }
        return parts;
    }

    private static String toImageUrl(Image image) {
        if (image.base64Data() != null && !image.base64Data().isBlank()) {
            String mime = image.mimeType() != null && !image.mimeType().isBlank() ? image.mimeType() : "image/png";
            return "data:" + mime + ";base64," + image.base64Data();
        }
        if (image.url() != null) {
            return image.url().toString();
        }
        return null;
    }

    private Map<String, Object> toResponseFormat(ResponseFormat format) {
        if (format == null || format.type() != ResponseFormatType.JSON) {
            return null;
        }
        JsonSchema jsonSchema = format.jsonSchema();
        if (jsonSchema != null && jsonSchema.rootElement() instanceof JsonRawSchema raw
                && raw.schema() != null && !raw.schema().isBlank()) {
            JsonNode schemaNode = mapper.readTree(raw.schema());
            String name = sanitizeSchemaName(jsonSchema.name());
            Map<String, Object> schemaSpec = new LinkedHashMap<>();
            schemaSpec.put("name", name);
            // strict=false để tương thích với các schema hiện có của DSL/CPF có thuộc tính tùy chọn (explanation, asset...).
            schemaSpec.put("strict", false);
            schemaSpec.put("schema", schemaNode);
            return Map.of("type", "json_schema", "json_schema", schemaSpec);
        }
        return Map.of("type", "json_object");
    }

    private static String sanitizeSchemaName(String rawName) {
        if (rawName != null && VALID_SCHEMA_NAME.matcher(rawName).matches()) {
            return rawName;
        }
        return DEFAULT_SCHEMA_NAME;
    }

    private ChatResponse parseResponse(JsonNode response) {
        if (response == null) {
            throw new AiServiceUnavailableException("OpenAI fallback returned null response");
        }
        JsonNode choices = response.path("choices");
        if (!choices.isArray() || choices.isEmpty()) {
            throw new AiServiceUnavailableException("OpenAI fallback returned no choices");
        }
        JsonNode first = choices.get(0);
        String content = first.path("message").path("content").asString(null);
        if (content == null || content.isBlank()) {
            throw new AiServiceUnavailableException("OpenAI fallback returned empty content");
        }
        FinishReason finishReason = mapFinishReason(first.path("finish_reason").asString(null));
        String resolvedModel = response.path("model").asString(model);
        if (resolvedModel == null || resolvedModel.isBlank()) {
            resolvedModel = model;
        }
        return ChatResponse.builder()
                .aiMessage(AiMessage.from(content))
                .metadata(ChatResponseMetadata.builder()
                        .modelName(resolvedModel)
                        .finishReason(finishReason)
                        .tokenUsage(parseUsage(response.path("usage")))
                        .build())
                .build();
    }

    private static TokenUsage parseUsage(JsonNode usage) {
        if (!usage.path("prompt_tokens").isNumber() || !usage.path("completion_tokens").isNumber()) {
            return null;
        }
        return new TokenUsage(usage.path("prompt_tokens").asInt(), usage.path("completion_tokens").asInt());
    }

    private static FinishReason mapFinishReason(String raw) {
        if (raw == null || raw.isBlank()) return FinishReason.OTHER;
        return switch (raw.toLowerCase(Locale.ROOT)) {
            case "stop" -> FinishReason.STOP;
            case "length" -> FinishReason.LENGTH;
            case "content_filter" -> FinishReason.CONTENT_FILTER;
            default -> FinishReason.OTHER;
        };
    }

    String modelName() {
        return model;
    }
}
