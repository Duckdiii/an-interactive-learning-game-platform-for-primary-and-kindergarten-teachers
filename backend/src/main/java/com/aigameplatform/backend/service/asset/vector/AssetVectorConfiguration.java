package com.aigameplatform.backend.service.asset.vector;

import dev.langchain4j.model.embedding.EmbeddingModel;
import dev.langchain4j.model.googleai.GoogleAiEmbeddingModel;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Mô hình embedding cho chọn hình, cùng nhà cung cấp và số chiều (768) với RAG chương trình học; chỉ dựng khi bật cờ vector. */
@Configuration
@ConditionalOnProperty(name = "app.assets.vector.enabled", havingValue = "true")
public class AssetVectorConfiguration {

    @Bean(name = "assetEmbeddingModel")
    EmbeddingModel assetEmbeddingModel(@Value("${app.ai.gemini.api-key:}") String apiKey,
                                       @Value("${app.assets.vector.embedding-model:gemini-embedding-001}") String modelName) {
        if (apiKey.isBlank()) throw new IllegalStateException("GEMINI_API_KEY là bắt buộc khi bật app.assets.vector.enabled");
        return GoogleAiEmbeddingModel.builder().apiKey(apiKey).modelName(modelName)
                .taskType(GoogleAiEmbeddingModel.TaskType.SEMANTIC_SIMILARITY).outputDimensionality(768)
                .maxRetries(2).timeout(Duration.ofSeconds(20)).logRequestsAndResponses(false).build();
    }
}
