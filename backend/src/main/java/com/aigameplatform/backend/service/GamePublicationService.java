package com.aigameplatform.backend.service;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.dto.dsl.SpotTheTargetGameDsl;
import com.aigameplatform.backend.entity.EditLog;
import com.aigameplatform.backend.entity.Game;
import com.aigameplatform.backend.entity.enums.GameStatus;
import com.aigameplatform.backend.entity.enums.VisualClozeMode;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.repository.EditLogRepository;
import com.aigameplatform.backend.repository.GameRepository;
import com.aigameplatform.backend.repository.GameSessionRepository;
import com.aigameplatform.backend.service.game.GameService;
import com.aigameplatform.backend.security.AuthenticatedTeacher;
import com.aigameplatform.backend.service.media.LoadedSceneImage;
import com.aigameplatform.backend.service.media.PublishedImageMirror;
import com.aigameplatform.backend.service.media.PublishedImageSafety;
import com.aigameplatform.backend.service.media.SceneImageLoader;
import com.aigameplatform.backend.service.media.InvalidSceneImageException;
import com.aigameplatform.backend.service.media.SceneImageUnavailableException;
import com.aigameplatform.backend.service.strategy.GameContentStrategyRegistry;
import com.aigameplatform.backend.service.validation.GameValidationService;
import com.aigameplatform.backend.service.validation.MediaUrlPolicy;
import com.aigameplatform.backend.service.validation.ValidationReport;
import com.aigameplatform.backend.service.curriculum.review.GameCurriculumReviewService;
import com.aigameplatform.backend.service.curriculum.review.CurriculumEvidence;
import com.aigameplatform.backend.service.generation.GeneratedContentReviewer;
import com.aigameplatform.backend.exception.GeneratedContentUnverifiedException;
import com.aigameplatform.backend.exception.CurriculumEvidenceNotFoundException;
import com.aigameplatform.backend.exception.AiGenerationTimeoutException;
import java.net.URI;
import java.security.SecureRandom;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Service
public class GamePublicationService {
    private static final char[] CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".toCharArray();
    private static final int MAX_OPTION_IMAGES = 32;
    private static final int MAX_EXTERNAL_IMAGES = 64;
    private static final long MAX_EXTERNAL_IMAGE_BYTES = 64L * 1024 * 1024;
    private static final long MAX_OPTION_IMAGE_BYTES = 32L * 1024 * 1024;
    private final GameRepository games;
    private final GameValidationService validation;
    private final GameContentStrategyRegistry strategies;
    private final SceneImageLoader imageLoader;
    private final GameCurriculumReviewService curriculumReviews;
    private final ObjectProvider<GeneratedContentReviewer> reviewerProvider;
    private final boolean curriculumRagEnabled;
    private final JsonMapper mapper;
    private final String browserOrigin;
    private final SecureRandom random = new SecureRandom();
    private final String shareBaseUrl;
    private final com.aigameplatform.backend.service.media.NotoEmojiCatalog notoCatalog;
    private final PublishedImageSafety imageSafety;
    private final PublishedImageMirror imageMirror;
    private final EditLogRepository editLogs;
    private final GameSessionRepository sessions;

    public GamePublicationService(GameRepository games, GameValidationService validation,
            GameContentStrategyRegistry strategies, SceneImageLoader imageLoader,
            GameCurriculumReviewService curriculumReviews, ObjectProvider<GeneratedContentReviewer> reviewerProvider,
            JsonMapper mapper, @Value("${app.curriculum-rag.enabled:false}") boolean curriculumRagEnabled,
            @Value("${app.player.browser-origin}") String browserOrigin,
            @Value("${app.player.share-base-url}") String shareBaseUrl,
            com.aigameplatform.backend.service.media.NotoEmojiCatalog notoCatalog, PublishedImageSafety imageSafety,
            PublishedImageMirror imageMirror, EditLogRepository editLogs) {
        this(games, validation, strategies, imageLoader, curriculumReviews, reviewerProvider, mapper,
                curriculumRagEnabled, browserOrigin, shareBaseUrl, notoCatalog, imageSafety, imageMirror, editLogs,
                null);
    }

    @Autowired
    public GamePublicationService(GameRepository games, GameValidationService validation,
            GameContentStrategyRegistry strategies, SceneImageLoader imageLoader,
            GameCurriculumReviewService curriculumReviews, ObjectProvider<GeneratedContentReviewer> reviewerProvider,
            JsonMapper mapper, @Value("${app.curriculum-rag.enabled:false}") boolean curriculumRagEnabled,
            // Không đặt mặc định localhost ở đây: application.yml giữ giá trị dev, application-prod.yml
            // bắt buộc env thật để không phát cho phụ huynh link http://localhost:5173/play/... .
            @Value("${app.player.browser-origin}") String browserOrigin,
            @Value("${app.player.share-base-url}") String shareBaseUrl,
            com.aigameplatform.backend.service.media.NotoEmojiCatalog notoCatalog, PublishedImageSafety imageSafety,
            PublishedImageMirror imageMirror, EditLogRepository editLogs, GameSessionRepository sessions) {
        this.editLogs = editLogs;
        this.sessions = sessions;
        this.notoCatalog = notoCatalog;
        this.imageSafety = imageSafety;
        this.imageMirror = imageMirror;
        this.games = games;
        this.validation = validation;
        this.strategies = strategies;
        this.imageLoader = imageLoader;
        this.curriculumReviews = curriculumReviews;
        this.reviewerProvider = reviewerProvider;
        this.curriculumRagEnabled = curriculumRagEnabled;
        this.mapper = mapper;
        this.browserOrigin = browserOrigin;
        this.shareBaseUrl = shareBaseUrl.replaceAll("/+$", "");
    }

    @Transactional
    public Map<String, Object> publish(String gameId, JsonNode body, AuthenticatedTeacher principal) {
        if (principal == null) throw new ApiException(ErrorCode.UNAUTHORIZED, "Authentication required");
        Game game = games.findByIdAndAuthor_Id(gameId, principal.teacherId())
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Game not found"));
        if (game.getStatus() == GameStatus.PUBLISHED) return publishResult(game);
        if (game.getGameType() == com.aigameplatform.backend.entity.enums.GameType.CUSTOM)
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Chưa hỗ trợ xuất bản trò chơi ngoài danh mục");
        JsonNode savedContent = mapper.valueToTree(strategies.get(game.getGameType()).toGameDsl(game));
        JsonNode candidate = body == null ? savedContent : body;
        boolean edited = !candidate.equals(savedContent);
        if (!candidate.isObject()) throw new ApiException(ErrorCode.VALIDATION_ERROR, "Game DSL must be an object");
        ValidationReport report = validation.validate(candidate);
        if (!report.valid()) throw new ApiException(ErrorCode.VALIDATION_ERROR,
                report.errors().stream().map(e -> e.path() + " " + e.message()).findFirst().orElse("Invalid game DSL"));
        GameDsl dsl = report.game();
        // So hai bản cùng một bộ tuần tự hóa, trước khi thay URL ảnh, để chỉ tính phần giáo viên sửa.
        var teacherChanges = edited ? GameService.changedPaths(savedContent, mapper.valueToTree(dsl)) : java.util.List.<String>of();
        // Ảnh nguồn ngoài đã tải và qua kiểm duyệt, chờ chép vào kho hệ thống sau khi mọi bước kiểm xong.
        Map<String, LoadedSceneImage> externalImages = new java.util.LinkedHashMap<>();
        if (dsl.gameType() != game.getGameType()) throw new ApiException(ErrorCode.VALIDATION_ERROR,
                "gameType cannot change during publish");
        if (dsl instanceof SpotTheTargetGameDsl spotTheTarget
                && spotTheTarget.questions().stream().anyMatch(question -> question.hitRegion() == null)) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR,
                    "Hãy chọn vùng đích cho tất cả câu hỏi Chạm mục tiêu trước khi xuất bản.");
        }
        // Mọi ảnh nguồn ngoài (mọi chế độ chơi) phải qua kiểm duyệt trước các bước còn lại, kể cả bước AI rà nội dung.
        moderateExternalImages(MediaUrlPolicy.imageUrlsIn(mapper.valueToTree(dsl)), externalImages);
        if (dsl instanceof com.aigameplatform.backend.dto.dsl.OddOneOutGameDsl odd
                && odd.effectiveMode() == com.aigameplatform.backend.entity.enums.OddOneOutMode.IMAGE) {
            // Ảnh nguồn ngoài đã được kiểm duyệt ở bước chung phía trên.
            verifyContentForPublish(odd, gameId, principal.teacherId(), null, Map.of());
        }
        if (dsl instanceof com.aigameplatform.backend.dto.dsl.AudioVisualMatchGameDsl audioVisual) {
            validateAudioVisualImages(audioVisual);
            verifyContentForPublish(audioVisual, gameId, principal.teacherId(), null, Map.of());
        }
        if (dsl instanceof com.aigameplatform.backend.dto.dsl.OddOneOutGameDsl odd)
            game.setOddOneOutMode(odd.effectiveMode() == com.aigameplatform.backend.entity.enums.OddOneOutMode.IMAGE
                    ? com.aigameplatform.backend.entity.enums.OddOneOutMode.IMAGE : null);
        if (dsl.gameType() == com.aigameplatform.backend.entity.enums.GameType.VISUAL_CLOZE
                && dsl instanceof com.aigameplatform.backend.dto.dsl.VisualClozeGameDsl visual) {
            validateImage(visual, gameId, principal.teacherId());
            game.setVisualClozeMode(visual.effectiveMode() == VisualClozeMode.IMAGE ? VisualClozeMode.IMAGE : null);
        }
        boolean mirrored = !externalImages.isEmpty();
        if (mirrored) {
            // Game xuất bản trỏ tới bản chép trong kho hệ thống, không trỏ tới host ngoài có thể đổi nội dung về sau.
            Map<String, String> copies = new java.util.HashMap<>();
            externalImages.forEach((url, image) -> copies.put(url, imageMirror.store(image)));
            candidate = replaceUrls(mapper.valueToTree(dsl), copies);
            dsl = mapper.treeToValue(candidate, dsl.getClass());
        }
        game.setTitle(dsl.metadata().title());
        game.setTopic(dsl.metadata().topic());
        game.setTimerEnabled(dsl.metadata().timerOn());
        game.setSubject(dsl.metadata().subject());
        game.setGrade(dsl.metadata().gradeLevel());
        game.setSchemaVersion(dsl.schemaVersion());
        game.setQuestionNum(dsl.questions().size());
        // Keep persisted question IDs and their narration assets when publishing the saved questions.
        if (!candidate.path("questions").equals(savedContent.path("questions"))) {
            // Đã chép ảnh hoặc game đã từng có phiên chơi (sau khi hủy xuất bản về DRAFT): câu cũ phải bị đánh dấu retired
            // chứ không xóa cứng, vì kết quả phiên đã đóng còn trỏ tới chúng.
            boolean retainReplaced = mirrored || (sessions != null && sessions.existsByGame_Id(gameId));
            game.replaceQuestions(strategies.get(dsl.gameType()).parseToQuestions(dsl), retainReplaced);
        }
        game.setStatus(GameStatus.PUBLISHED);
        // Xuất bản lại sau khi về nháp thì giữ mã chia sẻ cũ để link đã phát cho lớp vẫn dùng được.
        if (game.getShareCode() == null || game.getShareCode().isBlank()) game.setShareCode(uniqueShareCode());
        Game saved = edited ? curriculumReviews.saveEditedGame(game, principal.teacherId()) : games.saveAndFlush(game);
        if (!teacherChanges.isEmpty())
            editLogs.save(EditLog.byTeacher(saved, principal.teacherId(), mapper.writeValueAsString(teacherChanges)));
        return publishResult(saved);
    }

    private void verifyContentForPublish(GameDsl game, String gameId, String teacherId,
            com.aigameplatform.backend.service.media.LoadedSceneImage scene,
            Map<String, com.aigameplatform.backend.service.media.LoadedSceneImage> options) {
        CurriculumEvidence evidence = CurriculumEvidence.empty();
        try {
            var previous = curriculumReviews.getForTeacher(gameId, teacherId);
            if (previous != null && previous.evidence() != null)
                evidence = mapper.treeToValue(previous.evidence(), CurriculumEvidence.class);
        } catch (ApiException notFound) {
            if (notFound.getErrorCode() != ErrorCode.NOT_FOUND) throw notFound;
        }
        if (curriculumRagEnabled && evidence.chunks().isEmpty())
            throw new CurriculumEvidenceNotFoundException("Không tìm thấy căn cứ chương trình để kiểm tra lại trò chơi");
        if (evidence.chunks().stream().anyMatch(chunk -> chunk.subject() != game.metadata().subject()
                || chunk.gradeLevel() != game.metadata().gradeLevel()))
            throw new CurriculumEvidenceNotFoundException(
                    "Căn cứ chương trình không thuộc môn và lớp hiện tại; cần tạo lại trò chơi với phạm vi đúng");
        GeneratedContentReviewer reviewer = reviewerProvider.getIfAvailable();
        if (reviewer == null) throw new GeneratedContentUnverifiedException("SEMANTIC_CONTENT_REVIEWER_UNAVAILABLE");
        GeneratedContentReviewer.Result decision;
        try { decision = scene == null ? reviewer.review(game, game.metadata().topic(), evidence)
                : reviewer.review(game, game.metadata().topic(), evidence, scene, options); }
        catch (RuntimeException unavailable) {
            throw new AiGenerationTimeoutException("Không kiểm tra lại được nội dung trò chơi, vui lòng thử lại sau", unavailable);
        }
        if (decision == null || !decision.accepted())
            throw new GeneratedContentUnverifiedException("PUBLISH_CONTENT_NOT_VERIFIED");
    }

    /** Thay giá trị imageUrl/sceneImageUrl theo bảng {@code copies} (khóa là URL cũ đã cắt khoảng trắng). */
    private static JsonNode replaceUrls(JsonNode node, Map<String, String> copies) {
        if (node.isObject()) {
            var object = (tools.jackson.databind.node.ObjectNode) node;
            for (var field : java.util.List.copyOf(object.propertyNames())) {
                JsonNode value = object.get(field);
                String replacement = value.isString() && ("imageUrl".equals(field) || "sceneImageUrl".equals(field))
                        ? copies.get(value.asString().trim()) : null;
                if (replacement != null) object.put(field, replacement);
                else replaceUrls(value, copies);
            }
        } else if (node.isArray()) {
            node.forEach(child -> replaceUrls(child, copies));
        }
        return node;
    }

    /** Tải về và kiểm duyệt mọi ảnh nguồn ngoài (ảnh tải lên, danh mục hình, Pexels bỏ qua); giữ lại để chép vào kho. */
    private void moderateExternalImages(java.util.Collection<String> imageUrls, Map<String, LoadedSceneImage> externalImages) {
        var urls = imageUrls.stream().filter(imageSafety::needsModeration).map(String::trim)
                .collect(java.util.stream.Collectors.toCollection(java.util.LinkedHashSet::new));
        if (urls.size() > MAX_EXTERNAL_IMAGES)
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Too many external images to publish");
        long totalBytes = 0;
        for (String url : urls) {
            try {
                var image = imageLoader.load(URI.create(url), browserOrigin);
                totalBytes += image.bytes().length;
                if (totalBytes > MAX_EXTERNAL_IMAGE_BYTES)
                    throw new ApiException(ErrorCode.VALIDATION_ERROR, "External images exceed the total publish size limit");
                imageSafety.requireSafe(image);
                externalImages.put(url, image);
            } catch (InvalidSceneImageException | IllegalArgumentException invalid) {
                throw new ApiException(ErrorCode.VALIDATION_ERROR, "An image is invalid or unavailable to the browser", invalid);
            } catch (SceneImageUnavailableException unavailable) {
                throw new ApiException(ErrorCode.SCENE_IMAGE_UNAVAILABLE,
                        "Image service is unavailable; retry publish later", unavailable);
            }
        }
    }

    private void validateAudioVisualImages(com.aigameplatform.backend.dto.dsl.AudioVisualMatchGameDsl dsl) {
        var urls = new java.util.LinkedHashSet<String>();
        for (var question : dsl.questions()) {
            var choices = new java.util.ArrayList<com.aigameplatform.backend.dto.dsl.ImageChoiceDsl>();
            var questionUrls = new java.util.HashSet<String>();
            var questionConcepts = new java.util.HashSet<String>();
            choices.add(question.correct());
            choices.addAll(question.distractors());
            for (var choice : choices) {
                if (choice == null || choice.imageUrl() == null || choice.imageUrl().isBlank())
                    throw new ApiException(ErrorCode.VALIDATION_ERROR, "AUDIO_VISUAL_MATCH options require imageUrl");
                if (!questionUrls.add(choice.imageUrl().trim()))
                    throw new ApiException(ErrorCode.VALIDATION_ERROR, "AUDIO_VISUAL_MATCH option image URLs must be distinct");
                urls.add(choice.imageUrl());
            }
            for (var choice : choices) {
                var concept = com.aigameplatform.backend.service.media.AudioVisualImageCatalog.conceptFor(choice, notoCatalog)
                        .orElseThrow(() -> new ApiException(ErrorCode.VALIDATION_ERROR,
                                "AUDIO_VISUAL_MATCH option must match an approved catalog asset and label"));
                if (!questionConcepts.add(concept))
                    throw new ApiException(ErrorCode.VALIDATION_ERROR, "AUDIO_VISUAL_MATCH options cannot depict the same concept twice");
            }
        }
        if (urls.size() > MAX_OPTION_IMAGES)
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Too many option images to publish");
    }

    private void validateImage(com.aigameplatform.backend.dto.dsl.VisualClozeGameDsl dsl, String gameId, String teacherId) {
        if (dsl.effectiveMode() != VisualClozeMode.IMAGE) return;
        for (var question : dsl.questions()) {
            com.aigameplatform.backend.service.media.LoadedSceneImage scene;
            try {
                var image = imageLoader.load(URI.create(question.sceneImageUrl()), browserOrigin);
                scene = image;
                if (image.width() != question.sceneWidth() || image.height() != question.sceneHeight()) {
                    throw new ApiException(ErrorCode.VALIDATION_ERROR,
                            "Scene image dimensions changed; regenerate image-based blanks before publishing");
                }
            } catch (InvalidSceneImageException | IllegalArgumentException invalid) {
                throw new ApiException(ErrorCode.VALIDATION_ERROR,
                        "Scene image is invalid or does not meet the image requirements", invalid);
            } catch (SceneImageUnavailableException unavailable) {
                throw new ApiException(ErrorCode.SCENE_IMAGE_UNAVAILABLE,
                        "Scene image service is unavailable; retry publish later", unavailable);
            }
            var distinctOptionUrls = new java.util.LinkedHashSet<String>();
            for (var option : question.options()) {
                if (option.imageUrl() == null || option.imageUrl().isBlank())
                    throw new ApiException(ErrorCode.VALIDATION_ERROR, "IMAGE options require imageUrl");
                distinctOptionUrls.add(option.imageUrl());
            }
            if (distinctOptionUrls.size() > MAX_OPTION_IMAGES)
                throw new ApiException(ErrorCode.VALIDATION_ERROR, "IMAGE games may contain at most 32 option images");
            long optionImageBytes = 0;
            var loadedOptions = new java.util.HashMap<String, com.aigameplatform.backend.service.media.LoadedSceneImage>();
            for (String optionUrl : distinctOptionUrls) {
                try {
                    var optionImage = imageLoader.load(URI.create(optionUrl), browserOrigin);
                    for (var option : question.options())
                        if (optionUrl.equals(option.imageUrl())) loadedOptions.put(question.id() + "/" + option.id(), optionImage);
                    optionImageBytes += optionImage.bytes().length;
                    if (optionImageBytes > MAX_OPTION_IMAGE_BYTES)
                        throw new ApiException(ErrorCode.VALIDATION_ERROR, "Option images exceed the total publish size limit");
                } catch (InvalidSceneImageException | IllegalArgumentException invalid) {
                    throw new ApiException(ErrorCode.VALIDATION_ERROR,
                            "An option image is invalid or unavailable to the browser", invalid);
                } catch (SceneImageUnavailableException unavailable) {
                    throw new ApiException(ErrorCode.SCENE_IMAGE_UNAVAILABLE,
                            "An option image service is unavailable; retry publish later", unavailable);
                }
            }
            var singleQuestion = new com.aigameplatform.backend.dto.dsl.VisualClozeGameDsl(dsl.schemaVersion(),
                    dsl.gameType(), dsl.mode(), dsl.metadata(), dsl.gameplaySettings(), java.util.List.of(question));
            verifyContentForPublish(singleQuestion, gameId, teacherId, scene, loadedOptions);
        }
    }

    private String uniqueShareCode() {
        for (int attempt = 0; attempt < 10; attempt++) {
            StringBuilder code = new StringBuilder(6);
            for (int i = 0; i < 6; i++) code.append(CODE_CHARS[random.nextInt(CODE_CHARS.length)]);
            if (games.findByShareCode(code.toString()).isEmpty()) return code.toString();
        }
        throw new ApiException(ErrorCode.INTERNAL_ERROR, "Could not allocate a share code");
    }

    private Map<String, Object> publishResult(Game game) {
        return Map.of("gameId", game.getId(), "status", "PUBLISHED", "shareCode", game.getShareCode(),
                "shareUrl", shareBaseUrl + "/" + game.getShareCode());
    }
}
