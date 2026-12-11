package com.aigameplatform.backend.service.curriculum;

import dev.langchain4j.data.segment.TextSegment;
import dev.langchain4j.model.embedding.EmbeddingModel;
import dev.langchain4j.model.googleai.GoogleAiEmbeddingModel;
import dev.langchain4j.model.chat.Capability;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.googleai.GoogleAiGeminiChatModel;
import dev.langchain4j.store.embedding.EmbeddingStore;
import dev.langchain4j.store.embedding.pgvector.PgVectorEmbeddingStore;
import java.io.IOException;
import java.time.Duration;
import java.util.List;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.beans.factory.ObjectProvider;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;

/** Spring wiring for explicitly published curriculum datasets and their shared PostgreSQL store. */
@Configuration
@ConditionalOnProperty(name = "app.curriculum-rag.enabled", havingValue = "true")
public class CurriculumRagConfiguration {

    @Bean
    @ConditionalOnMissingBean(MeterRegistry.class)
    MeterRegistry curriculumMeterRegistry() { return new SimpleMeterRegistry(); }

    @Bean
    CurriculumMetrics curriculumMetrics(MeterRegistry registry) { return new CurriculumMetrics(registry); }

    @Bean(name = "mathGradeOneCurriculumDataset")
    CurriculumDataset curriculumDataset() throws IOException {
        return CurriculumDataset.loadDefault();
    }

    @Bean
    CurriculumCatalog curriculumCatalog() throws IOException {
        return new CurriculumCatalog(CurriculumDataset.loadPackaged(),
                java.util.EnumSet.copyOf(java.util.List.of(com.aigameplatform.backend.entity.enums.GameType.dslTypes())));
    }

    @Bean
    com.aigameplatform.backend.service.generation.PilotQuizContentVerifier pilotQuizContentVerifier(
            @Qualifier("mathGradeOneCurriculumDataset") CurriculumDataset dataset,
            @Value("${app.curriculum-rag.constraints-approved-sha256:}") String approvedSha) throws IOException {
        return new com.aigameplatform.backend.service.generation.PilotQuizContentVerifier(
                CurriculumConstraints.load(dataset), approvedSha);
    }

    @Bean
    @Lazy
    EmbeddingModel curriculumQueryEmbeddingModel(
            @Value("${app.ai.gemini.api-key:}") String apiKey,
            @Value("${app.curriculum-rag.embedding-model:gemini-embedding-001}") String modelName,
            CurriculumMetrics metrics) {
        if (apiKey.isBlank()) {
            throw new IllegalStateException("GEMINI_API_KEY is required when curriculum RAG is enabled");
        }
        if (!"gemini-embedding-001".equals(modelName)) {
            throw new IllegalStateException("Curriculum embeddings require gemini-embedding-001 with 768 dimensions");
        }
        var delegate = GoogleAiEmbeddingModel.builder().apiKey(apiKey).modelName(modelName)
                .taskType(GoogleAiEmbeddingModel.TaskType.RETRIEVAL_QUERY)
                .outputDimensionality(CurriculumEmbeddingContract.DIMENSION).maxRetries(2)
                .timeout(Duration.ofSeconds(30)).logRequestsAndResponses(false).build();
        return new EmbeddingModel() {
            @Override public dev.langchain4j.model.output.Response<java.util.List<dev.langchain4j.data.embedding.Embedding>> embedAll(
                    java.util.List<TextSegment> segments) {
                return metrics.measure(CurriculumMetrics.Stage.QUERY_EMBEDDING, null,
                        null, () -> delegate.embedAll(segments),
                        r -> CurriculumMetrics.Outcome.SUCCESS);
            }
        };
    }

    @Bean
    @Lazy
    ChatModel curriculumSemanticVerifierChatModel(
            @Value("${app.ai.gemini.api-key:}") String apiKey,
            @Value("${app.ai.gemini.model:gemini-2.5-flash}") String modelName,
            @Value("${app.ai.fallback.enabled:true}") boolean fallbackEnabled,
            @Value("${app.ai.fallback.provider:auto}") String fallbackProvider,
            @Value("${app.ai.fallback.primary-retries:2}") int primaryRetries,
            @Value("${app.ai.fallback.retry-backoff-ms:250}") long retryBackoffMs,
            @Value("${app.ai.fallback.gemini.api-key:}") String fallbackGeminiApiKey,
            @Value("${app.ai.fallback.gemini.model:gemini-2.5-flash}") String fallbackGeminiModel,
            @Value("${app.ai.fallback.openai.base-url:https://api.openai.com}") String openAiBaseUrl,
            @Value("${app.ai.fallback.openai.api-key:}") String openAiApiKey,
            @Value("${app.ai.fallback.openai.model:gpt-4o-mini}") String openAiModel,
            @Value("${app.ai.fallback.openai.timeout-seconds:25}") long openAiTimeoutSeconds,
            ObjectProvider<com.aigameplatform.backend.service.admin.AuditLogService> auditLogService,
            ObjectProvider<MeterRegistry> meterRegistry,
            ObjectProvider<tools.jackson.databind.json.JsonMapper> jsonMapper) {
        if (apiKey.isBlank()) throw new IllegalStateException("GEMINI_API_KEY is required for semantic curriculum verification");
        Duration timeout = Duration.ofSeconds(30);
        ChatModel primary = GoogleAiGeminiChatModel.builder().apiKey(apiKey).modelName(modelName)
                .supportedCapabilities(java.util.Set.of(Capability.RESPONSE_FORMAT_JSON_SCHEMA))
                .maxRetries(0).timeout(timeout).logRequestsAndResponses(false).build();
        var settings = new com.aigameplatform.backend.service.generation.AiFallbackChainBuilder.Settings(
                fallbackEnabled, fallbackProvider, primaryRetries, retryBackoffMs,
                fallbackGeminiApiKey, fallbackGeminiModel,
                openAiBaseUrl, openAiApiKey, openAiModel, openAiTimeoutSeconds);
        return com.aigameplatform.backend.service.generation.AiFallbackChainBuilder.wrap(
                "curriculum-semantic-verifier", apiKey, modelName, primary, timeout, Duration.ofSeconds(55), settings,
                auditLogService.getIfAvailable(), meterRegistry.getIfAvailable(),
                jsonMapper.getIfAvailable(tools.jackson.databind.json.JsonMapper::new));
    }

    @Bean
    @Lazy
    SemanticCurriculumEvidenceVerifier semanticCurriculumEvidenceVerifier(
            @Qualifier("curriculumSemanticVerifierChatModel") ChatModel model,
            tools.jackson.databind.json.JsonMapper mapper,
            @Value("${app.ai.gemini.model:gemini-2.5-flash}") String modelName) {
        return new GeminiSemanticCurriculumEvidenceVerifier(model, mapper, modelName);
    }

    @Bean
    @Lazy
    EmbeddingStore<TextSegment> curriculumEmbeddingStore(DataSource dataSource) {
        return PgVectorEmbeddingStore.datasourceBuilder().datasource(dataSource).table("curriculum_embeddings")
                .dimension(CurriculumEmbeddingContract.DIMENSION).createTable(false).dropTableFirst(false).useIndex(false)
                .skipCreateVectorExtension(true)
                .metadataStorageConfig(dev.langchain4j.store.embedding.pgvector.DefaultMetadataStorageConfig.builder()
                        .storageMode(dev.langchain4j.store.embedding.pgvector.MetadataStorageMode.COMBINED_JSONB)
                        .columnDefinitions(java.util.List.of("metadata JSONB NOT NULL")).build())
                .build();
    }

    @Bean
    @Lazy
    EmbeddingModel curriculumDocumentEmbeddingModel(
            @Value("${app.ai.gemini.api-key:}") String apiKey,
            @Value("${app.curriculum-rag.embedding-model:gemini-embedding-001}") String modelName) {
        if (apiKey.isBlank()) {
            throw new IllegalStateException("GEMINI_API_KEY is required when curriculum RAG document ingest is enabled");
        }
        if (!"gemini-embedding-001".equals(modelName)) {
            throw new IllegalStateException("Curriculum embeddings require gemini-embedding-001 with 768 dimensions");
        }
        return GoogleAiEmbeddingModel.builder().apiKey(apiKey).modelName(modelName)
                .taskType(GoogleAiEmbeddingModel.TaskType.RETRIEVAL_DOCUMENT)
                .outputDimensionality(CurriculumEmbeddingContract.DIMENSION).maxRetries(2)
                .timeout(Duration.ofSeconds(30)).logRequestsAndResponses(false).build();
    }

    @Bean
    @Lazy
    CurriculumEmbeddingIngestService curriculumEmbeddingIngestService(
            DataSource dataSource,
            EmbeddingStore<TextSegment> store,
            @Qualifier("curriculumDocumentEmbeddingModel") EmbeddingModel documentEmbeddingModel,
            @Value("${app.curriculum-rag.embedding-model:gemini-embedding-001}") String modelName) throws IOException {
        return new CurriculumEmbeddingIngestService(
                CurriculumDataset.loadPackaged(),
                new CurriculumDatasetReadiness(dataSource),
                store,
                documentEmbeddingModel,
                modelName);
    }

    @Bean
    @ConditionalOnProperty(name = "app.curriculum-rag.auto-ingest", havingValue = "true")
    CurriculumAutoIngestRunner curriculumAutoIngestRunner(
            ObjectProvider<CurriculumEmbeddingIngestService> ingestServiceProvider) {
        return new CurriculumAutoIngestRunner(ingestServiceProvider);
    }

    @Bean
    @Lazy
    CurriculumRAGService curriculumRagService(
            EmbeddingStore<TextSegment> store,
            @Qualifier("curriculumQueryEmbeddingModel") EmbeddingModel queryModel,
            @Qualifier("mathGradeOneCurriculumDataset") CurriculumDataset dataset,
            @Value("${app.curriculum-rag.embedding-model:gemini-embedding-001}") String modelName,
            @Value("${app.curriculum-rag.min-score:0.855}") double minScore) {
        return new CurriculumRAGService(store, queryModel, dataset.source(), modelName,
                CurriculumEmbeddingContract.DEFAULT_PRIMARY_TOP_K, minScore);
    }

    @Bean
    CurriculumContextProvider curriculumContextProvider(CurriculumCatalog catalog,
            @Qualifier("mathGradeOneCurriculumDataset") CurriculumDataset dataset,
            ObjectProvider<CurriculumRAGService> retriever, DataSource database,
            ObjectProvider<SemanticCurriculumEvidenceVerifier> semanticEvidenceVerifier,
            @Value("${app.curriculum-rag.embedding-model:gemini-embedding-001}") String model,
            @Value("${app.curriculum-rag.constraints-approved-sha256:}") String approvedSha, CurriculumMetrics metrics,
            @Value("${app.curriculum-rag.kindergarten.top-k:8}") int kindergartenTopK,
            @Value("${app.curriculum-rag.kindergarten.min-score:0.50}") double kindergartenMinScore) {
        var availability = new CurriculumAvailability(java.time.Clock.systemUTC(), Duration.ofSeconds(30),
                d -> {
                    // Owner policy: source-verified PDF extraction approves the corpus as sourced curriculum data.
                    // Readiness still requires every stored vector to match this manifest's exact hash/version/model.
                    new CurriculumDatasetReadiness(database).requireComplete(d, model);
                });
        return new VerifiedCurriculumContextProvider(catalog, availability, retriever::getObject,
                () -> {
                    try { return CurriculumConstraints.load(dataset); }
                    catch (IOException e) { throw new IllegalStateException("Constraints unavailable"); }
                }, approvedSha, metrics, model, kindergartenTopK, kindergartenMinScore,
                () -> null, semanticEvidenceVerifier::getIfAvailable);
    }
}
