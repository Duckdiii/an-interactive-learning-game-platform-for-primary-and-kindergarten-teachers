package com.aigameplatform.backend.service.understanding;

import com.aigameplatform.backend.dto.request.UnderstandGameRequest;
import com.aigameplatform.backend.dto.response.GameUnderstandingResponse;
import com.aigameplatform.backend.dto.understanding.ChatTurn;
import com.aigameplatform.backend.dto.understanding.GameUnderstanding;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.exception.AiGenerationTimeoutException;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.service.generation.AiServiceUnavailableException;
import com.aigameplatform.backend.service.pedagogy.GamePlannerService;
import com.aigameplatform.backend.service.pedagogy.QuestionBudgetPolicy;
import com.aigameplatform.backend.service.strategy.GameContentStrategy;
import com.aigameplatform.backend.service.strategy.GameContentStrategyRegistry;
import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/**
 * Bước phân tích yêu cầu trước khi sinh game ({@code POST /games/understand}). Không lưu gì; chỉ gọi AI rồi chuẩn hóa kết
 * quả về đúng giới hạn của contract (độ dài, số mục, câu hỏi lại tối đa {@value #MAX_QUESTIONS} lần).
 */
@Slf4j
@Service
public class GameUnderstandingService {

    static final int MAX_QUESTIONS = 2;
    private static final int REPLY_MAX = 600;
    // Structured Outputs hiếm khi trả JSON hỏng; thử thêm một lần rồi báo lỗi để giáo viên gửi lại.
    private static final int ATTEMPTS = 2;
    private static final String DEFAULT_REPLY = "Em đã cập nhật thẻ bên cạnh, thầy/cô xem lại giúp em nhé.";

    private final ObjectProvider<GameUnderstandingGenerator> generatorProvider;
    private final UnderstandingPromptBuilder prompts;
    private final JsonMapper jsonMapper;
    private volatile GamePlannerService plannerService;
    // Spring tiêm qua setter; dựng tay (test) không có thì không có thời gian ước tính (timing null), thẻ giữ nguyên số AI trả.
    private volatile QuestionBudgetPolicy budget;
    private volatile GameContentStrategyRegistry strategies;

    public GameUnderstandingService(ObjectProvider<GameUnderstandingGenerator> generatorProvider,
            UnderstandingPromptBuilder prompts, JsonMapper jsonMapper) {
        this.generatorProvider = generatorProvider;
        this.prompts = prompts;
        this.jsonMapper = jsonMapper;
    }

    @Autowired(required = false)
    public void setPlannerService(GamePlannerService plannerService) {
        this.plannerService = plannerService;
    }

    @Autowired(required = false)
    public void setStrategies(GameContentStrategyRegistry strategies) {
        this.strategies = strategies;
    }

    @Autowired(required = false)
    public void setBudgetPolicy(QuestionBudgetPolicy budget) {
        this.budget = budget;
    }

    /** Dựng và kiểm tra bản thiết kế GDD (nhóm A–D, Pattern Bank, Age Profile) từ kết quả hiểu yêu cầu. */
    public GamePlannerService.PlannedDesign buildValidatedPlan(
            UnderstandGameRequest request, GameUnderstanding understanding) {
        if (plannerService == null) {
            throw new IllegalStateException("GamePlannerService is not configured");
        }
        String teacherText = request.messages().stream()
                .filter(turn -> turn.role() == ChatTurn.Role.TEACHER)
                .map(ChatTurn::text)
                .collect(Collectors.joining(" "));
        return plannerService.plan(request.subject(), request.gradeLevel(), understanding, teacherText);
    }

    public GameUnderstandingResponse understand(UnderstandGameRequest request) {
        List<ChatTurn> messages = request.messages();
        if (messages.getLast().role() != ChatTurn.Role.TEACHER) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Tin nhắn cuối phải là của giáo viên");
        }
        GameUnderstandingGenerator generator = generatorProvider.getIfAvailable();
        if (generator == null) throw new AiGenerationTimeoutException("Chưa cấu hình dịch vụ AI");

        // Mỗi lượt trợ lý trước đó tính là một lần đã hỏi (hoặc đã chốt): đủ chặn hỏi vòng vo mà không cần lưu trạng thái.
        long asked = messages.stream().filter(turn -> turn.role() == ChatTurn.Role.ASSISTANT).count();
        int questionsLeft = (int) Math.max(0, MAX_QUESTIONS - asked);
        String system = prompts.systemPrompt();
        String user = prompts.userPrompt(request, questionsLeft);

        for (int attempt = 1; attempt <= ATTEMPTS; attempt++) {
            AiOutput output = parse(call(generator, system, user));
            if (output != null) {
                GameUnderstandingResponse response = applyBudget(normalize(output, questionsLeft > 0), request);
                if (plannerService != null && request.subject() != null && request.gradeLevel() != null) {
                    var planned = buildValidatedPlan(request, response.understanding());
                    log.info("Planner GDD [group={}, pattern={}, gameType={}, ageTier={}, valid={}, warnings={}]",
                            planned.plan().requestGroup(), planned.plan().patternId(), planned.plan().gameType(),
                            planned.plan().ageTier(), planned.validation().valid(), planned.validation().warnings().size());
                }
                return response;
            }
            log.info("Lần thử {} phân tích yêu cầu trả JSON không đọc được", attempt);
        }
        throw new AiGenerationTimeoutException("AI chưa phân tích được yêu cầu, vui lòng thử lại");
    }

    /**
     * Chốt số câu và công tắc đếm ngược của thẻ: thiếu thì đề xuất theo nội dung và hồ sơ tuổi; giáo viên nêu bao nhiêu câu
     * thì giữ nguyên (chỉ trong 1 đến 20 của schema). Điền {@code timing} để frontend hiển thị thời gian chơi ước tính.
     */
    GameUnderstandingResponse applyBudget(GameUnderstandingResponse response, UnderstandGameRequest request) {
        if (budget == null) return response;
        GameUnderstanding card = response.understanding();
        int count;
        if (card.questionCount() == null) {
            count = budget.suggest(card.content().size(), request.gradeLevel());
        } else {
            count = budget.clamp(card.questionCount());
        }
        count = screensForItems(strategies == null ? null : strategies.get(card.gameType()), request.messages(),
                request.understanding() != null, count);
        boolean timer = card.timerEnabled() != null ? card.timerEnabled() : budget.defaultTimerEnabled(request.gradeLevel());
        GameUnderstanding finalCard = new GameUnderstanding(card.learningGoal(), card.childAction(), card.content(),
                card.setting(), card.gameType(), card.alternativeGameTypes(), card.unsupported(), card.assumptions(),
                count, timer);
        return new GameUnderstandingResponse(response.reply(), response.question(), finalCard, response.ready(),
                new GameUnderstandingResponse.Timing(budget.timing(card.gameType(), request.gradeLevel()).secondsPerQuestion()));
    }

    /**
     * "6 cặp", "9 vật" là số mục chứ không phải số câu, AI hay hiểu nhầm rồi lặp lại mục cho đủ câu. Xét lượt giáo viên từ mới
     * về cũ (lời sau thắng); đã có thẻ thì chỉ xét lượt mới nhất để không đè số giáo viên đã chỉnh. Nói rõ "N màn/câu" thì dùng N.
     */
    static int screensForItems(GameContentStrategy<?, ?> strategy, List<ChatTurn> messages, boolean hasCard, int fallback) {
        if (strategy == null || strategy.itemsPerScreen() == 0) return fallback;
        List<String> turns = messages.stream()
                .filter(turn -> turn.role() == ChatTurn.Role.TEACHER)
                .map(turn -> Normalizer.normalize(turn.text(), Normalizer.Form.NFC).toLowerCase(Locale.ROOT))
                .toList().reversed();
        for (String text : hasCard ? turns.stream().limit(1).toList() : turns) {
            var screens = SCREEN_COUNT.matcher(text);
            if (screens.find()) return Math.max(1, Math.min(20, number(screens.group(1) != null ? screens.group(1) : screens.group(2))));
            // "mỗi màn/thùng N" là số mục mỗi phần, không phải tổng.
            var perPart = PER_PART.matcher(text);
            boolean hasPerPart = perPart.find();
            var matcher = strategy.itemCountPattern().matcher(PER_PART.matcher(text).replaceAll(" "));
            int items = 0;
            while (matcher.find()) items = Math.max(items, Integer.parseInt(matcher.group(1)));
            if (items >= 2) return Math.min(20, (items + strategy.itemsPerScreen() - 1) / strategy.itemsPerScreen());
            if (hasPerPart) return fallback;
        }
        return fallback;
    }

    private static final List<String> NUMBER_WORDS =
            List.of("một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín", "mười");
    private static final String NUMBER = "(\\d{1,3}|" + String.join("|", NUMBER_WORDS) + ")";
    private static final Pattern SCREEN_COUNT = Pattern.compile("(?<!mỗi )(?<![\\p{L}\\p{M}\\d])(?:"
            + NUMBER + "\\s*(?:câu|màn(?! hình)|vòng)|số (?:câu|màn)\\s*:?\\s*" + NUMBER + ")(?![\\p{L}\\p{M}])");
    private static final Pattern PER_PART = Pattern.compile(
            "mỗi\\s+(câu|màn|nhóm|thùng|giỏ|hộp|rổ|cột)(\\s+(đúng|có|gồm|chứa))?(\\s+\\d{1,3}\\s*(cặp|đồ vật|con vật|vật|món))?");

    private static int number(String value) {
        int index = NUMBER_WORDS.indexOf(value);
        return index >= 0 ? index + 1 : Integer.parseInt(value);
    }

    private static String call(GameUnderstandingGenerator generator, String system, String user) {
        try {
            return generator.generate(system, user);
        } catch (AiServiceUnavailableException e) {
            Throwable cause = e.getCause() == null ? e : e.getCause();
            log.error("Không gọi được dịch vụ AI khi phân tích yêu cầu ({})", cause.getClass().getSimpleName());
            throw new AiGenerationTimeoutException("Dịch vụ AI không phản hồi, vui lòng thử lại sau", e);
        }
    }

    private AiOutput parse(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            AiOutput output = jsonMapper.readValue(raw, AiOutput.class);
            return output == null || output.understanding() == null ? null : output;
        } catch (JacksonException e) {
            return null;
        }
    }

    static GameUnderstandingResponse normalize(AiOutput output, boolean mayAsk) {
        GameUnderstanding card = output.understanding();
        GameType gameType = card.gameType() == null ? GameType.QUIZ : card.gameType();
        List<GameType> alternatives = nonNull(card.alternativeGameTypes()).stream()
                .filter(Objects::nonNull).filter(type -> type != gameType && type != GameType.SPOT_THE_TARGET)
                .distinct().limit(2).toList();
        List<GameUnderstanding.UnsupportedNeed> unsupported = nonNull(card.unsupported()).stream()
                .filter(Objects::nonNull)
                .filter(item -> !blank(item.need()) && !blank(item.fallback()))
                .limit(5)
                .map(item -> new GameUnderstanding.UnsupportedNeed(cut(item.need(), 200), cut(item.fallback(), 200)))
                .toList();
        GameUnderstanding normalized = new GameUnderstanding(cut(card.learningGoal(), 200), cut(card.childAction(), 200),
                texts(card.content(), 20, 100), cut(card.setting(), 200), gameType, alternatives, unsupported,
                texts(card.assumptions(), 5, 200),
                card.questionCount() == null ? null : Math.max(1, Math.min(20, card.questionCount())), card.timerEnabled());

        GameUnderstandingResponse.Question question = null;
        if (mayAsk && output.question() != null && !blank(output.question().text())) {
            question = new GameUnderstandingResponse.Question(cut(output.question().text(), 300),
                    texts(output.question().quickReplies(), 4, 60));
        }
        String reply = blank(output.reply()) ? DEFAULT_REPLY : cut(output.reply(), REPLY_MAX);
        return new GameUnderstandingResponse(reply, question, normalized, question == null);
    }

    private static <T> List<T> nonNull(List<T> list) {
        return list == null ? List.of() : list;
    }

    private static List<String> texts(List<String> list, int maxItems, int maxLength) {
        return nonNull(list).stream().filter(text -> !blank(text)).limit(maxItems).map(text -> cut(text, maxLength)).toList();
    }

    private static boolean blank(String text) {
        return text == null || text.isBlank();
    }

    private static String cut(String text, int max) {
        if (text == null) return "";
        String trimmed = text.strip();
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max);
    }

    /** Dạng JSON AI trả về (schema/game-understanding/1.0.0); khác response ở chỗ chưa có {@code ready}. */
    record AiOutput(String reply, GameUnderstandingResponse.Question question, GameUnderstanding understanding) {
    }
}
