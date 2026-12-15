package com.aigameplatform.backend.controller;

import com.aigameplatform.backend.dto.request.GenerateGameRequest;
import com.aigameplatform.backend.dto.request.RegenerateGameRequest;
import com.aigameplatform.backend.dto.request.RegenerateQuestionRequest;
import com.aigameplatform.backend.dto.request.ReviseGameRequest;
import com.aigameplatform.backend.dto.response.ApiResponse;
import com.aigameplatform.backend.dto.response.RegeneratedQuestionDto;
import com.aigameplatform.backend.dto.response.GameSummaryResponse;
import com.aigameplatform.backend.entity.enums.GameStatus;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.KpiEventType;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.security.AuthenticatedTeacher;
import com.aigameplatform.backend.service.GamePublicationService;
import com.aigameplatform.backend.service.game.GameService;
import com.aigameplatform.backend.service.game.GenerationProgressListener;
import com.aigameplatform.backend.service.game.KpiRecorder;
import com.aigameplatform.backend.service.game.ReviewSeedService;
import jakarta.validation.Valid;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicBoolean;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.InvalidMediaTypeException;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import tools.jackson.databind.JsonNode;

/**
 * Nhóm Games theo docs/openapi/openapi.yaml (generate, list, get, update, publish, revise, delete); chỉ điều phối, nghiệp vụ
 * ở {@link GameService} và {@link GamePublicationService}.
 */
@Slf4j
@RestController
@RequestMapping("/api/games")
public class GamesController {

    /** Dài hơn timeout 60 giây của Frontend để luồng SSE không bị cắt sớm trước khi báo lỗi/kết quả. */
    private static final long SSE_TIMEOUT_MS = 90_000L;

    private final GameService games;
    private final GamePublicationService publication;
    private final ReviewSeedService reviewSeed;
    private final KpiRecorder kpi;
    private final Executor sseExecutor;

    public GamesController(GameService games, GamePublicationService publication, ReviewSeedService reviewSeed,
            KpiRecorder kpi) {
        this(games, publication, reviewSeed, kpi, Runnable::run);
    }

    @Autowired
    public GamesController(GameService games, GamePublicationService publication, ReviewSeedService reviewSeed,
            KpiRecorder kpi, @Qualifier("gameGenerationSseExecutor") Executor sseExecutor) {
        this.games = games;
        this.publication = publication;
        this.reviewSeed = reviewSeed;
        this.kpi = kpi;
        this.sseExecutor = sseExecutor;
    }

    @PostMapping("/generate")
    public ResponseEntity<?> generate(@Valid @RequestBody GenerateGameRequest request,
            @RequestHeader(value = HttpHeaders.ACCEPT, required = false) String accept,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        String teacherId = teacherId(teacher);
        if (wantsEventStream(accept)) {
            return ResponseEntity.ok()
                    .contentType(MediaType.TEXT_EVENT_STREAM)
                    .header(HttpHeaders.CACHE_CONTROL, "no-cache, no-transform")
                    .header("X-Accel-Buffering", "no")
                    .body(streamGeneration(teacherId, request));
        }
        // Game ôn tập: thêm số liệu lớp làm sai của game cũ vào phần mô tả (UC-18 bước 5a).
        GenerateGameRequest effective = request.reviewFrom() == null ? request : reviewSeed.withReviewContext(request, teacherId);
        long start = System.nanoTime();
        JsonNode game = null;
        try {
            game = games.generate(teacherId, effective);
        } finally {
            kpi.generated(teacherId, game, (System.nanoTime() - start) / 1_000_000);
        }
        return ResponseEntity.ok(ApiResponse.ok(game));
    }

    private SseEmitter streamGeneration(String teacherId, GenerateGameRequest request) {
        SseEmitter emitter = new SseEmitter(SSE_TIMEOUT_MS);
        AtomicBoolean closed = new AtomicBoolean(false);
        emitter.onCompletion(() -> closed.set(true));
        emitter.onError(ex -> closed.set(true));
        emitter.onTimeout(() -> {
            if (closed.compareAndSet(false, true)) {
                emitter.complete();
            }
        });

        Runnable task = () -> {
            long start = System.nanoTime();
            JsonNode game = null;
            try {
                GenerateGameRequest effective = request.reviewFrom() == null
                        ? request : reviewSeed.withReviewContext(request, teacherId);
                GenerationProgressListener progress = (step, percent) -> {
                    int clamped = Math.max(0, Math.min(100, percent));
                    sendSseEvent(emitter, closed, "progress", Map.of("step", step.name(), "percent", clamped));
                };
                game = games.generate(teacherId, effective, progress);
                sendSseEvent(emitter, closed, "result", game);
                completeSse(emitter, closed);
            } catch (ApiException ex) {
                String message = ex.getMessage() != null ? ex.getMessage() : "Yêu cầu không hợp lệ";
                sendSseEvent(emitter, closed, "error", Map.of("code", ex.getErrorCode().name(), "message", message));
                completeSse(emitter, closed);
            } catch (Exception ex) {
                log.error("Lỗi không xác định khi sinh game SSE ({})", ex.getClass().getSimpleName());
                sendSseEvent(emitter, closed, "error", Map.of(
                        "code", ErrorCode.INTERNAL_ERROR.name(),
                        "message", "Lỗi hệ thống, vui lòng thử lại sau"));
                completeSse(emitter, closed);
            } finally {
                kpi.generated(teacherId, game, (System.nanoTime() - start) / 1_000_000);
            }
        };

        try {
            sseExecutor.execute(task);
        } catch (RejectedExecutionException rejected) {
            sendSseEvent(emitter, closed, "error", Map.of(
                    "code", ErrorCode.SERVICE_UNAVAILABLE.name(),
                    "message", "Hệ thống đang bận tạo trò chơi, vui lòng thử lại sau ít phút"));
            completeSse(emitter, closed);
            kpi.generated(teacherId, null, 0L);
        }
        return emitter;
    }

    private static void sendSseEvent(SseEmitter emitter, AtomicBoolean closed, String name, Object payload) {
        synchronized (emitter) {
            if (closed.get()) return;
            try {
                emitter.send(SseEmitter.event().name(name).data(payload, MediaType.APPLICATION_JSON));
            } catch (IOException | IllegalStateException disconnected) {
                closed.set(true);
            }
        }
    }

    private static void completeSse(SseEmitter emitter, AtomicBoolean closed) {
        synchronized (emitter) {
            if (closed.compareAndSet(false, true)) {
                try {
                    emitter.complete();
                } catch (IllegalStateException ignored) {
                    // Emitter đã đóng do client ngắt kết nối hoặc timeout.
                }
            }
        }
    }

    static boolean wantsEventStream(String accept) {
        if (accept == null || accept.isBlank()) return false;
        try {
            return MediaType.parseMediaTypes(accept).stream()
                    .anyMatch(media -> MediaType.TEXT_EVENT_STREAM.isCompatibleWith(media)
                            && !media.isWildcardType() && !media.isWildcardSubtype());
        } catch (InvalidMediaTypeException ignored) {
            return false;
        }
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<GameSummaryResponse>>> list(
            @RequestParam(required = false) Subject subject,
            @RequestParam(required = false) GradeLevel gradeLevel,
            @RequestParam(required = false) GameStatus status,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        return ResponseEntity.ok(ApiResponse.ok(games.list(teacherId(teacher), subject, gradeLevel, status)));
    }

    @GetMapping("/{gameId}")
    public ResponseEntity<ApiResponse<JsonNode>> get(@PathVariable String gameId,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        return ResponseEntity.ok(ApiResponse.ok(games.get(teacherId(teacher), gameId)));
    }

    @PutMapping("/{gameId}")
    public ResponseEntity<ApiResponse<JsonNode>> update(@PathVariable String gameId, @RequestBody JsonNode body,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        return ResponseEntity.ok(ApiResponse.ok(games.update(teacherId(teacher), gameId, body)));
    }

    @PostMapping("/{gameId}/publish")
    public ResponseEntity<ApiResponse<Map<String, Object>>> publish(@PathVariable String gameId,
            @RequestBody(required = false) JsonNode body, @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        Map<String, Object> published = publication.publish(gameId, body, teacher);
        kpi.record(KpiEventType.PUBLISH, teacherId(teacher), gameId);
        return ResponseEntity.ok(ApiResponse.ok(published));
    }

    @PostMapping("/{gameId}/unpublish")
    public ResponseEntity<ApiResponse<JsonNode>> unpublish(@PathVariable String gameId,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        return ResponseEntity.ok(ApiResponse.ok(games.unpublish(teacherId(teacher), gameId)));
    }

    @PostMapping("/{gameId}/duplicate")
    public ResponseEntity<ApiResponse<JsonNode>> duplicate(@PathVariable String gameId,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(games.duplicate(teacherId(teacher), gameId)));
    }

    @PostMapping("/{gameId}/revise")
    public ResponseEntity<ApiResponse<JsonNode>> revise(@PathVariable String gameId, @Valid @RequestBody ReviseGameRequest request,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        JsonNode revised = games.revise(teacherId(teacher), gameId, request);
        kpi.record(KpiEventType.REVISE_GAME, teacherId(teacher), gameId);
        return ResponseEntity.ok(ApiResponse.ok(revised));
    }

    @PostMapping("/{gameId}/regenerate")
    public ResponseEntity<ApiResponse<JsonNode>> regenerate(@PathVariable String gameId,
            @Valid @RequestBody(required = false) RegenerateGameRequest request,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        JsonNode preview = null;
        try {
            preview = games.regenerate(teacherId(teacher), gameId, request);
        } finally {
            kpi.record(KpiEventType.REGENERATE_GAME, teacherId(teacher), gameId, preview != null);
        }
        return ResponseEntity.ok(ApiResponse.ok(preview));
    }

    @PostMapping("/{gameId}/questions/{questionId}/regenerate")
    public ResponseEntity<ApiResponse<RegeneratedQuestionDto>> regenerateQuestion(@PathVariable String gameId,
            @PathVariable String questionId, @Valid @RequestBody(required = false) RegenerateQuestionRequest request,
            @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        String feedback = request == null ? null : request.feedback();
        RegeneratedQuestionDto question = null;
        try {
            question = request == null || request.voice() == null
                    ? games.regenerateQuestion(teacherId(teacher), gameId, questionId, feedback)
                    : games.regenerateQuestion(teacherId(teacher), gameId, questionId, feedback, request.voice());
        } finally {
            kpi.record(KpiEventType.REGENERATE_QUESTION, teacherId(teacher), gameId, question != null);
        }
        return ResponseEntity.ok(ApiResponse.ok(question));
    }

    @DeleteMapping("/{gameId}")
    public ResponseEntity<Void> delete(@PathVariable String gameId, @AuthenticationPrincipal AuthenticatedTeacher teacher) {
        games.delete(teacherId(teacher), gameId);
        return ResponseEntity.noContent().build();
    }

    private static String teacherId(AuthenticatedTeacher teacher) {
        return teacher == null ? null : teacher.teacherId();
    }
}
