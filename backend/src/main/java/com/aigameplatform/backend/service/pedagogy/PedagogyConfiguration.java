package com.aigameplatform.backend.service.pedagogy;

import dev.langchain4j.model.chat.ChatModel;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import tools.jackson.databind.json.JsonMapper;

/** Đăng ký bean cho Bộ luật độ tuổi dùng chung, Ngân hàng mẫu cơ chế (Pattern Bank), Planner và Pedagogy Critic. */
@Configuration
public class PedagogyConfiguration {

    @Bean
    AgeProfileCatalog ageProfileCatalog(JsonMapper mapper) {
        return new AgeProfileCatalog(mapper);
    }

    @Bean
    AgeProfileChecker ageProfileChecker(AgeProfileCatalog catalog, JsonMapper mapper) {
        return new AgeProfileChecker(catalog, mapper);
    }

    @Bean
    PatternBank patternBank(JsonMapper mapper) {
        return new PatternBank(mapper);
    }

    @Bean
    GameDesignPlanValidator gameDesignPlanValidator(PatternBank patternBank, AgeProfileChecker ageChecker) {
        return new GameDesignPlanValidator(patternBank, ageChecker);
    }

    @Bean
    GamePlannerService gamePlannerService(
            PatternBank patternBank,
            AgeProfileCatalog ageCatalog,
            AgeProfileChecker ageChecker,
            GameDesignPlanValidator validator) {
        return new GamePlannerService(patternBank, ageCatalog, ageChecker, validator);
    }

    @Bean
    DeterministicPedagogyCritic deterministicPedagogyCritic(AgeProfileChecker ageChecker) {
        return new DeterministicPedagogyCritic(ageChecker);
    }

    @Bean
    @ConditionalOnProperty(name = {
            "app.ai.gemini.game-generation.enabled",
            "app.generation.pedagogy-critic.enabled"
    }, havingValue = "true")
    GeminiPedagogyCritic geminiPedagogyCritic(
            @Qualifier("gameGenerationChatModel") ChatModel model,
            AgeProfileCatalog ageCatalog,
            JsonMapper mapper,
            @Value("${app.ai.gemini.model:gemini-3-flash-preview}") String modelName) {
        return new GeminiPedagogyCritic(model, ageCatalog, mapper, modelName);
    }

    @Bean
    @Primary
    PedagogyCritic pedagogyCritic(
            DeterministicPedagogyCritic deterministic,
            ObjectProvider<GeminiPedagogyCritic> llmCriticProvider) {
        return new CompositePedagogyCritic(deterministic, llmCriticProvider.getIfAvailable());
    }
}
