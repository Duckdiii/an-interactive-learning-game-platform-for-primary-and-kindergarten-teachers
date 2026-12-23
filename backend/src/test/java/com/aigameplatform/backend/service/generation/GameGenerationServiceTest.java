package com.aigameplatform.backend.service.generation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.entity.enums.VisualClozeMode;
import com.aigameplatform.backend.exception.AiGenerationTimeoutException;
import com.aigameplatform.backend.exception.CurriculumEvidenceNotFoundException;
import com.aigameplatform.backend.exception.CurriculumServiceUnavailableException;
import com.aigameplatform.backend.service.curriculum.CurriculumContextProvider;
import com.aigameplatform.backend.exception.UnsafeContentException;
import com.aigameplatform.backend.service.factory.GameDslRequest;
import com.aigameplatform.backend.service.factory.WordScrambleGameDslFactory;
import com.aigameplatform.backend.service.strategy.GameContentStrategyRegistry;
import com.aigameplatform.backend.service.testsupport.GameTestFixtures;
import com.aigameplatform.backend.service.strategy.QuizGameStrategy;
import com.aigameplatform.backend.service.strategy.WordScrambleGameStrategy;
import com.aigameplatform.backend.service.validation.AbstractGameValidator;
import com.aigameplatform.backend.service.validation.GameValidationService;
import com.aigameplatform.backend.service.validation.SafetyGameValidator;
import com.aigameplatform.backend.service.validation.ValidationError;
import com.aigameplatform.backend.service.validation.ai.AiOutputValidator;
import com.aigameplatform.backend.service.validation.safety.BlockedWordList;
import com.aigameplatform.backend.service.validation.safety.ContentModerationClient;
import com.aigameplatform.backend.service.validation.safety.ModerationResult;
import com.aigameplatform.backend.service.validation.safety.ModerationUnavailableException;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedList;
import java.util.List;
import java.util.Queue;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.support.DefaultListableBeanFactory;
import org.springframework.core.io.ClassPathResource;
import tools.jackson.databind.json.JsonMapper;

/** Bộ điều phối sinh game với cổng AI và kiểm duyệt giả: không gọi dịch vụ ngoài, không cần DB. */
class GameGenerationServiceTest {

    @ParameterizedTest
    @org.junit.jupiter.params.provider.ValueSource(strings = {"Bài toán có lời văn về phép cộng trong phạm vi 10",
            "Cộng có kết quả từ 5 đến 10"})
    void naturalLanguageArithmeticOutsidePilotGrammarReachesSemanticReview(String topic) throws Exception {
        var generator = new ScriptedGenerator(validArithmeticOutput());
        CurriculumContextProvider provider = (t, subject, grade) ->
                CurriculumContextProvider.Evidence.found("Addition outcome", math1Evidence("math-g1-007"));
        var service = service(generator, 0, moderation(false, false), provider, true);
        var calls = new java.util.concurrent.atomic.AtomicInteger();
        service.setGeneratedContentReviewer((game, suppliedTopic, evidence) -> {
            calls.incrementAndGet();
            assertThat(suppliedTopic).isEqualTo(topic);
            return new GeneratedContentReviewer.Result(List.of(),
                    new com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview(
                            com.aigameplatform.backend.entity.enums.CurriculumReviewStatus.PENDING,
                            List.of(java.util.Map.of("chunkId", "math-g1-007", "claim", "Semantic review accepted fixture")), List.of("AUTOMATED_ONLY"), "fixture-semantic"));
        });
        assertThat(service.generateResult(GameType.QUIZ,
                new GameDslRequest(topic, Subject.MATH, GradeLevel.GRADE_1)).review().reviewerModel())
                .isEqualTo("fixture-semantic");
        assertThat(calls).hasValue(1);
    }

    @Test
    void acceptanceRecordingWrapperPreservesLegacyAndAgeDomainOverloads() {
        var received = new java.util.ArrayList<String>();
        CurriculumContextProvider delegate = new CurriculumContextProvider() {
            @Override public Evidence retrieve(String topic, Subject subject, GradeLevel grade) {
                received.add("legacy"); return Evidence.found("Legacy evidence");
            }
            @Override public Evidence retrieve(String topic, Subject subject, GradeLevel grade,
                    com.aigameplatform.backend.entity.enums.KindergartenAgeBand age) {
                received.add(age + "/age-only"); return Evidence.found("Age evidence");
            }
            @Override public Evidence retrieve(String topic, Subject subject, GradeLevel grade,
                    com.aigameplatform.backend.entity.enums.KindergartenAgeBand age, String domain) {
                received.add(age + "/" + domain); return Evidence.found("Age-domain evidence");
            }
        };
        var recording = new CurriculumAcceptanceLiveTest.RecordingContext();
        var wrapper = new CurriculumAcceptanceLiveTest.CaptureConfiguration()
                .acceptanceRecordingProvider(delegate, recording);
        wrapper.retrieve("count", Subject.MATH, GradeLevel.GRADE_1);
        wrapper.retrieve("count", Subject.MATH, GradeLevel.KINDERGARTEN,
                com.aigameplatform.backend.entity.enums.KindergartenAgeBand.AGE_4_5);
        wrapper.retrieve("count", Subject.MATH, GradeLevel.KINDERGARTEN,
                com.aigameplatform.backend.entity.enums.KindergartenAgeBand.AGE_5_6, null);
        wrapper.retrieve("count", Subject.MATH, GradeLevel.KINDERGARTEN,
                com.aigameplatform.backend.entity.enums.KindergartenAgeBand.AGE_3_4, "COGNITIVE");
        assertThat(received).containsExactly("legacy", "AGE_4_5/age-only", "AGE_5_6/null", "AGE_3_4/COGNITIVE");
        assertThat(recording.calls).isEqualTo(4);
        assertThat(recording.context).isEqualTo("Age-domain evidence");
    }

    @Test
    void nonPilotScopeUsesSemanticGroundingGateAndDoesNotClaimHumanReview() throws Exception {
        var dataset = com.aigameplatform.backend.service.curriculum.CurriculumDataset.loadFromResourceRoot(
                "/curriculum/spike/english-grade1/");
        var chunk = dataset.chunks().stream().filter(outcome -> !outcome.control()).findFirst().orElseThrow();
        var retrieved = new com.aigameplatform.backend.service.curriculum.CurriculumRAGService.RetrievedChunk(
                chunk.chunkId(), chunk.subject(), chunk.gradeLevel(), chunk.topic(), chunk.text(), .2,
                dataset.source().sourceDocument(), List.of(1238), List.of(7), dataset.source().curriculumVersion());
        var evidence = com.aigameplatform.backend.service.curriculum.review.CurriculumEvidence.from(
                dataset.source(), "fixture", List.of(retrieved));
        CurriculumContextProvider provider = (topic, subject, grade) ->
                CurriculumContextProvider.Evidence.found("English outcome with source; Provenance: sourceSha256=" + dataset.source().sourceSha256() + "; datasetVersion=" + dataset.source().datasetVersion() + "; embeddingModel=fixture", evidence);
        var generator = new ScriptedGenerator(validOutput(GameType.QUIZ));
        var service = service(generator, 0, moderation(false, false), provider, true, List.of(dataset));
        var review = new com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview(
                com.aigameplatform.backend.entity.enums.CurriculumReviewStatus.PENDING,
                List.of(java.util.Map.of("chunkId", chunk.chunkId())), List.of("AUTOMATED_REVIEW_ONLY_HUMAN_REVIEW_PENDING"), "test-model");
        var reviewCalls = new java.util.concurrent.atomic.AtomicInteger();
        service.setGeneratedContentReviewer((game, topic, curriculumEvidence) -> {
            reviewCalls.incrementAndGet();
            assertThat(curriculumEvidence).isSameAs(evidence);
            return new GeneratedContentReviewer.Result(List.of(), review);
        });

        var result = service.generateResult(GameType.QUIZ,
                new GameDslRequest("Nối từ tiếng Anh với tranh", Subject.ENGLISH, GradeLevel.GRADE_1));

        assertThat(result.game().metadata().subject()).isEqualTo(Subject.ENGLISH);
        assertThat(result.evidence().datasetVersion()).isEqualTo(dataset.source().datasetVersion());
        assertThat(result.review().status()).isEqualTo(
                com.aigameplatform.backend.entity.enums.CurriculumReviewStatus.PENDING);
        assertThat(reviewCalls).hasValue(1);
        assertThat(result.evidence().chunks()).containsExactly(retrieved);
        assertThat(generator.attempts.getFirst().subject()).isEqualTo(Subject.ENGLISH);
        assertThat(generator.attempts.getFirst().gradeLevel()).isEqualTo(GradeLevel.GRADE_1);
        assertThat(generator.attempts.getFirst().curriculumContext()).contains("English outcome with source", "sourceSha256=");
    }

    @Test
    void kindergartenRequestPassesSelectedDomainToRetrieval() throws Exception {
        var selectedDomain = new java.util.concurrent.atomic.AtomicReference<String>();
        var evidence = CurriculumContextProvider.Evidence.found("Preschool outcome");
        CurriculumContextProvider provider = new CurriculumContextProvider() {
            @Override
            public Evidence retrieve(String topic, Subject subject, GradeLevel gradeLevel) {
                throw new AssertionError("Age-filtered retrieval must be used");
            }

            @Override
            public Evidence retrieve(String topic, Subject subject, GradeLevel gradeLevel,
                    com.aigameplatform.backend.entity.enums.KindergartenAgeBand ageBand) {
                throw new AssertionError("Selected domain must use the domain-aware overload");
            }

            @Override
            public Evidence retrieve(String topic, Subject subject, GradeLevel gradeLevel,
                    com.aigameplatform.backend.entity.enums.KindergartenAgeBand ageBand, String domain) {
                selectedDomain.set(domain);
                return evidence;
            }
        };
        var dataset = com.aigameplatform.backend.service.curriculum.CurriculumDataset.loadKindergarten();
        GameContentGenerator stopAfterRetrieval = attempt -> { throw new IllegalStateException("STOP_AFTER_RETRIEVAL"); };
        var service = service(stopAfterRetrieval, 0, moderation(false, false), provider, true, List.of(dataset));
        var request = new GameDslRequest("Nghe và kể chuyện", Subject.VIETNAMESE, GradeLevel.KINDERGARTEN,
                com.aigameplatform.backend.entity.enums.KindergartenAgeBand.AGE_4_5, "LANGUAGE");

        assertThatThrownBy(() -> service.generate(GameType.QUIZ, request))
                .isInstanceOf(IllegalStateException.class).hasMessage("STOP_AFTER_RETRIEVAL");
        assertThat(selectedDomain).hasValue("LANGUAGE");
    }

    @Test
    void nullKindergartenDomainRetainsAgeFilteredProviderBehavior() throws Exception {
        var retrievedAge = new java.util.concurrent.atomic.AtomicReference<com.aigameplatform.backend.entity.enums.KindergartenAgeBand>();
        CurriculumContextProvider provider = new CurriculumContextProvider() {
            @Override
            public Evidence retrieve(String topic, Subject subject, GradeLevel gradeLevel) {
                throw new AssertionError("Age-filtered retrieval must be used");
            }

            @Override
            public Evidence retrieve(String topic, Subject subject, GradeLevel gradeLevel,
                    com.aigameplatform.backend.entity.enums.KindergartenAgeBand ageBand) {
                retrievedAge.set(ageBand);
                return Evidence.found("Preschool outcome");
            }
        };
        var dataset = com.aigameplatform.backend.service.curriculum.CurriculumDataset.loadKindergarten();
        GameContentGenerator stopAfterRetrieval = attempt -> { throw new IllegalStateException("STOP_AFTER_RETRIEVAL"); };
        var service = service(stopAfterRetrieval, 0, moderation(false, false), provider, true, List.of(dataset));
        var request = new GameDslRequest("Nghe và kể chuyện", Subject.VIETNAMESE, GradeLevel.KINDERGARTEN,
                com.aigameplatform.backend.entity.enums.KindergartenAgeBand.AGE_4_5, null);

        assertThatThrownBy(() -> service.generate(GameType.QUIZ, request))
                .isInstanceOf(IllegalStateException.class).hasMessage("STOP_AFTER_RETRIEVAL");
        assertThat(retrievedAge).hasValue(com.aigameplatform.backend.entity.enums.KindergartenAgeBand.AGE_4_5);
    }

    @ParameterizedTest
    @EnumSource(value = GameType.class, mode = EnumSource.Mode.EXCLUDE, names = "CUSTOM")
    void ragContextAndTypeSchemaReachTheExistingGameOutputPipeline(GameType type) throws Exception {
        var datasets = com.aigameplatform.backend.service.curriculum.CurriculumDataset.loadPackaged();
        var dataset = datasets.stream().filter(candidate -> candidate.chunks().stream()
                .anyMatch(chunk -> !chunk.control() && chunk.subject() == Subject.VIETNAMESE
                        && chunk.gradeLevel() == GradeLevel.GRADE_1)).findFirst().orElseThrow();
        var chunk = dataset.chunks().stream().filter(candidate -> !candidate.control()
                && candidate.subject() == Subject.VIETNAMESE && candidate.gradeLevel() == GradeLevel.GRADE_1)
                .findFirst().orElseThrow();
        var fragments = chunk.sourceFragments();
        var retrieved = new com.aigameplatform.backend.service.curriculum.CurriculumRAGService.RetrievedChunk(
                chunk.chunkId(), chunk.subject(), chunk.gradeLevel(), chunk.topic(), chunk.text(), .91,
                dataset.source().sourceDocument(), fragments.stream().map(f -> f.pdfPage()).toList(),
                fragments.stream().map(f -> f.printedPage()).toList(), dataset.source().curriculumVersion());
        var evidence = com.aigameplatform.backend.service.curriculum.review.CurriculumEvidence.from(
                dataset.source(), "fixture", List.of(retrieved));
        String context = "[" + chunk.chunkId() + "] " + chunk.topic() + "\n" + chunk.text()
                + "\nProvenance: sourceSha256=" + dataset.source().sourceSha256()
                + "; datasetVersion=" + dataset.source().datasetVersion() + "; embeddingModel=fixture";
        CurriculumContextProvider provider = (topic, subject, grade) ->
                CurriculumContextProvider.Evidence.found(context, evidence);
        var generator = new ScriptedGenerator(GameTestFixtures.resource("/ai-output-examples/", type));
        var service = service(generator, 0, moderation(false, false), provider, true, datasets);
        service.setGeneratedContentReviewer((game, topic, suppliedEvidence) ->
                new GeneratedContentReviewer.Result(List.of(),
                        new com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview(
                                com.aigameplatform.backend.entity.enums.CurriculumReviewStatus.PENDING,
                                List.of(java.util.Map.of("questionId", game.questions().getFirst().id(),
                                        "supportingChunkIds", List.of(chunk.chunkId()))),
                                List.of("FIXTURE_REVIEW_ONLY"), "fixture")));

        var result = service.generateResult(type,
                new GameDslRequest("Yêu cầu giáo viên theo mẫu hiện có", Subject.VIETNAMESE, GradeLevel.GRADE_1));

        var expectedSchema = new GameContentStrategyRegistry(GameTestFixtures.strategies(MAPPER))
                .get(type).getStructuredSchema();
        assertThat(result.game().gameType()).isEqualTo(type);
        assertThat(result.evidence().chunks()).containsExactly(retrieved);
        assertThat(generator.attempts.getFirst().gameType()).isEqualTo(type);
        assertThat(generator.attempts.getFirst().structuredSchema()).isEqualTo(expectedSchema);
        assertThat(generator.attempts.getFirst().curriculumContext()).contains(chunk.chunkId(), "sourceSha256=");
    }

    @Test
    void nonArithmeticMathUsesSeparateSemanticReviewWithoutRewritingTheRequest() throws Exception {
        var generator = new ScriptedGenerator(validOutput(GameType.QUIZ));
        CurriculumContextProvider provider = (topic, subject, grade) ->
                CurriculumContextProvider.Evidence.found("Counting outcome", math1Evidence("math-g1-001"));
        var service = service(generator, 0, moderation(false, false), provider, true);
        service.setGeneratedContentReviewer((game, topic, evidence) -> new GeneratedContentReviewer.Result(List.of(),
                new com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview(
                        com.aigameplatform.backend.entity.enums.CurriculumReviewStatus.PENDING,
                        List.of(java.util.Map.of("chunkId", "math-g1-001")), List.of("AUTOMATED_ONLY"), "fixture-semantic")));
        var result = service.generateResult(GameType.QUIZ, REQUEST);
        assertThat(result.review().reviewerModel()).isEqualTo("fixture-semantic");
        assertThat(generator.attempts.getFirst().topic()).isEqualTo(REQUEST.topic());
    }

    @ParameterizedTest
    @org.junit.jupiter.params.provider.ValueSource(strings = {"Cộng nhẩm trong phạm vi 10",
            "Bài toán có lời văn về phép cộng trong phạm vi 10"})
    void semanticReviewCannotOverrideAConclusiveWrongArithmeticAnswer(String topic) throws Exception {
        var tree = (tools.jackson.databind.node.ObjectNode) MAPPER.readTree(validArithmeticOutput());
        ((tools.jackson.databind.node.ObjectNode) tree.path("questions").get(0)).put("correctIndex", 1);
        CurriculumContextProvider provider = (teacherTopic, subject, grade) ->
                CurriculumContextProvider.Evidence.found("Addition outcome", math1Evidence("math-g1-007"));
        var service = service(new ScriptedGenerator(MAPPER.writeValueAsString(tree)), 0,
                moderation(false, false), provider, true);
        service.setGeneratedContentReviewer((game, teacherTopic, evidence) -> {
            throw new AssertionError("A model must never override conclusive arithmetic failure");
        });
        assertThatThrownBy(() -> service.generateResult(GameType.QUIZ,
                new GameDslRequest(topic, Subject.MATH, GradeLevel.GRADE_1)))
                .isInstanceOf(AiGenerationTimeoutException.class);
    }

    @Test
    void additionalInstructionsCannotPassTheArithmeticGateOrBeOverriddenByAReviewer() throws Exception {
        var tree = (tools.jackson.databind.node.ObjectNode) MAPPER.readTree(validArithmeticOutput());
        var first = (tools.jackson.databind.node.ObjectNode) tree.path("questions").get(0);
        first.put("text", "2 + 3 = ? Hãy chọn số lớn nhất.");
        ((tools.jackson.databind.node.ArrayNode) first.path("options")).removeAll().add("5").add("8");
        CurriculumContextProvider provider = (topic, subject, grade) ->
                CurriculumContextProvider.Evidence.found("Addition outcome", math1Evidence("math-g1-007"));
        var service = service(new ScriptedGenerator(MAPPER.writeValueAsString(tree)), 0,
                moderation(false, false), provider, true);
        service.setGeneratedContentReviewer((game, topic, evidence) -> {
            throw new AssertionError("A pilot request with unknown additional instructions must remain unverified");
        });
        assertThatThrownBy(() -> service.generateResult(GameType.QUIZ,
                new GameDslRequest("Cộng trong phạm vi 10", Subject.MATH, GradeLevel.GRADE_1)))
                .isInstanceOf(com.aigameplatform.backend.exception.GeneratedContentUnverifiedException.class)
                .extracting("reasonCode").isEqualTo("QUESTION_NOT_MACHINE_CHECKABLE");
    }

    @Test
    void generationResultKeepsEvidenceOutsideFrozenDslWithoutRetrievingTwice() throws Exception {
        var generator = new ScriptedGenerator(validArithmeticOutput());
        var calls = new java.util.concurrent.atomic.AtomicInteger();
        var source = new com.aigameplatform.backend.service.curriculum.CurriculumSource(
                "source.pdf", "a".repeat(64), "32/2018/TT-BGDDT", "test-v1", 2);
        var chunk = new com.aigameplatform.backend.service.curriculum.CurriculumRAGService.RetrievedChunk(
                "math-g1-007", Subject.MATH, GradeLevel.GRADE_1, "Addition", "Mental addition within 10", 0.9,
                "source.pdf", List.of(1), List.of(1), "32/2018/TT-BGDDT");
        var evidence = com.aigameplatform.backend.service.curriculum.review.CurriculumEvidence.from(source, "fixture", List.of(chunk));
        CurriculumContextProvider provider = (topic, subject, grade) -> {
            calls.incrementAndGet();
            return CurriculumContextProvider.Evidence.found("[math-g1-001] Count to10; source.pdf", evidence);
        };
        var result = service(generator, 2, moderation(false, false), provider, true).generateResult(GameType.QUIZ, ARITHMETIC_REQUEST);
        assertThat(calls).hasValue(1);
        assertThat(result.evidence().chunks()).containsExactly(chunk);
        assertThat(result.review().status().name()).isEqualTo("REVIEWED");
        assertThat(MAPPER.valueToTree(result.game()).path("metadata").has("curriculumReview")).isFalse();
        assertThat(MAPPER.valueToTree(result).has("review")).isTrue();
    }

    @Test
    @org.junit.jupiter.api.extension.ExtendWith(org.springframework.boot.test.system.OutputCaptureExtension.class)
    void providerErrorLogsMustNotContainTeacherOrProviderPayload(org.springframework.boot.test.system.CapturedOutput output) {
        var generator = new ScriptedGenerator(new AiServiceUnavailableException("CANARY_TEACHER_SECRET"));
        assertThatThrownBy(() -> service(generator, 0).generate(GameType.QUIZ, REQUEST))
                .isInstanceOf(AiGenerationTimeoutException.class);
        assertThat(output.getAll()).doesNotContain("CANARY_TEACHER_SECRET");
    }

    @Test
    @org.junit.jupiter.api.extension.ExtendWith(org.springframework.boot.test.system.OutputCaptureExtension.class)
    void providerErrorLogsTheHttpStatusButNotTheProviderBody(org.springframework.boot.test.system.CapturedOutput output) {
        var generator = new ScriptedGenerator(new AiServiceUnavailableException("CANARY_TEACHER_SECRET",
                new dev.langchain4j.exception.HttpException(503, "CANARY_PROVIDER_BODY")));
        assertThatThrownBy(() -> service(generator, 0).generate(GameType.QUIZ, REQUEST))
                .isInstanceOf(AiGenerationTimeoutException.class);
        assertThat(output.getAll()).contains("HttpException HTTP 503")
                .doesNotContain("CANARY_PROVIDER_BODY").doesNotContain("CANARY_TEACHER_SECRET");
    }

    @Test
    void imageModeLoadsRealSceneAndPassesItToGeneratorAndReviewerWhileBackendOwnsDimensions() throws Exception {
        byte[] png = scenePng(400, 300);
        String output = """
                {"questions":[{"questionText":"Which animal is in the scene?","blanks":[{"id":"b1","x":150,"y":120,"correctOptionId":"o1"}],"options":[{"id":"o1","visualPrompt":"cat","imageUrl":"https://images.example.edu/cat.png"},{"id":"o2","visualPrompt":"dog","imageUrl":"https://images.example.edu/dog.png"}]}]}
                """;
        ScriptedGenerator generator = new ScriptedGenerator(output, output.replace("Which animal is", "What animal is"));
        var service = service(generator, 0, moderation(false, false));
        service.setSceneImageLoader(new com.aigameplatform.backend.service.media.SceneImageLoader(
                (host, deadline) -> List.of(java.net.InetAddress.getByAddress(new byte[] {(byte) 93, (byte) 184, (byte) 216, 34})),
                (uri, address, policy, deadline) -> new com.aigameplatform.backend.service.media.SceneImageResponse(
                        200, java.util.Map.of("content-type", "image/png"), png),
                new com.aigameplatform.backend.service.media.SceneImagePolicy(1_000_000, 1000, 1_000_000,
                        4_000_000, 2, 2, java.time.Duration.ofSeconds(2), java.time.Duration.ofSeconds(4))));
        var imageReviewer = new java.util.concurrent.atomic.AtomicReference<com.aigameplatform.backend.service.media.LoadedSceneImage>();
        var optionReviewer = new java.util.concurrent.atomic.AtomicReference<java.util.Map<String, com.aigameplatform.backend.service.media.LoadedSceneImage>>();
        service.setGeneratedContentReviewer(new GeneratedContentReviewer() {
            @Override
            public Result review(GameDsl game, String teacherTopic,
                    com.aigameplatform.backend.service.curriculum.review.CurriculumEvidence evidence) {
                throw new AssertionError("IMAGE review must receive scene bytes");
            }

            @Override
            public Result review(GameDsl game, String teacherTopic,
                    com.aigameplatform.backend.service.curriculum.review.CurriculumEvidence evidence,
                    com.aigameplatform.backend.service.media.LoadedSceneImage sceneImage,
                    java.util.Map<String, com.aigameplatform.backend.service.media.LoadedSceneImage> optionImages) {
                imageReviewer.set(sceneImage);
                optionReviewer.set(optionImages);
                return new Result(List.of(),
                        com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview.unavailable(), true);
            }
        });
        GameDslRequest request = new GameDslRequest("Identify animals", Subject.ENGLISH, GradeLevel.GRADE_1,
                null, null, VisualClozeMode.IMAGE, "https://images.example.edu/teacher-scene.png",
                List.of(new com.aigameplatform.backend.dto.request.GenerateGameRequest.OptionImage(
                                "https://images.example.edu/cat.png", "cat"),
                        new com.aigameplatform.backend.dto.request.GenerateGameRequest.OptionImage(
                                "https://images.example.edu/dog.png", "dog")));

        var aiReport = new AiOutputValidator(MAPPER).validate(GameType.VISUAL_CLOZE, output, true);
        assertThat(aiReport.errors()).isEmpty();
        var assembled = GameTestFixtures.factoryRegistry(new Random(1)).create(GameType.VISUAL_CLOZE, aiReport.output(), request,
                new VisualClozeImageGenerationInput(request.sceneImageUrl(),
                        new com.aigameplatform.backend.service.media.LoadedSceneImage(png, "image/png", 400, 300),
                        request.optionImages().stream().map(asset -> new VisualClozeOptionImageInput(asset.imageUrl(),
                                asset.visualPrompt(), new com.aigameplatform.backend.service.media.LoadedSceneImage(
                                        png, "image/png", 64, 64))).toList()));
        assertThat(GameTestFixtures.schemaAndBusinessRuleValidation(MAPPER)
                .validate(MAPPER.valueToTree(assembled)).errors()).isEmpty();

        var result = service.generateResult(GameType.VISUAL_CLOZE, request);

        assertThat(generator.attempts).hasSize(1);
        assertThat(generator.attempts.getFirst().imageInput().sceneImage().bytes()).isEqualTo(png);
        assertThat(imageReviewer.get().bytes()).isEqualTo(png);
        assertThat(optionReviewer.get()).containsKeys("q1/o1", "q1/o2");
        assertThat(optionReviewer.get().get("q1/o1").bytes()).isEqualTo(png);
        var game = (com.aigameplatform.backend.dto.dsl.VisualClozeGameDsl) result.game();
        assertThat(game.schemaVersion()).isEqualTo("1.1.0");
        assertThat(game.mode()).isEqualTo(VisualClozeMode.IMAGE);
        assertThat(game.questions().getFirst().sceneImageUrl()).isEqualTo(request.sceneImageUrl());
        assertThat(game.questions().getFirst().sceneWidth()).isEqualTo(400);
        assertThat(game.questions().getFirst().sceneHeight()).isEqualTo(300);

        var current = game.questions().getFirst();
        var regenerated = (com.aigameplatform.backend.dto.dsl.VisualClozeQuestionDsl) service.regenerateQuestion(
                GameType.VISUAL_CLOZE, request, current, null, current.id(), game);
        assertThat(regenerated.questionText()).startsWith("What animal");
        assertThat(regenerated.sceneImageUrl()).isEqualTo(current.sceneImageUrl());
        assertThat(regenerated.options()).isEqualTo(current.options());
        assertThat(optionReviewer.get()).containsKeys("q1/o1", "q1/o2");
        assertThat(imageReviewer.get().bytes()).isEqualTo(png);
    }

    @Test
    void oddImageRetriesUnknownCatalogIdsAndRequiresReviewerEvenWithoutRag() {
        String valid = """
                {"questions":[{"questionText":"Hình nào không phải trái cây?",
                "items":["apple","banana","grapes","carrot"],"oddOneOutIndex":3}]}
                """;
        var generator = new ScriptedGenerator(valid.replace("grapes", "invented"), valid, valid.replace("grapes", "strawberry"));
        var service = service(generator, 1);
        var reviews = new java.util.concurrent.atomic.AtomicInteger();
        service.setGeneratedContentReviewer((game, topic, evidence) -> {
            reviews.incrementAndGet();
            return new GeneratedContentReviewer.Result(List.of(),
                    com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview.unavailable(), true);
        });
        var request = new GameDslRequest("Trái cây và rau củ", Subject.VIETNAMESE, GradeLevel.GRADE_1,
                null, null, VisualClozeMode.IMAGE, null, null);
        var game = (com.aigameplatform.backend.dto.dsl.OddOneOutGameDsl) service.generate(GameType.ODD_ONE_OUT, request);
        assertThat(generator.attempts).hasSize(2);
        assertThat(generator.attempts.getFirst().oddImageMode()).isTrue();
        assertThat(generator.attempts.get(1).previousErrors()).isNotEmpty();
        assertThat(game.questions().getFirst().items()).hasSize(4);
        var current = game.questions().getFirst();
        var replacement = (com.aigameplatform.backend.dto.dsl.OddOneOutQuestionDsl) service.regenerateQuestion(
                GameType.ODD_ONE_OUT, request, current, "Đổi loại trái cây", current.id(), game);
        assertThat(replacement.id()).isEqualTo(current.id());
        assertThat(replacement.items()).extracting(option -> option.assetId()).contains("strawberry", "carrot");
        assertThat(reviews).hasValue(2);
    }

    @Test
    void audioVisualCatalogGenerationMapsIdsToBundledImagesAndRunsReview() {
        String valid = """
                {"questions":[{"audioText":"cat","correct":{"visualPrompt":"cat-face"},
                 "distractors":[{"visualPrompt":"dog-face"},{"visualPrompt":"apple"}]}]}
                """;
        var generator = new ScriptedGenerator(valid, valid.replace("dog-face", "carrot"));
        var service = service(generator, 0);
        var reviews = new java.util.concurrent.atomic.AtomicInteger();
        service.setGeneratedContentReviewer((game, topic, evidence) -> {
            reviews.incrementAndGet();
            return new GeneratedContentReviewer.Result(List.of(),
                    com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview.unavailable(), true);
        });
        var request = new GameDslRequest("Listen and find the cat", Subject.ENGLISH, GradeLevel.GRADE_1,
                null, null, VisualClozeMode.IMAGE, null, null);
        var game = (com.aigameplatform.backend.dto.dsl.AudioVisualMatchGameDsl) service.generate(GameType.AUDIO_VISUAL_MATCH, request);
        assertThat(game.questions().getFirst().correct().imageUrl()).isEqualTo("/assets/noto/emoji_u1f431.svg");
        assertThat(game.questions().getFirst().distractors()).allSatisfy(choice ->
                assertThat(choice.imageUrl()).startsWith("/assets/noto/"));
        assertThat(generator.attempts.getFirst().avmCatalogMode()).isTrue();
        var current = game.questions().getFirst();
        var replacement = (com.aigameplatform.backend.dto.dsl.AudioVisualMatchQuestionDsl) service.regenerateQuestion(
                GameType.AUDIO_VISUAL_MATCH, request, current, "Đổi ảnh gây nhiễu", current.id(), game);
        assertThat(replacement.distractors()).extracting(option -> option.imageUrl())
                .contains("/assets/noto/emoji_u1f955.svg");
        assertThat(reviews).hasValue(2);
    }

    @Test
    void catalogGenerationExplainsInvalidIdsAfterRetriesInsteadOfReportingNetworkTimeout() {
        String invalid = """
                {"questions":[{"questionText":"Hình nào khác?",
                 "items":["apple","banana","grapes","invented"],"oddOneOutIndex":3}]}
                """;
        var request = new GameDslRequest("Chủ đề mẫu cho Noto", Subject.VIETNAMESE, GradeLevel.GRADE_1,
                null, null, VisualClozeMode.IMAGE, null, null);
        assertThatThrownBy(() -> service(new ScriptedGenerator(invalid), 0).generate(GameType.ODD_ONE_OUT, request))
                .isInstanceOfSatisfying(com.aigameplatform.backend.exception.ApiException.class, error -> {
                    assertThat(error.getErrorCode()).isEqualTo(com.aigameplatform.backend.exception.ErrorCode.VALIDATION_ERROR);
                    assertThat(error.getMessage()).contains("thư viện Noto");
                });
    }

    @Test
    void audioVisualRejectsMultipleDepictionsOfTheSameAnswerConcept() {
        String ambiguous = """
                {"questions":[{"audioText":"cat","correct":{"visualPrompt":"cat-face"},
                 "distractors":[{"visualPrompt":"cat-standing"},{"visualPrompt":"dog-face"}]}]}
                """;
        var request = new GameDslRequest("Listen and find the cat", Subject.ENGLISH, GradeLevel.GRADE_1,
                null, null, VisualClozeMode.IMAGE, null, null);
        assertThatThrownBy(() -> service(new ScriptedGenerator(ambiguous), 0).generate(GameType.AUDIO_VISUAL_MATCH, request))
                .isInstanceOfSatisfying(com.aigameplatform.backend.exception.ApiException.class, error ->
                        assertThat(error.getErrorCode()).isEqualTo(com.aigameplatform.backend.exception.ErrorCode.VALIDATION_ERROR));
    }

    @Test
    void regenerateQuestionSucceedsOnSingleValidQuestion() throws Exception {
        String singleQuiz = """
                {"questions":[{"text":"1 + 1 bằng mấy?","options":["2","3"],"correctIndex":0,"audioText":"1 cộng 1 bằng mấy?"}]}
                """;
        var generator = new ScriptedGenerator(singleQuiz);
        var service = service(generator, 0);

        var current = new com.aigameplatform.backend.dto.dsl.QuizQuestionDsl("q1", 30, 10, null, null, null, null,
                "Câu cũ", List.of(new com.aigameplatform.backend.dto.dsl.TextChoiceDsl("opt_0", "1")), "opt_0");
        var baseGame = new com.aigameplatform.backend.dto.dsl.QuizGameDsl("1.0.0", GameType.QUIZ,
                new com.aigameplatform.backend.dto.dsl.GameMetadata("Toán", Subject.MATH, GradeLevel.GRADE_1, "Toán"),
                new com.aigameplatform.backend.dto.dsl.GameplaySettings(1), List.of(current));

        var regenerated = (com.aigameplatform.backend.dto.dsl.QuizQuestionDsl) service.regenerateQuestion(
                GameType.QUIZ, REQUEST, current, "làm dễ hơn", "q1", baseGame);

        assertThat(regenerated.questionText()).isEqualTo("1 + 1 bằng mấy?");
        assertThat(generator.attempts).hasSize(1);
        assertThat(generator.attempts.getFirst().customInstruction()).contains("SINGLE QUESTION REGENERATION");
        assertThat(generator.attempts.getFirst().customInstruction()).contains("làm dễ hơn");
    }

    @Test
    void regenerateQuestionRetriesWhenFirstAttemptInvalid() throws Exception {
        String invalid = "{\"questions\":[]}";
        String valid = """
                {"questions":[{"text":"2 + 2 bằng mấy?","options":["4","5"],"correctIndex":0}]}
                """;
        var generator = new ScriptedGenerator(invalid, valid);
        var service = service(generator, 1);

        var current = new com.aigameplatform.backend.dto.dsl.QuizQuestionDsl("q1", 30, 10, null, null, null, null,
                "Câu cũ", List.of(new com.aigameplatform.backend.dto.dsl.TextChoiceDsl("opt_0", "1")), "opt_0");
        var baseGame = new com.aigameplatform.backend.dto.dsl.QuizGameDsl("1.0.0", GameType.QUIZ,
                new com.aigameplatform.backend.dto.dsl.GameMetadata("Toán", Subject.MATH, GradeLevel.GRADE_1, "Toán"),
                new com.aigameplatform.backend.dto.dsl.GameplaySettings(1), List.of(current));

        var regenerated = (com.aigameplatform.backend.dto.dsl.QuizQuestionDsl) service.regenerateQuestion(
                GameType.QUIZ, REQUEST, current, null, "q1", baseGame);

        assertThat(regenerated.questionText()).isEqualTo("2 + 2 bằng mấy?");
        assertThat(generator.attempts).hasSize(2);
        assertThat(generator.attempts.get(1).isRetry()).isTrue();
    }

    @Test
    void regenerateQuestionSharesThreeAttemptBudgetBetweenProviderOutageAndInvalidQuestionCount() throws Exception {
        var game = (com.aigameplatform.backend.dto.dsl.QuizGameDsl) MAPPER.readValue(
                new ClassPathResource("dsl-examples/quiz.json").getInputStream(), GameDsl.class);
        var target = game.questions().getLast();
        String valid = """
                {"questions":[{"text":"2 + 2 bằng mấy?","options":["4","5"],"correctIndex":0}]}
                """;
        var question = MAPPER.readTree(valid).path("questions").get(0);
        var multiple = MAPPER.createObjectNode();
        multiple.putArray("questions").add(question).add(question);
        var generator = new ScriptedGenerator(new AiServiceUnavailableException("timeout"), multiple.toString(), valid);
        var service = service(generator, 2);

        var result = service.regenerateQuestion(GameType.QUIZ, REQUEST, target, null, target.id(), game);

        assertThat(generator.attempts).extracting(GenerationAttempt::attemptNumber).containsExactly(1, 2, 3);
        assertThat(generator.attempts.get(1).previousOutput()).isNull();
        assertThat(generator.attempts.get(2).previousErrors()).extracting(ValidationError::path).contains("$.questions");
        assertThat(result.id()).isEqualTo(target.id());
        assertThat(result.points()).isEqualTo(target.points());
        assertThat(result.timeLimitSeconds()).isEqualTo(target.timeLimitSeconds());
    }

    @Test
    void regenerateQuestionStopsAfterThreeProviderOutages() throws Exception {
        var game = (com.aigameplatform.backend.dto.dsl.QuizGameDsl) MAPPER.readValue(
                new ClassPathResource("dsl-examples/quiz.json").getInputStream(), GameDsl.class);
        var target = game.questions().getFirst();
        var unavailable = new AiServiceUnavailableException("timeout");
        var generator = new ScriptedGenerator(unavailable, unavailable, unavailable);
        var service = service(generator, 2);

        assertThatThrownBy(() -> service.regenerateQuestion(GameType.QUIZ, REQUEST, target, null, target.id(), game))
                .isInstanceOf(AiGenerationTimeoutException.class).hasCause(unavailable);
        assertThat(generator.attempts).hasSize(3);
    }

    @Test
    void regenerateQuestionStopsImmediatelyWhenFallbackChainAlreadyExhausted() throws Exception {
        var game = (com.aigameplatform.backend.dto.dsl.QuizGameDsl) MAPPER.readValue(
                new ClassPathResource("dsl-examples/quiz.json").getInputStream(), GameDsl.class);
        var target = game.questions().getFirst();
        var exhausted = AiServiceUnavailableException.fallbackExhausted("Primary and fallback AI providers failed",
                new dev.langchain4j.exception.HttpException(503, "AI provider HTTP 503"));
        var generator = new ScriptedGenerator(exhausted, exhausted, exhausted);
        var service = service(generator, 2);

        assertThatThrownBy(() -> service.regenerateQuestion(GameType.QUIZ, REQUEST, target, null, target.id(), game))
                .isInstanceOf(AiGenerationTimeoutException.class).hasCause(exhausted);
        assertThat(generator.attempts).hasSize(1);
    }

    @Test
    void regenerateQuestionThrowsUnsafeWhenContentUnsafe() {
        String unsafeContent = """
                {"questions":[{"text":"Câu hỏi bạo lực súng đạn?","options":["a","b"],"correctIndex":0}]}
                """;
        var client = new ContentModerationClient() {
            @Override
            public boolean isConfigured() { return true; }
            @Override
            public List<ModerationResult> moderate(List<String> texts) {
                return texts.stream().map(t -> new ModerationResult(t.contains("bạo lực"), List.of("violence"))).toList();
            }
        };
        var service = service(new ScriptedGenerator(unsafeContent), 1, client);

        var current = new com.aigameplatform.backend.dto.dsl.QuizQuestionDsl("q1", 30, 10, null, null, null, null,
                "Câu cũ", List.of(new com.aigameplatform.backend.dto.dsl.TextChoiceDsl("opt_0", "1")), "opt_0");
        var baseGame = new com.aigameplatform.backend.dto.dsl.QuizGameDsl("1.0.0", GameType.QUIZ,
                new com.aigameplatform.backend.dto.dsl.GameMetadata("Toán", Subject.MATH, GradeLevel.GRADE_1, "Toán"),
                new com.aigameplatform.backend.dto.dsl.GameplaySettings(1), List.of(current));

        assertThatThrownBy(() -> service.regenerateQuestion(GameType.QUIZ, REQUEST, current, null, "q1", baseGame))
                .isInstanceOf(com.aigameplatform.backend.exception.UnsafeContentException.class);
    }

    private static byte[] scenePng(int width, int height) throws IOException {
        var image = new java.awt.image.BufferedImage(width, height, java.awt.image.BufferedImage.TYPE_INT_RGB);
        var bytes = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(image, "png", bytes);
        return bytes.toByteArray();
    }

    private static final JsonMapper MAPPER = JsonMapper.builder().build();
    private static final GameDslRequest REQUEST = new GameDslRequest("Đếm con vật", Subject.MATH, GradeLevel.GRADE_1);
    private static final GameDslRequest ARITHMETIC_REQUEST = new GameDslRequest("Cộng nhẩm trong phạm vi 10", Subject.MATH, GradeLevel.GRADE_1);

    /** Trả lần lượt các kết quả đã định sẵn (chuỗi JSON hoặc lỗi) và ghi lại các yêu cầu nhận được. */
    @Test
    void repeatedQuestionIsSentBackOnceThenKeptForTheTeacher() throws Exception {
        String pairs = "[{\"left\":{\"text\":\"apple\"},\"right\":{\"text\":\"táo\"}},"
                + "{\"left\":{\"text\":\"dog\"},\"right\":{\"text\":\"chó\"}},"
                + "{\"left\":{\"text\":\"cat\"},\"right\":{\"text\":\"mèo\"}}]";
        String duplicated = "{\"questions\":[{\"pairs\":" + pairs + "},{\"audioText\":\"Lại nối nhé.\",\"pairs\":" + pairs + "}]}";
        var generator = new ScriptedGenerator(duplicated, duplicated);

        var game = service(generator, 1).generateResult(GameType.MATCHING,
                new GameDslRequest("Con vật", Subject.ENGLISH, GradeLevel.GRADE_1)).game();

        assertThat(generator.attempts).hasSize(2);
        assertThat(game.questions()).hasSize(2);
    }

    @Test
    void firstGameWithRepeatedQuestionsSurvivesABrokenRetry() throws Exception {
        String pairs = "[{\"left\":{\"text\":\"apple\"},\"right\":{\"text\":\"táo\"}},"
                + "{\"left\":{\"text\":\"dog\"},\"right\":{\"text\":\"chó\"}},"
                + "{\"left\":{\"text\":\"cat\"},\"right\":{\"text\":\"mèo\"}}]";
        var generator = new ScriptedGenerator(
                "{\"questions\":[{\"pairs\":" + pairs + "},{\"pairs\":" + pairs + "}]}", "không phải JSON");

        var game = service(generator, 1).generateResult(GameType.MATCHING,
                new GameDslRequest("Con vật", Subject.ENGLISH, GradeLevel.GRADE_1)).game();

        assertThat(game.questions()).hasSize(2);
    }

    @Test
    void fewerPairsThanTheTeacherAskedForIsRetriedAndKeptIfTheRetryBreaks() throws Exception {
        String three = "{\"questions\":[{\"pairs\":[{\"left\":{\"text\":\"apple\"},\"right\":{\"text\":\"táo\"}},"
                + "{\"left\":{\"text\":\"dog\"},\"right\":{\"text\":\"chó\"}},"
                + "{\"left\":{\"text\":\"cat\"},\"right\":{\"text\":\"mèo\"}}]}]}";
        var generator = new ScriptedGenerator(three, "không phải JSON");

        var game = service(generator, 1).generateResult(GameType.MATCHING,
                new GameDslRequest("Nối con vật\nSố lượng: 4 cặp", Subject.ENGLISH, GradeLevel.GRADE_1)).game();

        assertThat(generator.attempts).hasSize(2);
        assertThat(generator.attempts.get(1).previousErrors().getFirst().message()).contains("4 mục");
        assertThat(game.questions()).hasSize(1);
    }

    private static final class ScriptedGenerator implements GameContentGenerator {

        private final Queue<Object> script = new LinkedList<>();
        final List<GenerationAttempt> attempts = new ArrayList<>();

        ScriptedGenerator(Object... results) {
            Collections.addAll(script, results);
        }

        @Override
        public String generate(GenerationAttempt attempt) {
            attempts.add(attempt);
            Object next = script.remove();
            if (next instanceof RuntimeException e) {
                throw e;
            }
            return (String) next;
        }
    }

    /** Kiểm duyệt giả: chưa cấu hình, hoặc ném lỗi không dùng được, hoặc không gắn cờ gì. */
    private static ContentModerationClient moderation(boolean configured, boolean unavailable) {
        return new ContentModerationClient() {
            @Override
            public boolean isConfigured() {
                return configured;
            }

            @Override
            public List<ModerationResult> moderate(List<String> texts) {
                if (unavailable) {
                    throw new ModerationUnavailableException("giả lập lỗi");
                }
                return texts.stream().map(t -> new ModerationResult(false, List.of())).toList();
            }
        };
    }

    private static GameGenerationService service(GameContentGenerator generator, int maxRetries,
            ContentModerationClient moderation) {
        return service(generator, maxRetries, moderation, null, false);
    }

    private static GameGenerationService service(GameContentGenerator generator, int maxRetries,
            ContentModerationClient moderation, CurriculumContextProvider curriculum, boolean ragEnabled) {
        try {
            return service(generator, maxRetries, moderation, curriculum, ragEnabled,
                    List.of(com.aigameplatform.backend.service.curriculum.CurriculumDataset.loadDefault()));
        } catch (IOException e) { throw new java.io.UncheckedIOException(e); }
    }

    private static GameGenerationService service(GameContentGenerator generator, int maxRetries,
            ContentModerationClient moderation, CurriculumContextProvider curriculum, boolean ragEnabled,
            List<com.aigameplatform.backend.service.curriculum.CurriculumDataset> catalogDatasets) {
        return service(generator, maxRetries, moderation, curriculum, ragEnabled, catalogDatasets, null, true);
    }

    private static GameGenerationService service(GameContentGenerator generator, int maxRetries,
            ContentModerationClient moderation, CurriculumContextProvider curriculum, boolean ragEnabled,
            List<com.aigameplatform.backend.service.curriculum.CurriculumDataset> catalogDatasets,
            WordingReviewer wording, boolean wordingEnabled) {
        DefaultListableBeanFactory beans = new DefaultListableBeanFactory();
        if (wording != null) {
            beans.registerSingleton("wordingReviewer", wording);
        }
        beans.registerSingleton("catalog", new com.aigameplatform.backend.service.curriculum.CurriculumCatalog(
                catalogDatasets, java.util.EnumSet.copyOf(java.util.List.of(GameType.dslTypes()))));
        if (generator != null) {
            beans.registerSingleton("generator", generator);
        }
        if (curriculum != null) {
            beans.registerSingleton("curriculumContextProvider", curriculum);
        }
        try {
            var dataset = com.aigameplatform.backend.service.curriculum.CurriculumDataset.loadDefault();
            var constraints = com.aigameplatform.backend.service.curriculum.CurriculumConstraints.load(dataset);
            beans.registerSingleton("pilotQuizContentVerifier",
                    new PilotQuizContentVerifier(constraints, constraints.sha256()));
        } catch (IOException e) { throw new java.io.UncheckedIOException(e); }
        List<AbstractGameValidator> validators = new ArrayList<>(GameTestFixtures.schemaAndBusinessRuleValidators(MAPPER));
        validators.add(new SafetyGameValidator(new com.aigameplatform.backend.service.validation.ContentSafetyCheck(
                new BlockedWordList(new ClassPathResource("moderation/blocked-words-vi.txt")), moderation,
                moderation.isConfigured())));
        GameValidationService validation = new GameValidationService(validators, MAPPER);
        Random random = new Random(7);
        return new GameGenerationService(beans.getBeanProvider(GameContentGenerator.class),
                beans.getBeanProvider(PilotQuizContentVerifier.class),
                new GameContentStrategyRegistry(GameTestFixtures.strategies(MAPPER)),
                new AiOutputValidator(MAPPER),
                GameTestFixtures.factoryRegistry(random),
                validation, MAPPER, beans.getBeanProvider(CurriculumContextProvider.class),
                beans.getBeanProvider(com.aigameplatform.backend.service.curriculum.CurriculumCatalog.class),
                beans.getBeanProvider(com.aigameplatform.backend.service.curriculum.CurriculumMetrics.class), ragEnabled, maxRetries,
                beans.getBeanProvider(WordingReviewer.class), wordingEnabled, new com.aigameplatform.backend.service.media.NotoEmojiCatalog());
    }

    /** Service có bước rà chính tả (giả) để kiểm vòng sinh lại. */
    private static GameGenerationService service(GameContentGenerator generator, int maxRetries, WordingReviewer wording,
            boolean wordingEnabled) {
        try {
            return service(generator, maxRetries, moderation(false, false), null, false,
                    List.of(com.aigameplatform.backend.service.curriculum.CurriculumDataset.loadDefault()), wording, wordingEnabled);
        } catch (IOException e) { throw new java.io.UncheckedIOException(e); }
    }

    private static GameGenerationService service(GameContentGenerator generator, int maxRetries) {
        return service(generator, maxRetries, moderation(false, false));
    }

    private static String validOutput(GameType type) throws IOException {
        return GameTestFixtures.resource("/ai-output-examples/", type);
    }

    private static String validArithmeticOutput() throws IOException {
        var output = (tools.jackson.databind.node.ObjectNode) MAPPER.readTree(validOutput(GameType.QUIZ));
        var first = (tools.jackson.databind.node.ObjectNode) output.path("questions").get(0);
        first.put("text", "Tính nhẩm: 2 + 3 = ?");
        first.put("correctIndex", 0);
        ((tools.jackson.databind.node.ArrayNode) first.path("options")).removeAll();
        ((tools.jackson.databind.node.ArrayNode) first.path("options")).add("5").add("4");
        var second = (tools.jackson.databind.node.ObjectNode) output.path("questions").get(1);
        second.put("text", "Tính nhẩm: 3 + 2 = ?");
        second.put("correctIndex", 0);
        ((tools.jackson.databind.node.ArrayNode) second.path("options")).removeAll();
        ((tools.jackson.databind.node.ArrayNode) second.path("options")).add("5").add("6");
        return MAPPER.writeValueAsString(output);
    }

    private static com.aigameplatform.backend.service.curriculum.review.CurriculumEvidence math1Evidence(String chunkId) {
        try {
            var dataset = com.aigameplatform.backend.service.curriculum.CurriculumDataset.loadDefault();
            var chunk = new com.aigameplatform.backend.service.curriculum.CurriculumRAGService.RetrievedChunk(
                    chunkId, Subject.MATH, GradeLevel.GRADE_1, "Addition", "Curriculum outcome", 0.9,
                    dataset.source().sourceDocument(), List.of(1), List.of(1), dataset.source().curriculumVersion());
            return com.aigameplatform.backend.service.curriculum.review.CurriculumEvidence.from(dataset.source(), "fixture", List.of(chunk));
        } catch (IOException e) { throw new java.io.UncheckedIOException(e); }
    }

    // ---- thành công ----

    @ParameterizedTest
    @EnumSource(value = GameType.class, mode = EnumSource.Mode.EXCLUDE, names = "CUSTOM")
    void aValidAnswerOnTheFirstTryBecomesAFullGame(GameType type) throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator(validOutput(type));

        GameDsl game = service(generator, 2).generate(type, REQUEST);

        assertThat(game.gameType()).isEqualTo(type);
        assertThat(game.metadata().gradeLevel()).isEqualTo(GradeLevel.GRADE_1);
        assertThat(generator.attempts).hasSize(1);
    }

    @Test
    void theFirstRequestCarriesTheTeacherInputAndTheSchemaButNoFeedback() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator(validOutput(GameType.QUIZ));

        service(generator, 2).generate(GameType.QUIZ, REQUEST);

        GenerationAttempt first = generator.attempts.get(0);
        assertThat(first.attemptNumber()).isEqualTo(1);
        assertThat(first.isRetry()).isFalse();
        assertThat(first.topic()).isEqualTo("Đếm con vật");
        assertThat(first.subject()).isEqualTo(Subject.MATH);
        assertThat(first.gradeLevel()).isEqualTo(GradeLevel.GRADE_1);
        assertThat(first.structuredSchema()).isEqualTo(new QuizGameStrategy(MAPPER).getStructuredSchema());
        assertThat(first.previousOutput()).isNull();
        assertThat(first.previousErrors()).isEmpty();
    }

    // ---- thử lại có phản hồi lỗi ----

    @Test
    void aWrongAnswerIsSentBackWithItsErrorsAndTheNextTryCanSucceed() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator("{\"questions\":[]}", validOutput(GameType.QUIZ));

        GameDsl game = service(generator, 2).generate(GameType.QUIZ, REQUEST);

        assertThat(game.gameType()).isEqualTo(GameType.QUIZ);
        assertThat(generator.attempts).hasSize(2);
        GenerationAttempt second = generator.attempts.get(1);
        assertThat(second.attemptNumber()).isEqualTo(2);
        assertThat(second.isRetry()).isTrue();
        assertThat(second.previousOutput()).isEqualTo("{\"questions\":[]}");
        assertThat(second.previousErrors()).isNotEmpty();
    }

    // ---- rà chính tả (từ không có thật) ----

    @Test
    void aMisspelledWordFoundByTheWordingReviewIsSentBackAndTheNextTryIsReturned() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator(validOutput(GameType.QUIZ), validOutput(GameType.QUIZ));
        List<String> topics = new ArrayList<>();
        Queue<List<ValidationError>> reviews = new LinkedList<>(List.of(
                List.of(new ValidationError("$.questions[0].options[1].text", "Từ không có thật hoặc sai chính tả: \"dạp\"")),
                List.of()));
        GameGenerationService service = service(generator, 2, (game, topic) -> {
            topics.add(topic);
            return reviews.remove();
        }, true);

        service.generate(GameType.QUIZ, REQUEST);

        assertThat(generator.attempts).hasSize(2);
        assertThat(generator.attempts.get(1).previousErrors()).extracting(ValidationError::message)
                .containsExactly("Từ không có thật hoặc sai chính tả: \"dạp\"");
        assertThat(topics).containsOnly("Đếm con vật");
    }

    @Test
    void theLastTryIsNotReviewedAndAFailingReviewIsSkippedSoGenerationStillSucceeds() throws IOException {
        ScriptedGenerator lastTry = new ScriptedGenerator(validOutput(GameType.QUIZ));
        GameGenerationService noRetries = service(lastTry, 0, (game, topic) -> {
            throw new AssertionError("lần thử cuối không được rà");
        }, true);
        assertThat(noRetries.generate(GameType.QUIZ, REQUEST).gameType()).isEqualTo(GameType.QUIZ);

        ScriptedGenerator failingReview = new ScriptedGenerator(validOutput(GameType.QUIZ));
        GameGenerationService service = service(failingReview, 2, (game, topic) -> {
            throw new AiServiceUnavailableException("503");
        }, true);
        assertThat(service.generate(GameType.QUIZ, REQUEST).gameType()).isEqualTo(GameType.QUIZ);
        assertThat(failingReview.attempts).hasSize(1);
    }

    @Test
    void ifTheRetriesAfterAWordingReviewAllFailTheEarlierValidGameIsReturnedInsteadOfAnError() throws IOException {
        // Bước rà có thể báo nhầm: không được làm mất game đã qua 3 lớp chỉ vì các lần sinh lại hỏng.
        ScriptedGenerator generator = new ScriptedGenerator(validOutput(GameType.QUIZ), "{\"questions\":[]}", "không phải json");
        GameGenerationService service = service(generator, 2,
                (game, topic) -> List.of(new ValidationError("$.questions[0].questionText", "báo nhầm")), true);

        GameDsl game = service.generate(GameType.QUIZ, REQUEST);

        assertThat(game.gameType()).isEqualTo(GameType.QUIZ);
        assertThat(generator.attempts).hasSize(3);
    }

    @Test
    void theWordingReviewCanBeTurnedOff() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator(validOutput(GameType.QUIZ));
        GameGenerationService service = service(generator, 2, (game, topic) -> List.of(new ValidationError("$", "lỗi")), false);

        service.generate(GameType.QUIZ, REQUEST);

        assertThat(generator.attempts).hasSize(1);
    }

    @Test
    void curriculumEvidenceIsRetrievedOnceAndKeptUnchangedAcrossRetries() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator("{\"questions\":[]}", validArithmeticOutput());
        List<String> requestedTopics = new ArrayList<>();
        CurriculumContextProvider curriculum = (topic, subject, grade) -> {
            requestedTopics.add(topic);
            return CurriculumContextProvider.Evidence.found("[math-g1-007] Addition", math1Evidence("math-g1-007"));
        };
        service(generator, 2, moderation(false, false), curriculum, true).generate(GameType.QUIZ, ARITHMETIC_REQUEST);
        assertThat(requestedTopics).containsExactly(ARITHMETIC_REQUEST.topic());
        assertThat(generator.attempts).hasSize(2);
        assertThat(generator.attempts).extracting(GenerationAttempt::curriculumContext).containsOnly("[math-g1-007] Addition");
    }

    @Test
    void generationReturnsUnverifiedForQuestionFormsOutsideTheDeterministicPilot() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator(validOutput(GameType.QUIZ));
        CurriculumContextProvider curriculum = (topic, subject, grade) ->
                CurriculumContextProvider.Evidence.found("[math-g1-001] Counting", math1Evidence("math-g1-001"));
        assertThatThrownBy(() -> service(generator, 0, moderation(false, false), curriculum, true)
                .generate(GameType.QUIZ, REQUEST))
                .isInstanceOfSatisfying(com.aigameplatform.backend.exception.GeneratedContentUnverifiedException.class,
                        exception -> {
                            assertThat(exception.getErrorCode()).isEqualTo(
                                    com.aigameplatform.backend.exception.ErrorCode.GENERATED_CONTENT_UNVERIFIED);
                            assertThat(exception.reasonCode()).isEqualTo("QUESTION_NOT_MACHINE_CHECKABLE");
                        });
        assertThat(generator.attempts).hasSize(1);
    }

    @Test
    void anUnverifiedDraftCanRetryButOnlyADeterministicallyVerifiedRetryIsReturned() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator(validOutput(GameType.QUIZ), validArithmeticOutput());
        CurriculumContextProvider curriculum = (topic, subject, grade) ->
                CurriculumContextProvider.Evidence.found("[math-g1-007] Addition", math1Evidence("math-g1-007"));

        var result = service(generator, 1, moderation(false, false), curriculum, true)
                .generateResult(GameType.QUIZ, ARITHMETIC_REQUEST);

        assertThat(generator.attempts).hasSize(2);
        assertThat(generator.attempts.get(1).previousErrors()).extracting(e -> e.message())
                .contains("QUESTION_NOT_MACHINE_CHECKABLE");
        assertThat(result.review().reviewerModel()).isEqualTo("math-g1-quiz-deterministic-v1");
    }

    @Test
    void enabledRagReturnsUnverifiedWhenQuestionFormIsOutsideTheDeterministicPilot() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator(validOutput(GameType.QUIZ));
        CurriculumContextProvider curriculum = (topic, subject, grade) ->
                CurriculumContextProvider.Evidence.found("[math-g1-001] Counting");
        assertThatThrownBy(() -> service(generator, 0, moderation(false, false), curriculum, true)
                .generate(GameType.QUIZ, REQUEST))
                .isInstanceOf(com.aigameplatform.backend.exception.GeneratedContentUnverifiedException.class);
        assertThat(generator.attempts).hasSize(1);
    }

    @Test
    void aWrongExplicitArithmeticAnswerCannotBeApprovedByAReviewer() throws IOException {
        var gameOutput = (tools.jackson.databind.node.ObjectNode) MAPPER.readTree(validArithmeticOutput());
        var first = (tools.jackson.databind.node.ObjectNode) gameOutput.path("questions").get(0);
        first.put("correctIndex", 1);
        ScriptedGenerator generator = new ScriptedGenerator(MAPPER.writeValueAsString(gameOutput));
        CurriculumContextProvider curriculum = (topic, subject, grade) ->
                CurriculumContextProvider.Evidence.found("[math-g1-007] Addition", math1Evidence("math-g1-007"));
        assertThatThrownBy(() -> service(generator, 0, moderation(false, false), curriculum, true)
                .generate(GameType.QUIZ, ARITHMETIC_REQUEST)).isInstanceOf(AiGenerationTimeoutException.class);
        assertThat(generator.attempts).hasSize(1);
    }
    @Test
    void missingCurriculumEvidenceStillGeneratesTheGameWithoutCurriculumContext() throws IOException {
        for (CurriculumContextProvider curriculum : List.<CurriculumContextProvider>of(
                (topic, subject, grade) -> CurriculumContextProvider.Evidence.insufficient(),
                (topic, subject, grade) -> { throw new CurriculumEvidenceNotFoundException("not found"); },
                (topic, subject, grade) -> {
                    throw new com.aigameplatform.backend.exception.CurriculumClarificationRequiredException("unclear");
                })) {
            ScriptedGenerator generator = new ScriptedGenerator(validOutput(GameType.QUIZ));

            var service = service(generator, 0, moderation(false, false), curriculum, true);
            var reviewed = new java.util.concurrent.atomic.AtomicInteger();
            service.setGeneratedContentReviewer((game, topic, evidence) -> {
                reviewed.incrementAndGet();
                return new GeneratedContentReviewer.Result(List.of(),
                        com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview.unavailable(), true);
            });

            var result = service.generateResult(GameType.QUIZ, REQUEST);

            assertThat(result.game()).isNotNull();
            assertThat(reviewed).hasValue(1);
            assertThat(generator.attempts).extracting(GenerationAttempt::curriculumContext).containsOnlyNulls();
        }
    }

    @Test
    void curriculumRetrievalErrorsFailClosedBeforeCallingTheGenerator() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator(validOutput(GameType.QUIZ));
        var calls = new java.util.concurrent.atomic.AtomicInteger();
        CurriculumContextProvider curriculum = (topic, subject, grade) -> {
            calls.incrementAndGet();
            throw new IllegalStateException("database unavailable");
        };

        assertThatThrownBy(() -> service(generator, 2, moderation(false, false), curriculum, true)
                .generate(GameType.QUIZ, REQUEST))
                .isInstanceOf(CurriculumServiceUnavailableException.class)
                .hasMessageContaining("chưa tra được chương trình học");
        assertThat(generator.attempts).isEmpty();
        assertThat(calls).hasValue(2);
    }

    @Test
    void clozeSentencesOutsideTheTeachersPassageAreRefused() throws IOException {
        String output = validOutput(GameType.VISUAL_CLOZE);
        ScriptedGenerator generator = new ScriptedGenerator(output, output);
        var request = new GameDslRequest("Đoạn văn cho sẵn: Sáng nay em đến trường thật sớm. Sân trường rộng và sạch.",
                Subject.VIETNAMESE, GradeLevel.GRADE_2);

        assertThatThrownBy(() -> service(generator, 1, moderation(false, false)).generate(GameType.VISUAL_CLOZE, request))
                .hasMessageContaining("đoạn văn");
        assertThat(generator.attempts).hasSize(2);
    }

    @Test
    void oneTransientCurriculumFailureIsRetried() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator(validOutput(GameType.QUIZ));
        var calls = new java.util.concurrent.atomic.AtomicInteger();
        CurriculumContextProvider curriculum = (topic, subject, grade) -> {
            if (calls.incrementAndGet() == 1) throw new IllegalStateException("database blip");
            return CurriculumContextProvider.Evidence.insufficient();
        };
        var service = service(generator, 0, moderation(false, false), curriculum, true);
        service.setGeneratedContentReviewer((game, topic, evidence) -> new GeneratedContentReviewer.Result(List.of(),
                com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview.unavailable(), true));

        assertThat(service.generate(GameType.QUIZ, REQUEST)).isNotNull();
        assertThat(calls).hasValue(2);
    }

    @Test
    void subjectsAndGradesWithoutADatasetAreGeneratedWithoutRetrieval() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator(validOutput(GameType.QUIZ));
        CurriculumContextProvider curriculum = (topic, subject, grade) -> {
            throw new AssertionError("Unsupported scope must not retrieve");
        };
        GameDslRequest outOfScope = new GameDslRequest("alphabet", Subject.ENGLISH, GradeLevel.GRADE_1);

        var service = service(generator, 0, moderation(false, false), curriculum, true);
        service.setGeneratedContentReviewer((game, topic, evidence) -> new GeneratedContentReviewer.Result(
                List.of(new com.aigameplatform.backend.service.validation.ValidationError("$", "Sai đáp án")),
                com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview.unavailable()));

        assertThatThrownBy(() -> service.generate(GameType.QUIZ, outOfScope))
                .isInstanceOf(com.aigameplatform.backend.exception.GeneratedContentUnverifiedException.class);
    }

    @Test
    void enabledRagWithoutProviderIsReportedUnavailable() {
        ScriptedGenerator generator = new ScriptedGenerator();

        assertThatThrownBy(() -> service(generator, 2, moderation(false, false), null, true)
                .generate(GameType.QUIZ, REQUEST))
                .isInstanceOf(CurriculumServiceUnavailableException.class)
                .hasMessageContaining("not configured");
        assertThat(generator.attempts).isEmpty();
    }

    @Test
    void textThatIsNotJsonIsAlsoRetried() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator("xin lỗi, tôi không làm được", validOutput(GameType.QUIZ));

        service(generator, 2).generate(GameType.QUIZ, REQUEST);

        assertThat(generator.attempts).hasSize(2);
        assertThat(generator.attempts.get(1).previousErrors()).extracting(e -> e.message())
                .anyMatch(message -> message.contains("JSON"));
    }

    @Test
    void givesUpAfterTheFirstTryPlusTwoRetries() {
        ScriptedGenerator generator = new ScriptedGenerator("{}", "{}", "{}");

        assertThatThrownBy(() -> service(generator, 2).generate(GameType.QUIZ, REQUEST))
                .isInstanceOf(AiGenerationTimeoutException.class).hasMessageContaining("3 lần");
        assertThat(generator.attempts).hasSize(3);
    }

    @Test
    void withZeroRetriesThereIsOnlyOneTry() {
        ScriptedGenerator generator = new ScriptedGenerator("{}");

        assertThatThrownBy(() -> service(generator, 0).generate(GameType.QUIZ, REQUEST))
                .isInstanceOf(AiGenerationTimeoutException.class);
        assertThat(generator.attempts).hasSize(1);
    }

    @Test
    void onlyTheFirstTenErrorsAreSentBack() throws IOException {
        String manyErrors = "{\"questions\":[" + String.join(",", Collections.nCopies(15, "{}")) + "]}";
        ScriptedGenerator generator = new ScriptedGenerator(manyErrors, validOutput(GameType.QUIZ));

        service(generator, 2).generate(GameType.QUIZ, REQUEST);

        assertThat(generator.attempts.get(1).previousErrors()).hasSize(10);
    }

    // ---- không an toàn và dịch vụ không dùng được: không thử lại ----

    @Test
    void unsafeContentIsRejectedAtOnceWithoutAskingTheAiAgain() throws IOException {
        String unsafe = validOutput(GameType.QUIZ).replace("Có mấy con mèo?", "Địt mẹ con nào?");
        ScriptedGenerator generator = new ScriptedGenerator(unsafe, validOutput(GameType.QUIZ));

        assertThatThrownBy(() -> service(generator, 2).generate(GameType.QUIZ, REQUEST))
                .isInstanceOf(UnsafeContentException.class);
        assertThat(generator.attempts).hasSize(1);
    }

    @Test
    void whenModerationCannotBeCheckedTheResultIsATimeoutWithoutRetrying() throws IOException {
        ScriptedGenerator generator = new ScriptedGenerator(validOutput(GameType.QUIZ), validOutput(GameType.QUIZ));

        assertThatThrownBy(() -> service(generator, 2, moderation(true, true)).generate(GameType.QUIZ, REQUEST))
                .isInstanceOf(AiGenerationTimeoutException.class).hasMessageContaining("an toàn");
        assertThat(generator.attempts).hasSize(1);
    }

    @Test
    void aFailingAiServiceIsATimeoutAndKeepsTheCause() {
        AiServiceUnavailableException failure = new AiServiceUnavailableException("hết quota");
        ScriptedGenerator generator = new ScriptedGenerator(failure);

        assertThatThrownBy(() -> service(generator, 2).generate(GameType.QUIZ, REQUEST))
                .isInstanceOf(AiGenerationTimeoutException.class).hasCause(failure);
        assertThat(generator.attempts).hasSize(1);
    }

    @Test
    void aMissingAiImplementationFailsClearlyInsteadOfAtStartup() {
        assertThatThrownBy(() -> service(null, 2).generate(GameType.QUIZ, REQUEST))
                .isInstanceOf(AiGenerationTimeoutException.class).hasMessageContaining("Chưa cấu hình");
    }

    @Test
    void aNegativeRetryCountIsRejected() {
        assertThatThrownBy(() -> service(new ScriptedGenerator(), -1)).isInstanceOf(IllegalArgumentException.class);
    }
}
