package com.aigameplatform.backend.service.usage;

import com.aigameplatform.backend.entity.enums.ServiceName;
import dev.langchain4j.model.chat.Capability;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.chat.listener.ChatModelListener;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.request.ChatRequestParameters;
import dev.langchain4j.model.chat.response.ChatResponse;
import dev.langchain4j.model.output.TokenUsage;
import java.util.List;
import java.util.Set;

/** Đếm một yêu cầu AI (gồm cả các lần thử lại và dự phòng bên trong) cùng token của phản hồi cuối. */
public class UsageTrackingChatModel implements ChatModel {

    private final ChatModel delegate;
    private final UsageRecorder recorder;
    private final Double inputPricePerMillion;
    private final Double outputPricePerMillion;

    UsageTrackingChatModel(ChatModel delegate, UsageRecorder recorder,
            Double inputPricePerMillion, Double outputPricePerMillion) {
        this.delegate = delegate;
        this.recorder = recorder;
        this.inputPricePerMillion = inputPricePerMillion;
        this.outputPricePerMillion = outputPricePerMillion;
    }

    @Override
    public ChatResponse chat(ChatRequest request) {
        ChatResponse response;
        try {
            response = delegate.chat(request);
        } catch (RuntimeException ex) {
            recorder.record(ServiceName.GENERATIVE_AI, false, null, null);
            throw ex;
        }
        TokenUsage usage = response.tokenUsage();
        recorder.record(ServiceName.GENERATIVE_AI, true, usage == null ? null : usage.totalTokenCount(), costOf(usage));
        return response;
    }

    // shortcut: một đơn giá cho mọi model, kể cả model dự phòng; đổi giá khác nhau nhiều thì tính theo tên model.
    private Double costOf(TokenUsage usage) {
        if (usage == null || inputPricePerMillion == null || outputPricePerMillion == null
                || usage.inputTokenCount() == null || usage.outputTokenCount() == null) {
            return null;
        }
        // Gemini tính token suy nghĩ theo giá đầu ra nhưng không gộp vào outputTokenCount, chỉ có trong total.
        int output = usage.totalTokenCount() == null
                ? usage.outputTokenCount() : usage.totalTokenCount() - usage.inputTokenCount();
        return (usage.inputTokenCount() * inputPricePerMillion + output * outputPricePerMillion) / 1_000_000;
    }

    @Override
    public Set<Capability> supportedCapabilities() {
        return delegate.supportedCapabilities();
    }

    @Override
    public List<ChatModelListener> listeners() {
        return delegate.listeners();
    }

    @Override
    public ChatRequestParameters defaultRequestParameters() {
        return delegate.defaultRequestParameters();
    }
}
