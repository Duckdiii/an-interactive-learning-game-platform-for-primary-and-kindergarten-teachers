package com.aigameplatform.backend.service.usage;

import dev.langchain4j.model.chat.ChatModel;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/** Gắn đếm số liệu vào mọi bean {@link ChatModel}, kể cả bean thêm sau này. */
// shortcut: chưa đếm embedding (tìm chương trình học, tìm hình); thêm khi chi phí embedding đáng kể.
@Component
public class ChatModelUsagePostProcessor implements BeanPostProcessor {

    // Lấy lười: BeanPostProcessor được tạo trước, inject thẳng sẽ kéo JdbcTemplate lên quá sớm.
    private final ObjectProvider<UsageRecorder> recorder;
    private final Environment environment;

    public ChatModelUsagePostProcessor(ObjectProvider<UsageRecorder> recorder, Environment environment) {
        this.recorder = recorder;
        this.environment = environment;
    }

    @Override
    public Object postProcessAfterInitialization(Object bean, String beanName) {
        if (!(bean instanceof ChatModel model)) {
            return bean;
        }
        return new UsageTrackingChatModel(model, recorder.getIfAvailable(() -> UsageRecorder.NONE),
                price("app.ai.price.input-per-million"), price("app.ai.price.output-per-million"));
    }

    private Double price(String key) {
        String value = environment.getProperty(key, "").strip();
        return value.isEmpty() ? null : Double.valueOf(value);
    }
}
