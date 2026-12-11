package com.aigameplatform.backend.service.curriculum;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import java.io.IOException;
import java.util.Map;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.MutablePropertySources;
import org.springframework.core.env.PropertySource;
import org.springframework.core.env.PropertySourcesPropertyResolver;
import org.springframework.core.io.ClassPathResource;

/**
 * Xác nhận mặc định bật/tắt Gemini và Curriculum-RAG:
 * máy cá nhân/CI (application.yml) mặc định tắt để chạy không cần khóa;
 * profile triển khai thật (application-prod.yml) bật cả Gemini và RAG, bắt buộc GEMINI_API_KEY và
 * CURRICULUM_CONSTRAINTS_APPROVED_SHA256 khi RAG bật, đồng thời vẫn cho phép tắt RAG tường minh nếu DB chưa nạp vector.
 */
class ProdAiAndRagDefaultsTest {

    private static MutablePropertySources loadYaml(String... resources) throws IOException {
        MutablePropertySources sources = new MutablePropertySources();
        YamlPropertySourceLoader loader = new YamlPropertySourceLoader();
        for (String resource : resources) {
            for (PropertySource<?> source : loader.load(resource, new ClassPathResource(resource))) {
                sources.addLast(source);
            }
        }
        return sources;
    }

    @Test
    void localApplicationYmlKeepsGeminiRagAndAutoIngestOffByDefault() throws IOException {
        var resolver = new PropertySourcesPropertyResolver(loadYaml("application.yml"));

        assertThat(resolver.getProperty("app.ai.gemini.game-generation.enabled")).isEqualTo("false");
        assertThat(resolver.getProperty("app.curriculum-rag.enabled")).isEqualTo("false");
        assertThat(resolver.getProperty("app.curriculum-rag.auto-ingest")).isEqualTo("false");
    }

    @Test
    void prodProfileEnablesGeminiAndRagByDefaultAndRequiresGeminiKeyAndApprovedConstraintsSha() throws IOException {
        MutablePropertySources sources = loadYaml("application-prod.yml", "application.yml");
        var resolver = new PropertySourcesPropertyResolver(sources);

        assertThat(resolver.getProperty("app.ai.gemini.game-generation.enabled")).isEqualTo("true");
        assertThat(resolver.getProperty("app.curriculum-rag.enabled")).isEqualTo("true");
        assertThat(resolver.getProperty("app.curriculum-rag.auto-ingest")).isEqualTo("false");
        assertThatThrownBy(() -> resolver.getProperty("app.ai.gemini.api-key"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("GEMINI_API_KEY");
        assertThatThrownBy(() -> resolver.getProperty("app.curriculum-rag.constraints-approved-sha256"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("CURRICULUM_CONSTRAINTS_APPROVED_SHA256");
    }

    @Test
    void prodProfileResolvesRequiredEnvVarsAndAllowsExplicitRagOptOut() throws IOException {
        MutablePropertySources sources = loadYaml("application-prod.yml", "application.yml");
        sources.addFirst(new MapPropertySource("env", Map.of(
                "GEMINI_API_KEY", "fixture-prod-key",
                "CURRICULUM_CONSTRAINTS_APPROVED_SHA256", "b44066d375f2f591800ded3c0fceaf89ef8c1a4992f9bac5e6e28396a19f189a",
                "CURRICULUM_RAG_ENABLED", "false")));
        var resolver = new PropertySourcesPropertyResolver(sources);

        assertThat(resolver.getProperty("app.ai.gemini.api-key")).isEqualTo("fixture-prod-key");
        assertThat(resolver.getProperty("app.ai.gemini.game-generation.enabled")).isEqualTo("true");
        assertThat(resolver.getProperty("app.curriculum-rag.enabled")).isEqualTo("false");
        assertThat(resolver.getProperty("app.curriculum-rag.constraints-approved-sha256"))
                .isEqualTo("b44066d375f2f591800ded3c0fceaf89ef8c1a4992f9bac5e6e28396a19f189a");
    }

    @Test
    void autoIngestRunnerKeepsIngestBeansLazyAndDisambiguatesQueryVsDocumentEmbeddingModels() {
        try (var context = new AnnotationConfigApplicationContext()) {
            context.getEnvironment().getPropertySources().addFirst(new MapPropertySource("test", Map.of(
                    "app.curriculum-rag.enabled", "true",
                    "app.curriculum-rag.auto-ingest", "true")));
            context.registerBean(DataSource.class, () -> mock(DataSource.class));
            context.register(CurriculumRagConfiguration.class);

            // Không có GEMINI_API_KEY nhưng context vẫn refresh được vì curriculumDocumentEmbeddingModel và ingestService giữ @Lazy.
            assertThatCode(context::refresh).doesNotThrowAnyException();
            assertThat(context.getBean(CurriculumAutoIngestRunner.class)).isNotNull();
            assertThat(context.containsBeanDefinition("curriculumQueryEmbeddingModel")).isTrue();
            assertThat(context.containsBeanDefinition("curriculumDocumentEmbeddingModel")).isTrue();
            assertThat(context.containsBeanDefinition("curriculumEmbeddingIngestService")).isTrue();
        }
    }
}
