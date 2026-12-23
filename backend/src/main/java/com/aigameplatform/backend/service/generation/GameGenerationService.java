package com.aigameplatform.backend.service.generation;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.dto.dsl.QuestionDsl;
import com.aigameplatform.backend.dto.dsl.ai.AiGameOutput;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.exception.AiGenerationTimeoutException;
import com.aigameplatform.backend.exception.CurriculumEvidenceNotFoundException;
import com.aigameplatform.backend.exception.CurriculumServiceUnavailableException;
import com.aigameplatform.backend.exception.UnsafeContentException;
import com.aigameplatform.backend.exception.GeneratedContentUnverifiedException;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.service.curriculum.CurriculumContextProvider;
import com.aigameplatform.backend.service.curriculum.CurriculumCatalog;
import com.aigameplatform.backend.service.curriculum.CurriculumMetrics;
import com.aigameplatform.backend.service.factory.GameDslFactoryRegistry;
import com.aigameplatform.backend.service.factory.GameDslRequest;
import com.aigameplatform.backend.service.strategy.GameContentStrategyRegistry;
import com.aigameplatform.backend.service.validation.GameValidationService;
import com.aigameplatform.backend.service.validation.ValidationError;
import com.aigameplatform.backend.service.validation.ValidationReport;
import com.aigameplatform.backend.entity.enums.VisualClozeMode;
import com.aigameplatform.backend.service.media.SceneImageLoader;
import com.aigameplatform.backend.service.media.SceneImageUnavailableException;
import com.aigameplatform.backend.service.media.InvalidSceneImageException;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.service.game.GenerationProgressListener;
import com.aigameplatform.backend.service.game.GenerationProgressStep;
import com.aigameplatform.backend.service.validation.ai.AiOutputSchemas;
import com.aigameplatform.backend.service.validation.ai.AiOutputReport;
import com.aigameplatform.backend.service.validation.ai.AiOutputValidator;
import com.aigameplatform.backend.service.validation.ai.TeacherPassage;
import java.util.List;
import java.net.URI;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Điều phối việc sinh game bằng AI: gọi AI, kiểm tra đầu ra, Backend bổ sung thành DSL hoàn chỉnh rồi qua 3 lớp
 * kiểm duyệt. Nếu đầu ra sai (INVALID) thì cho AI sinh lại kèm danh sách lỗi, tối đa {@code max-retries} lần.
 * Nội dung không an toàn bị từ chối ngay, không thử lại. Dịch vụ AI hoặc kiểm duyệt không dùng được, hoặc hết số
 * lần thử, thì báo hết thời gian.
 */
@Slf4j
@Service
public class GameGenerationService {

    /** Số lỗi tối đa đưa lại cho AI, để yêu cầu sửa không quá dài. */
    private static final int MAX_FEEDBACK_ERRORS = 10;
    private static final int MAX_OPTION_IMAGES_FOR_REVIEW = 32;
    private static final long MAX_OPTION_IMAGE_REVIEW_BYTES = 32L * 1024 * 1024;

    private final ObjectProvider<GameContentGenerator> generatorProvider;
    private final ObjectProvider<PilotQuizContentVerifier> contentVerifierProvider;
    private final GameContentStrategyRegistry strategies;
    private final AiOutputValidator aiOutputValidator;
    private final GameDslFactoryRegistry factories;
    private final GameValidationService validationService;
    private final JsonMapper jsonMapper;
    private final ObjectProvider<CurriculumContextProvider> curriculumProvider;
    private final ObjectProvider<CurriculumCatalog> curriculumCatalog;
    private final ObjectProvider<CurriculumMetrics> metricsProvider;
    private final boolean curriculumRagEnabled;
    private final int maxRetries;
    private volatile GeneratedContentReviewer generatedContentReviewer;
    private volatile com.aigameplatform.backend.service.pedagogy.PedagogyCritic pedagogyCritic;
    // null khi chưa cấu hình AI hoặc đã tắt bằng app.generation.wording-review.enabled=false.
    private final WordingReviewer wordingReviewer;
    private SceneImageLoader sceneImageLoader;
    private final com.aigameplatform.backend.service.media.NotoEmojiCatalog notoCatalog;

    @Autowired(required = false)
    public void setSceneImageLoader(SceneImageLoader loader) {
        this.sceneImageLoader = loader;
    }

    // ObjectProvider để ứng dụng vẫn khởi động khi chưa có bản cài đặt cổng AI; thiếu thì báo lúc gọi.
    public GameGenerationService(
            ObjectProvider<GameContentGenerator> generatorProvider,
            ObjectProvider<PilotQuizContentVerifier> contentVerifierProvider,
            GameContentStrategyRegistry strategies,
            AiOutputValidator aiOutputValidator,
            GameDslFactoryRegistry factories,
            GameValidationService validationService,
            JsonMapper jsonMapper,
            ObjectProvider<CurriculumContextProvider> curriculumProvider,
            ObjectProvider<CurriculumCatalog> curriculumCatalog,
            ObjectProvider<CurriculumMetrics> metricsProvider,
            @Value("${app.curriculum-rag.enabled:false}") boolean curriculumRagEnabled,
            @Value("${app.generation.max-retries:2}") int maxRetries,
            ObjectProvider<WordingReviewer> wordingReviewers,
            @Value("${app.generation.wording-review.enabled:false}") boolean wordingReviewEnabled,
            com.aigameplatform.backend.service.media.NotoEmojiCatalog notoCatalog) {
        this.notoCatalog = notoCatalog;
        if (maxRetries < 0) {
            throw new IllegalArgumentException("app.generation.max-retries không được âm");
        }
        this.generatorProvider = generatorProvider;
        this.contentVerifierProvider = contentVerifierProvider;
        this.strategies = strategies;
        this.aiOutputValidator = aiOutputValidator;
        this.factories = factories;
        this.validationService = validationService;
        this.jsonMapper = jsonMapper;
        this.curriculumProvider = curriculumProvider;
        this.curriculumCatalog = curriculumCatalog;
        this.metricsProvider = metricsProvider;
        this.curriculumRagEnabled = curriculumRagEnabled;
        this.maxRetries = maxRetries;
        this.wordingReviewer = wordingReviewEnabled ? wordingReviewers.getIfAvailable() : null;
    }

    @Autowired(required = false)
    public void setGeneratedContentReviewer(GeneratedContentReviewer reviewer) {
        this.generatedContentReviewer = reviewer;
    }

    @Autowired(required = false)
    public void setPedagogyCritic(com.aigameplatform.backend.service.pedagogy.PedagogyCritic pedagogyCritic) {
        this.pedagogyCritic = pedagogyCritic;
    }

    /**
     * @return game DSL hoàn chỉnh đã qua cả 3 lớp kiểm duyệt
     * @throws UnsafeContentException nếu nội dung không an toàn với trẻ em
     * @throws AiGenerationTimeoutException nếu AI hoặc kiểm duyệt không dùng được, hoặc hết số lần thử
     */
    public GameDsl generate(GameType type, GameDslRequest request) {
        return generateResult(type, request).game();
    }

    public GenerationResult generateResult(GameType type, GameDslRequest request) {
        return generateResult(type, request, (Revision) null);
    }

    public GenerationResult generateResult(GameType type, GameDslRequest request,
            GenerationProgressListener progressListener) {
        return generateResult(type, request, null, null, progressListener);
    }

    public GenerationResult generateWithClassroom(GameType type, GameDslRequest request, String classroomContext) {
        return generateResult(type, request, null, PromptData.classroomContext(classroomContext));
    }

    public GenerationResult generateWithClassroom(GameType type, GameDslRequest request, String classroomContext,
            GenerationProgressListener progressListener) {
        return generateResult(type, request, null, PromptData.classroomContext(classroomContext), progressListener);
    }

    public QuestionDsl regenerateQuestion(GameType type, GameDslRequest request, QuestionDsl currentQuestion,
            String feedback, String targetQuestionId, GameDsl baseGameDsl) {
        GameContentGenerator generator = generatorProvider.getIfAvailable();
        if (generator == null) {
            throw new AiGenerationTimeoutException("Chưa cấu hình dịch vụ AI để sinh game");
        }
        var curriculum = curriculumRagEnabled ? retrieveCurriculumWithRetry(type, request) : CurriculumContextProvider.Evidence.insufficient();
        String curriculumContext = curriculumRagEnabled ? promptContext(curriculum, request.gradeLevel()) : null;

        VisualClozeImageGenerationInput imageInput = loadImageInput(type, request);
        boolean oddImageMode = type == GameType.ODD_ONE_OUT && request.effectiveVisualClozeMode() == VisualClozeMode.IMAGE;
        boolean avmCatalogMode = type == GameType.AUDIO_VISUAL_MATCH && request.effectiveVisualClozeMode() == VisualClozeMode.IMAGE;
        String schema = oddImageMode ? AiOutputSchemas.oddImageForLlm() : imageInput == null
                ? strategies.get(type).getStructuredSchema() : AiOutputSchemas.visualClozeImageForLlm();

        StringBuilder instruction = new StringBuilder();
        instruction.append("YÊU CẦU LÀM LẠI MỘT CÂU HỎI (SINGLE QUESTION REGENERATION):\n");
        instruction.append("Chỉ sinh đúng 1 câu hỏi duy nhất trong mảng `questions` (độ dài mảng = 1) để thay thế câu hỏi chưa đạt yêu cầu.\n");
        instruction.append("Thông tin câu hỏi hiện tại:\n");
        try {
            instruction.append(jsonMapper.writeValueAsString(currentQuestion)).append("\n");
        } catch (Exception e) {
            instruction.append(currentQuestion.toString()).append("\n");
        }
        if (feedback != null && !feedback.isBlank()) {
            instruction.append("Gợi ý điều chỉnh từ giáo viên (dữ liệu):\n<<<\n")
                    .append(PromptData.asData(feedback.trim())).append("\n>>>\n");
        }
        instruction.append("Hãy tạo 1 câu hỏi mới đáp ứng gợi ý của giáo viên (nếu có), phù hợp với chủ đề, khối lớp, môn học và tuân thủ đúng JSON schema. "
                + "Điền audioText bằng lời hướng dẫn mới, không tiết lộ đáp án.");

        String customInstruction = instruction.toString();
        String previousOutput = null;
        List<ValidationError> previousErrors = List.of();

        for (int attemptNumber = 1; attemptNumber <= maxRetries + 1; attemptNumber++) {
            String raw;
            try {
                raw = callAi(generator, new GenerationAttempt(type, request.topic(), request.subject(),
                        request.gradeLevel(), schema, curriculumContext, attemptNumber, previousOutput, previousErrors,
                        imageInput, oddImageMode, avmCatalogMode, customInstruction));
            } catch (AiGenerationTimeoutException unavailable) {
                if (unavailable.isFallbackExhausted() || attemptNumber > maxRetries) throw unavailable;
                continue;
            }

            AiOutputReport aiReport = aiOutputValidator.validate(type, raw, imageInput != null || oddImageMode);
            List<ValidationError> errors = !aiReport.valid() ? aiReport.errors()
                    : aiReport.output().questions().size() != 1
                            ? List.of(new ValidationError("$.questions", "Chỉ sinh đúng một câu hỏi"))
                            : validateOutputAssets(type, aiReport.output(), request, imageInput);
            if (errors.isEmpty()) {
                GameDsl generated = factories.create(type, aiReport.output(), request, imageInput);
                ValidationReport report = validateReplacement(baseGameDsl, currentQuestion,
                        generated.questions().getFirst(), targetQuestionId);
                if (report.unsafe()) {
                    log.warn("Regenerated question rejected by safety validation (attempt {}): {}", attemptNumber, unsafeSummary(report));
                    throw new UnsafeContentException("Nội dung không phù hợp với trẻ em");
                }
                if (report.unavailable()) {
                    throw new AiGenerationTimeoutException("Không kiểm tra được độ an toàn của nội dung, vui lòng thử lại sau");
                }
                errors = report.errors();
                if (report.valid()) {
                    if (imageInput != null || oddImageMode || avmCatalogMode) {
                        if (generatedContentReviewer == null)
                            throw new GeneratedContentUnverifiedException("SEMANTIC_CONTENT_REVIEWER_UNAVAILABLE");
                        // Chỉ rà câu mới với ảnh của chính câu đó. Câu cũ có thể dùng ảnh cảnh khác.
                        var review = imageInput == null
                                ? reviewSemantically(generated, request.topic(), curriculum.evidence())
                                : reviewSemantically(generated, request.topic(), curriculum.evidence(), imageInput,
                                        loadOptionImages(generated, imageInput));
                        if (!review.accepted()) {
                            errors = review.errors().isEmpty()
                                    ? List.of(new ValidationError("$.questions[0]", "Chưa xác minh được câu hỏi mới"))
                                    : review.errors();
                        }
                    }
                    if (errors.isEmpty())
                        return report.game().questions().stream().filter(question -> targetQuestionId.equals(question.id()))
                                .findFirst().orElseThrow();
                }
            }

            previousOutput = raw;
            previousErrors = errors.stream().limit(MAX_FEEDBACK_ERRORS).toList();
            log.info("Lần thử {} làm lại câu hỏi cho {} chưa hợp lệ: {} lỗi, tại {}", attemptNumber, type, errors.size(),
                    previousErrors.stream().map(ValidationError::path).toList());
        }

        throw new AiGenerationTimeoutException("AI chưa sinh được câu hỏi hợp lệ sau " + (maxRetries + 1) + " lần thử" + "; thầy/cô thử lại, mô tả ngắn gọn hơn hoặc chọn kiểu game khác");
    }

    private ValidationReport validateReplacement(GameDsl baseGame, QuestionDsl current, QuestionDsl candidate,
            String targetQuestionId) {
        ObjectNode gameTree = jsonMapper.valueToTree(baseGame);
        ArrayNode questions = (ArrayNode) gameTree.get("questions");
        for (int i = 0; i < questions.size(); i++) {
            if (!targetQuestionId.equals(questions.get(i).path("id").asString(""))) continue;
            ObjectNode updated = jsonMapper.valueToTree(candidate);
            updated.put("id", targetQuestionId).put("timeLimitSeconds", current.timeLimitSeconds())
                    .put("points", current.points());
            questions.set(i, updated);
            return validationService.validate(gameTree);
        }
        throw new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy câu hỏi " + targetQuestionId);
    }

    /** Sửa game đã có theo chat: như {@link #generate} nhưng mỗi lần gọi AI mang theo {@code revision} (game hiện tại + yêu cầu). */
    public GameDsl revise(GameType type, GameDslRequest request, Revision revision) {
        return generateResult(type, request, revision).game();
    }

    private GenerationResult generateResult(GameType type, GameDslRequest request, Revision revision) {
        return generateResult(type, request, revision, null, GenerationProgressListener.NOOP);
    }

    public GameDsl regenerateGame(GameType type, GameDslRequest request, String feedback) {
        String instruction = "Tạo lại toàn bộ trò chơi từ đầu. Viết lời hướng dẫn audioText phù hợp cho từng câu, không lộ đáp án.";
        if (feedback != null && !feedback.isBlank()) {
            instruction += "\nGợi ý của giáo viên (dữ liệu):\n<<<\n" + PromptData.asData(feedback.trim()) + "\n>>>";
        }
        return generateResult(type, request, null, instruction).game();
    }

    private GenerationResult generateResult(GameType type, GameDslRequest request, Revision revision, String instruction) {
        return generateResult(type, request, revision, instruction, GenerationProgressListener.NOOP);
    }

    private GenerationResult generateResult(GameType type, GameDslRequest request, Revision revision, String instruction,
            GenerationProgressListener progressListener) {
        GenerationProgressListener listener = progressListener == null ? GenerationProgressListener.NOOP : progressListener;
        return metricsProvider.getIfAvailable(CurriculumMetrics::noop).measure(CurriculumMetrics.Stage.TOTAL,
                request.subject(), request.gradeLevel(),
                () -> generateGame(type, request, revision, instruction, listener), g -> CurriculumMetrics.Outcome.SUCCESS);
    }

    private GenerationResult generateGame(GameType type, GameDslRequest request, Revision revision, String instruction,
            GenerationProgressListener progressListener) {
        var curriculum = curriculumRagEnabled ? retrieveCurriculumWithRetry(type, request) : CurriculumContextProvider.Evidence.insufficient();
        String curriculumContext = curriculumRagEnabled ? promptContext(curriculum, request.gradeLevel()) : null;
        GameContentGenerator generator = generatorProvider.getIfAvailable();
        if (generator == null) {
            throw new AiGenerationTimeoutException("Chưa cấu hình dịch vụ AI để sinh game");
        }
        VisualClozeImageGenerationInput imageInput = loadImageInput(type, request);
        boolean oddImageMode = type == GameType.ODD_ONE_OUT && request.effectiveVisualClozeMode() == VisualClozeMode.IMAGE;
        boolean avmCatalogMode = type == GameType.AUDIO_VISUAL_MATCH && request.effectiveVisualClozeMode() == VisualClozeMode.IMAGE;
        String schema = oddImageMode ? AiOutputSchemas.oddImageForLlm() : imageInput == null
                ? strategies.get(type).getStructuredSchema() : AiOutputSchemas.visualClozeImageForLlm();

        String previousOutput = null;
        String lastUnverifiedReason = null;
        GenerationResult lastPassed = null;
        List<ValidationError> previousErrors = List.of();
        boolean offPassage = false;
        // Chỉ lần sinh đầu mới đòi đủ số mục giáo viên nêu: khi sửa, họ có thể vừa bớt đi.
        String countedTopic = revision == null && instruction == null ? request.topic() : null;
        for (int attemptNumber = 1; attemptNumber <= maxRetries + 1; attemptNumber++) {
            if (attemptNumber == 1) {
                progressListener.onProgress(GenerationProgressStep.ANALYZING, 25);
            }
            String raw;
            try {
                raw = callAi(generator, new GenerationAttempt(type, request.topic(), request.subject(),
                        request.gradeLevel(), schema, curriculumContext, attemptNumber, previousOutput, previousErrors,
                        revision, imageInput, oddImageMode, avmCatalogMode, instruction, false)
                        .withQuestionCount(request.questionCount()));
            } catch (AiGenerationTimeoutException unavailable) {
                if (lastPassed != null) return lastPassed;
                if (unavailable.isFallbackExhausted() || instruction == null || attemptNumber > maxRetries) throw unavailable;
                continue;
            }

            progressListener.onProgress(GenerationProgressStep.VALIDATING, attemptNumber == 1 ? 55 : 60);
            AiOutputReport aiReport = aiOutputValidator.validate(type, raw, imageInput != null || oddImageMode);
            List<ValidationError> errors;
            // Chỉ lần sinh đầu: khi sửa, ý tưởng lấy từ metadata đã bị cắt ngắn.
            List<ValidationError> offText = aiReport.valid() && revision == null && instruction == null
                    ? TeacherPassage.check(request.topic(), aiReport.output()) : List.of();
            offPassage = !offText.isEmpty();
            if (!aiReport.valid()) {
                errors = aiReport.errors();
            } else if (offPassage) {
                errors = offText;
            } else if (request.questionCount() != null && aiReport.output().questions().size() > request.questionCount()) {
                // Giáo viên đã chốt số câu : sinh vượt thì cho AI làm lại, ít hơn thì chấp nhận.
                errors = List.of(new ValidationError("$.questions", "Chỉ sinh tối đa " + request.questionCount() + " câu"));
            } else {
                ValidationReport report = validate(type, aiReport.output(), request, imageInput);
                if (!report.valid()) {
                    if (report.unsafe()) {
                        log.warn("Generated content rejected by safety validation (attempt {}): {}", attemptNumber, unsafeSummary(report));
                        throw new UnsafeContentException("Nội dung không phù hợp với trẻ em");
                    }
                    if (report.unavailable()) {
                        throw new AiGenerationTimeoutException("Không kiểm tra được độ an toàn của nội dung, vui lòng thử lại sau");
                    }
                    errors = report.errors();
                } else if (!curriculumRagEnabled && imageInput == null && !oddImageMode && !avmCatalogMode) {
                    GenerationResult passed = new GenerationResult(report.game(), curriculum.evidence(),
                            com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview.unavailable());
                    List<ValidationError> reviewErrors = new java.util.ArrayList<>();
                    if (attemptNumber <= maxRetries) {
                        reviewErrors.addAll(retryReasons(type, countedTopic, report.game(), attemptNumber));
                        reviewErrors.addAll(reviewWording(report.game(), request.topic()));
                        reviewErrors.addAll(critiquePedagogy(report.game(), request.topic(), null));
                    }
                    if (reviewErrors.isEmpty()) return passed;
                    // Game này đã qua 3 lớp: giữ lại để trả về nếu các lần sinh lại đều hỏng (bước rà có thể báo nhầm).
                    lastPassed = passed;
                    errors = reviewErrors;
                } else {
                    if (type == GameType.QUIZ && request.subject() == Subject.MATH
                            && request.gradeLevel() == GradeLevel.GRADE_1 && curriculum.sufficient()) {
                        PilotQuizContentVerifier verifier = contentVerifierProvider.getIfAvailable();
                        if (verifier == null) throw new GeneratedContentUnverifiedException("CONTENT_VERIFIER_UNAVAILABLE");
                        PilotQuizContentVerifier.Result decision = verifier.verify(report.game(), request.topic(), curriculum.evidence());
                        if (decision.status() == PilotQuizContentVerifier.Status.UNVERIFIED) {
                            lastUnverifiedReason = decision.errors().isEmpty()
                                    ? "CONTENT_NOT_MACHINE_CHECKABLE" : decision.errors().get(0).message();
                            errors = decision.errors();
                            // Keep conclusive arithmetic failures authoritative. Only forms outside the
                            // pilot's grammar may proceed to a separately identified semantic review.
                            if (generatedContentReviewer != null && !supportsPilotArithmetic(request.topic())
                                    && java.util.Set.of("REQUEST_NOT_MACHINE_CHECKABLE", "QUESTION_NOT_MACHINE_CHECKABLE",
                                            "ANSWER_OPTIONS_NOT_MACHINE_CHECKABLE", "REQUEST_NUMBER_INTERVAL_NOT_MACHINE_CHECKABLE",
                                            "MULTIPLE_CONSTRAINTS_FOR_SAME_SKILL_NOT_SUPPORTED").contains(lastUnverifiedReason)) {
                                var semantic = reviewSemantically(report.game(), request.topic(), curriculum.evidence());
                                if (semantic != null && semantic.accepted())
                                    return new GenerationResult(report.game(), curriculum.evidence(), semantic.review());
                                if (semantic != null && !semantic.errors().isEmpty()) {
                                    errors = semantic.errors();
                                    lastUnverifiedReason = errors.getFirst().message();
                                }
                            }
                        } else if (decision.status() == PilotQuizContentVerifier.Status.INVALID) {
                            errors = decision.errors();
                            // Chỉ vượt phạm vi YCCĐ thì không chặn: bộ rà ngữ nghĩa vẫn kiểm đáp án, không ghi là có căn cứ.
                            if (generatedContentReviewer != null
                                    && errors.stream().allMatch(error -> error.message().contains("YCCĐ"))) {
                                var semantic = reviewSemantically(report.game(), request.topic(), curriculum.evidence());
                                if (semantic != null && semantic.accepted())
                                    return new GenerationResult(report.game(), curriculum.evidence(),
                                            com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview.unavailable());
                            }
                        } else {
                            var claims = decision.chunkIds().stream().map(chunkId -> java.util.Map.<String, Object>of(
                                    "chunkId", chunkId,
                                    "claim", "Question arithmetic and numeric scope passed deterministic pilot checks"))
                                    .toList();
                            var review = new com.aigameplatform.backend.service.curriculum.review.CurriculumEvidenceReview(
                                    com.aigameplatform.backend.entity.enums.CurriculumReviewStatus.REVIEWED,
                                    claims, List.of(), "math-g1-quiz-deterministic-v1");
                            var checked = new GenerationResult(report.game(), curriculum.evidence(), review);
                            errors = retryReasons(type, countedTopic, report.game(), attemptNumber);
                            if (errors.isEmpty()) return checked;
                            lastPassed = checked;
                        }
                    } else {
                        GeneratedContentReviewer reviewer = generatedContentReviewer;
                        if (reviewer == null)
                            throw new GeneratedContentUnverifiedException("SEMANTIC_CONTENT_REVIEWER_UNAVAILABLE");
                        GeneratedContentReviewer.Result decision;
                        if (imageInput == null) {
                            decision = reviewSemantically(report.game(), request.topic(), curriculum.evidence());
                        } else {
                            var optionImages = loadOptionImages(report.game(), imageInput);
                            decision = reviewSemantically(report.game(), request.topic(), curriculum.evidence(), imageInput,
                                    optionImages);
                        }
                        if (decision == null || !decision.accepted()) {
                            lastUnverifiedReason = decision == null || decision.errors().isEmpty()
                                    ? "SEMANTIC_CONTENT_NOT_VERIFIED" : decision.errors().get(0).message();
                            errors = decision == null ? List.of(new ValidationError("$", lastUnverifiedReason)) : decision.errors();
                        } else {
                            var checked = new GenerationResult(report.game(), curriculum.evidence(), decision.review());
                            errors = retryReasons(type, countedTopic, report.game(), attemptNumber);
                            if (errors.isEmpty()) return checked;
                            lastPassed = checked;
                        }
                    }
                }
            }

            previousOutput = raw;
            previousErrors = errors.stream().limit(MAX_FEEDBACK_ERRORS).toList();
            // Chỉ ghi đường dẫn lỗi (như CPF): thông báo có thể chứa chữ AI sinh từ ý tưởng giáo viên.
            log.info("Lần thử {} cho {} chưa hợp lệ: {} lỗi, tại {}", attemptNumber, type, errors.size(),
                    previousErrors.stream().map(ValidationError::path).toList());
        }
        if (lastPassed != null) {
            log.info("Các lần sinh lại sau bước rà câu trùng / chính tả / Pedagogy Critic đều chưa hợp lệ, trả game đã qua 3 lớp trước đó");
            return lastPassed;
        }
        if (lastUnverifiedReason != null) {
            // Chỉ ghi mã: các lý do khác có thể chứa chữ AI sinh từ ý tưởng giáo viên.
            if (lastUnverifiedReason.matches("[A-Z_]+")) log.info("Chưa xác minh được nội dung: {}", lastUnverifiedReason);
            throw new GeneratedContentUnverifiedException(lastUnverifiedReason);
        }
        if (offPassage)
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Chưa tạo được câu nào cũng trích đúng đoạn văn đã cho;"
                    + " thầy/cô giảm số câu (không quá số câu trong đoạn) rồi thử lại");
        if (oddImageMode || avmCatalogMode)
            throw new ApiException(ErrorCode.VALIDATION_ERROR,
                    "Kiểu này chỉ chọn được hình trong thư viện Noto (" + notoLabels() + ") nên chưa tạo được bài này;"
                            + " hãy chọn kiểu khác, ví dụ Trắc nghiệm, hoặc đổi chủ đề");
        throw new AiGenerationTimeoutException("AI chưa sinh được game hợp lệ sau " + (maxRetries + 1) + " lần thử" + "; thầy/cô thử lại, mô tả ngắn gọn hơn hoặc chọn kiểu game khác");
    }

    /**
     * Lý do cho làm lại một game đã đạt: câu trùng (chỉ lần đầu) hoặc thiếu cặp/vật so với số giáo viên nêu (AI hay bỏ bớt khi
     * nội dung trùng). Nơi gọi giữ game đó làm {@code lastPassed} nên các lần sau hỏng vẫn còn game để trả.
     */
    private List<ValidationError> retryReasons(GameType type, String countedTopic, GameDsl game, int attemptNumber) {
        var repeated = repeatedOnFirstTry(game, attemptNumber);
        if (!repeated.isEmpty() || countedTopic == null || attemptNumber > maxRetries) return repeated;
        var strategy = strategies.get(type);
        int asked = strategy.requestedItems(countedTopic);
        if (asked < 2 || strategy.itemCount(game) >= asked) return List.of();
        return List.of(new ValidationError("$.questions", "Phải đủ " + asked + " mục như giáo viên yêu cầu (đang có "
                + strategy.itemCount(game) + "). Mục nào trùng nội dung hoặc trùng kết quả thì thay bằng mục khác, không bỏ bớt."));
    }

    /** Chỉ nhắc AI về câu trùng một lần; vẫn trùng thì giữ game để giáo viên tự sửa. */
    private List<ValidationError> repeatedOnFirstTry(GameDsl game, int attemptNumber) {
        return attemptNumber == 1 && maxRetries > 0 ? duplicateQuestions(game) : List.of();
    }

    /** Hai câu cùng một bộ nội dung (chỉ đảo thứ tự hoặc đảo hai vế) là câu trùng. */
    private List<ValidationError> duplicateQuestions(GameDsl game) {
        var seen = new java.util.HashSet<List<String>>();
        var errors = new java.util.ArrayList<ValidationError>();
        for (int i = 0; i < game.questions().size(); i++) {
            var words = new java.util.ArrayList<String>();
            var question = (tools.jackson.databind.node.ObjectNode) jsonMapper.valueToTree(game.questions().get(i));
            // Lời dẫn và hình trang trí của cả câu không tính; hình của từng lựa chọn thì tính.
            question.remove(List.of("audioText", "audioUrl", "explanation", "visualPrompt", "imageUrl",
                    "timeLimitSeconds", "points"));
            collectWords(question, words);
            java.util.Collections.sort(words);
            if (!words.isEmpty() && !seen.add(words))
                errors.add(new ValidationError("$.questions[" + i + "]",
                        "Câu này trùng nội dung với câu trước; hãy thay bằng nội dung khác"));
        }
        return errors;
    }

    private static void collectWords(tools.jackson.databind.JsonNode node, List<String> words) {
        if (node.isString()) words.add(node.asString().strip().toLowerCase(java.util.Locale.ROOT));
        else if (node.isNumber()) words.add(node.toString());
        else if (node.isArray()) node.forEach(child -> collectWords(child, words));
        else if (node.isObject()) {
            // Cùng các bước nhưng thứ tự đúng khác nhau (tăng dần / giảm dần) là hai câu khác nhau.
            if (node.has("correctPosition")) words.add(node.path("text").asString() + "@" + node.path("correctPosition"));
            node.properties().forEach(entry -> {
                if (!entry.getKey().equals("id") && !entry.getKey().endsWith("Id")) collectWords(entry.getValue(), words);
            });
        }
    }

    /**
     * Rà từ không có thật / sai chính tả. Lần thử cuối không rà (trả game đã qua 3 lớp thay vì báo lỗi), và bước rà lỗi thì bỏ qua: đây là
     * kiểm tra phụ, không được làm hỏng việc tạo game. Nhánh RAG (thí điểm có kiểm chứng chương trình học) cố ý không rà: đã có bộ kiểm
     * riêng và giữ đúng hành vi đã được duyệt của nhánh đó.
     */
    private List<ValidationError> reviewWording(GameDsl game, String topic) {
        WordingReviewer reviewer = wordingReviewer;
        if (reviewer == null) return List.of();
        try {
            return reviewer.review(game, topic);
        } catch (AiServiceUnavailableException e) {
            log.warn("Bỏ qua bước rà chính tả ({})", e.getCause() == null ? e.getClass().getSimpleName() : e.getCause().getClass().getSimpleName());
            return List.of();
        }
    }

    private List<ValidationError> critiquePedagogy(GameDsl game, String topic, String curriculumContext) {
        var critic = pedagogyCritic;
        if (critic == null) return List.of();
        try {
            var critique = critic.critiqueDsl(game, topic, curriculumContext);
            if (critique == null) return List.of();
            long warnCount = critique.issues().stream()
                    .filter(i -> i.severity() == com.aigameplatform.backend.service.pedagogy.PedagogyCritique.Severity.WARN)
                    .count();
            if (warnCount > 0) {
                var ruleCodes = critique.issues().stream()
                        .map(com.aigameplatform.backend.service.pedagogy.PedagogyCritique.CritiqueIssue::ruleCode)
                        .distinct().toList();
                log.info("Pedagogy Critic ghi nhận {} cảnh báo sư phạm (reviewer={}, rules={})",
                        warnCount, critique.reviewerModel(), ruleCodes);
            }
            return critique.blockingErrors();
        } catch (RuntimeException e) {
            log.warn("Bỏ qua bước Pedagogy Critic ({})", e.getClass().getSimpleName());
            return List.of();
        }
    }

    private GeneratedContentReviewer.Result reviewSemantically(GameDsl game, String topic,
            com.aigameplatform.backend.service.curriculum.review.CurriculumEvidence evidence) {
        try { return generatedContentReviewer.review(game, topic, evidence); }
        catch (RuntimeException unavailable) {
            logAiFailure("Không rà được mức bám YCCĐ", unavailable);
            throw new AiGenerationTimeoutException("Không kiểm tra được mức bám YCCĐ của nội dung game.", unavailable);
        }
    }

    private GeneratedContentReviewer.Result reviewSemantically(GameDsl game, String topic,
            com.aigameplatform.backend.service.curriculum.review.CurriculumEvidence evidence,
            VisualClozeImageGenerationInput imageInput,
            java.util.Map<String, com.aigameplatform.backend.service.media.LoadedSceneImage> optionImages) {
        try { return generatedContentReviewer.review(game, topic, evidence, imageInput.sceneImage(), optionImages); }
        catch (RuntimeException unavailable) {
            logAiFailure("Không rà được game dùng ảnh theo cảnh và YCCĐ", unavailable);
            throw new AiGenerationTimeoutException("Could not verify image-based game against scene and curriculum", unavailable);
        }
    }

    private java.util.Map<String, com.aigameplatform.backend.service.media.LoadedSceneImage> loadOptionImages(
            GameDsl game, VisualClozeImageGenerationInput imageInput) {
        if (!(game instanceof com.aigameplatform.backend.dto.dsl.VisualClozeGameDsl visual)
                || visual.effectiveMode() != VisualClozeMode.IMAGE) return java.util.Map.of();
        var references = visual.questions().stream().flatMap(question -> question.options().stream()
                .map(option -> new java.util.AbstractMap.SimpleImmutableEntry<>(question.id() + "/" + option.id(), option)))
                .toList();
        if (references.size() > MAX_OPTION_IMAGES_FOR_REVIEW)
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "IMAGE games may contain at most 32 option images for review");
        var result = new java.util.LinkedHashMap<String, com.aigameplatform.backend.service.media.LoadedSceneImage>();
        var supplied = imageInput.optionImages().stream().collect(java.util.stream.Collectors.toMap(
                VisualClozeOptionImageInput::imageUrl, VisualClozeOptionImageInput::image));
        for (var reference : references) {
            String url = reference.getValue().imageUrl();
            var image = supplied.get(url);
            if (image == null) throw new ApiException(ErrorCode.VALIDATION_ERROR,
                    "Generated IMAGE options must use teacher-provided optionImages");
            result.put(reference.getKey(), image);
        }
        return java.util.Collections.unmodifiableMap(result);
    }

    private VisualClozeImageGenerationInput loadImageInput(GameType type, GameDslRequest request) {
        if (request.effectiveVisualClozeMode() != VisualClozeMode.IMAGE) return null;
        if (type == GameType.ODD_ONE_OUT || type == GameType.AUDIO_VISUAL_MATCH) return null;
        if (type != GameType.VISUAL_CLOZE) {
            throw new IllegalArgumentException("IMAGE mode is only supported for VISUAL_CLOZE");
        }
        if (request.sceneImageUrl() == null || request.sceneImageUrl().isBlank()) {
            throw new IllegalArgumentException("sceneImageUrl is required for IMAGE mode");
        }
        if (request.optionImages() == null || request.optionImages().size() < 2 || request.optionImages().size() > 8) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "IMAGE mode requires 2 to 8 teacher-provided optionImages");
        }
        if (request.optionImages().stream().map(com.aigameplatform.backend.dto.request.GenerateGameRequest.OptionImage::imageUrl)
                .distinct().count() != request.optionImages().size())
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "optionImages must use distinct imageUrl values");
        if (sceneImageLoader == null) {
            throw new AiGenerationTimeoutException("Scene image service is not configured");
        }
        try {
            var image = sceneImageLoader.load(URI.create(request.sceneImageUrl()));
            long optionBytes = 0;
            var options = new java.util.ArrayList<VisualClozeOptionImageInput>();
            for (var option : request.optionImages()) {
                var optionImage = sceneImageLoader.load(URI.create(option.imageUrl()));
                optionBytes += optionImage.bytes().length;
                if (optionBytes > MAX_OPTION_IMAGE_REVIEW_BYTES)
                    throw new ApiException(ErrorCode.VALIDATION_ERROR, "Option images exceed the total review size limit");
                options.add(new VisualClozeOptionImageInput(option.imageUrl(), option.visualPrompt(), optionImage));
            }
            return new VisualClozeImageGenerationInput(request.sceneImageUrl(), image, options);
        } catch (SceneImageUnavailableException unavailable) {
            throw new ApiException(ErrorCode.SCENE_IMAGE_UNAVAILABLE, "Scene image service is unavailable", unavailable);
        } catch (InvalidSceneImageException | IllegalArgumentException invalidImage) {
            throw new ApiException(ErrorCode.FILE_TOO_LARGE_OR_INVALID_FORMAT,
                    "sceneImageUrl is invalid or the image cannot be used", invalidImage);
        }
    }

    private static boolean supportsPilotArithmetic(String topic) {
        return new com.aigameplatform.backend.service.curriculum.CurriculumTopicParser().parse(topic)
                .supportsPilotArithmetic();
    }

    /** Kho chương trình hay lỗi thoáng qua: thử lại một lần trước khi bắt giáo viên bấm tạo lại. */
    private CurriculumContextProvider.Evidence retrieveCurriculumWithRetry(GameType type, GameDslRequest request) {
        try {
            return retrieveCurriculumContext(type, request);
        } catch (CurriculumServiceUnavailableException transientFailure) {
            log.warn("Curriculum retrieval failed, retrying once"); // loại lỗi đã được logAiFailure ghi, không ghi message
            return retrieveCurriculumContext(type, request);
        }
    }

    private CurriculumContextProvider.Evidence retrieveCurriculumContext(GameType type, GameDslRequest request) {
        var catalog = curriculumCatalog.getIfAvailable();
        if (catalog == null) throw new CurriculumServiceUnavailableException("Curriculum catalog not configured", null);
        CurriculumContextProvider provider = curriculumProvider.getIfAvailable();
        if (provider == null) {
            throw new CurriculumServiceUnavailableException("Curriculum retrieval is enabled but not configured", null);
        }
        // YCCĐ chỉ làm căn cứ khi có: không khớp thì vẫn tạo game (giáo viên duyệt ở bản nháp).
        try {
            catalog.requireSupported(type, request.subject(), request.gradeLevel());
            CurriculumContextProvider.Evidence evidence = provider.retrieve(
                    request.topic(), request.subject(), request.gradeLevel(), request.kindergartenAgeBand(),
                    request.curriculumDomain());
            return evidence == null ? CurriculumContextProvider.Evidence.insufficient() : evidence;
        } catch (CurriculumEvidenceNotFoundException
                | com.aigameplatform.backend.exception.CurriculumClarificationRequiredException
                | com.aigameplatform.backend.exception.GenerationScopeUnsupportedException noEvidence) {
            log.info("Không có căn cứ YCCĐ ({}), vẫn sinh game", noEvidence.getClass().getSimpleName());
            return CurriculumContextProvider.Evidence.insufficient();
        } catch (com.aigameplatform.backend.exception.KindergartenAgeBandRequiredException exception) {
            throw exception;
        } catch (RuntimeException exception) {
            logAiFailure("Curriculum retrieval failed", exception);
            throw new CurriculumServiceUnavailableException(
                    "Hệ thống chưa tra được chương trình học lúc này (lỗi tạm thời); thầy/cô thử lại sau ít phút", exception);
        }
    }

    private static String promptContext(CurriculumContextProvider.Evidence curriculum, GradeLevel grade) {
        if (curriculum.sufficient()) return withPreschoolPedagogy(curriculum.context(), grade);
        return grade == GradeLevel.KINDERGARTEN
                ? "RÀNG BUỘC SƯ PHẠM MẦM NON: Dùng câu ngắn, ít chữ; ưu tiên hình ảnh và âm thanh. Không yêu cầu trẻ đọc nhiều." : null;
    }

    private static String withPreschoolPedagogy(String context, GradeLevel grade) {
        if (grade != GradeLevel.KINDERGARTEN || context == null || context.isBlank()) return context;
        return "RÀNG BUỘC SƯ PHẠM MẦM NON: Dùng câu ngắn, ít chữ; ưu tiên hình ảnh và hướng dẫn bằng âm thanh khi kiểu game hỗ trợ. "
                + "Không yêu cầu trẻ đọc nhiều. Điều chỉnh độ khó theo độ tuổi ghi trong từng kết quả mong đợi; không suy rộng sang độ tuổi khác.\n\n"
                + "CĂN CỨ CHƯƠNG TRÌNH:\n" + context;
    }

    private String callAi(GameContentGenerator generator, GenerationAttempt attempt) {
        try {
            return metricsProvider.getIfAvailable(CurriculumMetrics::noop).measure(CurriculumMetrics.Stage.GENERATION,
                    attempt.subject(), attempt.gradeLevel(), () -> generator.generate(attempt), g -> CurriculumMetrics.Outcome.SUCCESS);
        } catch (AiServiceUnavailableException e) {
            logAiFailure("Không gọi được dịch vụ AI", e);
            throw new AiGenerationTimeoutException("Dịch vụ AI không phản hồi, vui lòng thử lại sau", e, e.isFallbackExhausted());
        }
    }

    /**
     * Ghi loại lỗi gốc và mã HTTP (503 quá tải, 404 sai model, 429 hết quota) để phân biệt được nguyên nhân. Không ghi message nào:
     * message có thể chứa dữ liệu giáo viên hoặc payload nhà cung cấp (xem providerErrorLogsMustNotContainTeacherOrProviderPayload).
     */
    private String notoLabels() {
        return notoCatalog.assets().stream().map(asset -> asset.label().toLowerCase(java.util.Locale.ROOT)).distinct()
                .collect(java.util.stream.Collectors.joining(", "));
    }

    /** Chỉ đường dẫn và nhóm kiểm duyệt (không ghi nội dung) để biết đoạn nào bị chặn mà không lộ dữ liệu. */
    private static List<String> unsafeSummary(ValidationReport report) {
        return report.errors().stream().filter(e -> e.kind() == ValidationError.Kind.UNSAFE)
                .map(e -> e.path() + " " + e.message()).toList();
    }

    private static void logAiFailure(String what, Throwable e) {
        Throwable root = e;
        for (int depth = 0; depth < 10 && root.getCause() != null; depth++) root = root.getCause();
        String status = root instanceof dev.langchain4j.exception.HttpException http ? " HTTP " + http.statusCode() : "";
        log.error("{} ({}{})", what, root.getClass().getSimpleName(), status);
    }

    private ValidationReport validate(GameType type, AiGameOutput output, GameDslRequest request,
            VisualClozeImageGenerationInput imageInput) {
        List<ValidationError> errors = validateOutputAssets(type, output, request, imageInput);
        if (!errors.isEmpty()) return new ValidationReport(errors, null);
        GameDsl game = factories.create(type, output, request, imageInput);
        return validationService.validate(jsonMapper.valueToTree(game));
    }

    private List<ValidationError> validateOutputAssets(GameType type, AiGameOutput output, GameDslRequest request,
            VisualClozeImageGenerationInput imageInput) {
        if (type == GameType.AUDIO_VISUAL_MATCH && request.effectiveVisualClozeMode() == VisualClozeMode.IMAGE) {
            var avm = (com.aigameplatform.backend.dto.dsl.ai.AudioVisualMatchAiOutput) output;
            var catalog = notoCatalog;
            var problems = new java.util.ArrayList<ValidationError>();
            for (int i = 0; i < avm.questions().size(); i++) {
                var question = avm.questions().get(i);
                var ids = new java.util.ArrayList<String>();
                ids.add(question.correct().visualPrompt());
                question.distractors().forEach(choice -> ids.add(choice.visualPrompt()));
                var concepts = ids.stream().map(id -> catalog.find(id).map(asset -> asset.conceptId()).orElse(""))
                        .toList();
                if (ids.stream().anyMatch(id -> catalog.find(id).isEmpty())
                        || new java.util.HashSet<>(ids).size() != ids.size()
                        || new java.util.HashSet<>(concepts).size() != concepts.size())
                    problems.add(new ValidationError("$.questions[" + i + "]", "Dùng các mã ảnh khác nhau có trong catalog"));
            }
            if (!problems.isEmpty()) return problems;
        }
        if (type == GameType.ODD_ONE_OUT && request.effectiveVisualClozeMode() == VisualClozeMode.IMAGE) {
            var odd = (com.aigameplatform.backend.dto.dsl.ai.OddOneOutAiOutput) output;
            var catalog = notoCatalog;
            var problems = new java.util.ArrayList<ValidationError>();
            for (int i = 0; i < odd.questions().size(); i++) {
                var question = odd.questions().get(i);
                if (question.items().stream().anyMatch(id -> catalog.find(id).isEmpty())
                        || new java.util.HashSet<>(question.items()).size() != question.items().size())
                    problems.add(new ValidationError("$.questions[" + i + "].items", "Dùng các mã ảnh khác nhau có trong catalog"));
            }
            if (!problems.isEmpty()) return problems;
        }
        return imageInput == null ? List.of() : validateSuppliedOptionAssets(output, imageInput);
    }

    private List<ValidationError> validateSuppliedOptionAssets(AiGameOutput output,
            VisualClozeImageGenerationInput imageInput) {
        if (!(output instanceof com.aigameplatform.backend.dto.dsl.ai.VisualClozeAiOutput visual)
                || visual.questions() == null)
            return List.of(new ValidationError("$.questions", "IMAGE output must contain questions"));
        var supplied = imageInput.optionImages().stream().collect(java.util.stream.Collectors.toMap(
                VisualClozeOptionImageInput::imageUrl, VisualClozeOptionImageInput::visualPrompt));
        var errors = new java.util.ArrayList<ValidationError>();
        for (int questionIndex = 0; questionIndex < visual.questions().size(); questionIndex++) {
            var options = visual.questions().get(questionIndex).options();
            String path = "$.questions[" + questionIndex + "].options";
            if (options == null || options.size() != supplied.size()) {
                errors.add(new ValidationError(path, "Use every teacher-provided option image exactly once"));
                continue;
            }
            var used = new java.util.HashSet<String>();
            for (int optionIndex = 0; optionIndex < options.size(); optionIndex++) {
                var option = options.get(optionIndex);
                String expectedPrompt = option == null ? null : supplied.get(option.imageUrl());
                if (expectedPrompt == null || !expectedPrompt.equals(option.visualPrompt()) || !used.add(option.imageUrl()))
                    errors.add(new ValidationError(path + "[" + optionIndex + "]",
                            "Copy an imageUrl and visualPrompt from the teacher-provided optionImages without reuse"));
            }
            if (used.size() != supplied.size())
                errors.add(new ValidationError(path, "Use every teacher-provided option image exactly once"));
        }
        return List.copyOf(errors);
    }
}
