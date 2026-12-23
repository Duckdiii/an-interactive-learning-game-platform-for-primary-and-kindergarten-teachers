package com.aigameplatform.backend.service.factory;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.dto.dsl.GameMetadata;
import com.aigameplatform.backend.dto.dsl.GameplaySettings;
import com.aigameplatform.backend.dto.dsl.PresentationDsl;
import com.aigameplatform.backend.dto.dsl.QuestionDsl;
import com.aigameplatform.backend.dto.dsl.ai.AiGameOutput;
import com.aigameplatform.backend.dto.dsl.ai.AiPresentation;
import com.aigameplatform.backend.dto.dsl.ai.AiQuestion;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.service.validation.GameDslSchemaRegistry;
import com.aigameplatform.backend.service.generation.VisualClozeImageGenerationInput;
import java.text.Normalizer;
import java.util.regex.Pattern;
import java.util.ArrayList;
import java.util.List;
import java.util.random.RandomGenerator;

/**
 * Factory Method: biến kết quả AI (đơn giản, chọn đáp án bằng chỉ số) thành Game DSL hoàn chỉnh. Phần chung
 * (vỏ, id câu hỏi, điểm, thời gian, hitboxScale) làm ở đây; phần riêng từng loại (id đáp án, xáo trộn, đổi chỉ số
 * thành id) do lớp con làm.
 *
 * @param <O> kết quả AI của loại game này
 * @param <A> một màn chơi do AI sinh
 * @param <Q> một màn chơi của DSL hoàn chỉnh
 * @param <G> game DSL hoàn chỉnh
 */
public abstract class AbstractGameDslFactory<O extends AiGameOutput, A extends AiQuestion, Q extends QuestionDsl, G extends GameDsl> {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(AbstractGameDslFactory.class);
    private static final java.util.regex.Pattern ASSET_ID = java.util.regex.Pattern.compile("(?=.{1,60}$)[A-Za-z0-9_]+(-[A-Za-z0-9_]+)+"); // id thật luôn có dấu gạch; một từ đơn (có thể là tên học sinh) không ghi
    private static final int MAX_TITLE_LENGTH = 100;
    private static final int MAX_TOPIC_LENGTH = 200;

    private final GameType supportedType;
    private final Class<O> outputClass;
    protected final RandomGenerator random;
    private final GameAssetCatalog assets;

    protected AbstractGameDslFactory(GameType supportedType, Class<O> outputClass, RandomGenerator random, GameAssetCatalog assets) {
        this.supportedType = supportedType;
        this.outputClass = outputClass;
        this.random = random;
        this.assets = assets;
    }

    /** Cách trình bày AI đề xuất, chỉ giữ giá trị hợp lệ; không có gì thì null (frontend tự chọn). */
    static PresentationDsl presentationOf(AiPresentation ai) {
        return ai == null ? null : PresentationDsl.normalize(ai.world(), ai.carrier(), ai.layout());
    }

    /** Hình AI chọn từ danh mục ({@code asset}) thành {@code imageUrl}; id lạ hoặc trống thì không gán hình. */
    protected final String imageOf(String asset) {
        String url = assets.urlOf(asset);
        // Id lạ làm mất hình mà không báo lỗi gì; ghi lại để thấy AI đoán sai id. Chỉ ghi id có dạng id danh mục, không ghi chữ tự do của AI.
        if (url == null && asset != null && !asset.isBlank()) {
            log.warn("AI chọn id hình không có trong danh mục, câu bị bỏ hình: {}", ASSET_ID.matcher(asset.strip()).matches()
                    ? asset.strip() : "(id không đúng dạng)");
        }
        return url;
    }

    /** Nhãn danh mục của một id đã biết là có hình. */
    protected final String colorLabel(String asset) {
        return assets.find(asset).label();
    }

    /** Như {@link #imageOf} nhưng chỉ giữ hình khi tên hoặc từ khóa của nó có trong chữ của câu ({@link AssetRelevance}). */
    protected final String imageOf(String asset, String... context) {
        String url = imageOf(asset);
        GameAssetCatalog.Entry entry = url == null ? null : assets.find(asset);
        if (entry == null || AssetRelevance.mentions(entry, java.util.Arrays.asList(context))) return url;
        log.debug("Bỏ hình \"{}\" vì chữ của câu không nhắc tới", entry.id());
        return null;
    }

    private static final Pattern EXPRESSION = Pattern.compile("\\d(\\s*[-+−–×÷*/xX]\\s*|\\s+:\\s+)\\d");

    /** Thẻ là phép tính thì không gắn hình: hình số "10" trên thẻ "30+10" trông như đáp án. */
    protected final String cardImageOf(String asset, String text) {
        return text != null && EXPRESSION.matcher(text).find() ? null : imageOf(asset);
    }

    /** Cùng tệp hình, hoặc hai hình khác bộ của cùng một vật (cùng nhãn). */
    protected final boolean samePicture(String left, String right) {
        if (left == null || right == null) return false;
        if (left.equals(right)) return true;
        var first = assets.findByUrl(left);
        var second = assets.findByUrl(right);
        return first != null && second != null && first.label().equalsIgnoreCase(second.label());
    }

    public GameType supportedType() {
        return supportedType;
    }

    public final G create(AiGameOutput output, GameDslRequest request) {
        return create(output, request, null);
    }

    public final G create(AiGameOutput output, GameDslRequest request, VisualClozeImageGenerationInput imageInput) {
        if (!outputClass.isInstance(output)) {
            throw new IllegalArgumentException("Loại game " + supportedType + " cần kết quả AI kiểu "
                    + outputClass.getSimpleName() + ", nhưng nhận được "
                    + (output == null ? "null" : output.getClass().getSimpleName()));
        }
        List<A> aiQuestions = aiQuestionsOf(outputClass.cast(output));
        int timeLimit = GameDefaults.timeLimitSeconds(supportedType, request.gradeLevel());
        int points = GameDefaults.points(supportedType);

        List<Q> questions = new ArrayList<>();
        for (int i = 0; i < aiQuestions.size(); i++) {
            questions.add(createQuestion(aiQuestions.get(i), new QuestionBase(Ids.numbered("q", i), timeLimit, points), imageInput));
        }
        GameMetadata metadata = new GameMetadata(
                titleOf(output.title(), request.topic()), request.subject(), request.gradeLevel(),
                TeacherWishes.keepInTopic(request.topic().strip(), MAX_TOPIC_LENGTH), presentationOf(output.presentation()));
        G game = assemble(metadata, new GameplaySettings(GameDefaults.hitboxScale(request.gradeLevel())), questions, imageInput);
        return OnePictureSet.apply(game, assets);
    }

    protected abstract List<A> aiQuestionsOf(O output);

    protected abstract Q createQuestion(A aiQuestion, QuestionBase base);

    protected Q createQuestion(A aiQuestion, QuestionBase base, VisualClozeImageGenerationInput imageInput) {
        return createQuestion(aiQuestion, base);
    }

    protected abstract G assemble(GameMetadata metadata, GameplaySettings settings, List<Q> questions);

    protected G assemble(GameMetadata metadata, GameplaySettings settings, List<Q> questions,
            VisualClozeImageGenerationInput imageInput) {
        return assemble(metadata, settings, questions);
    }

    protected final String schemaVersion() {
        return GameDslSchemaRegistry.SUPPORTED_VERSION;
    }

    /** Tên AI đặt nếu có; không có thì lấy chủ đề, cắt ở ranh giới từ (không cắt giữa chữ) và thêm "…". */
    static String titleOf(String aiTitle, String topic) {
        // AI đôi khi chép nguyên dòng "Mục tiêu: ..." của thẻ ý tưởng làm tên: bỏ và lấy tên ngắn từ ý tưởng.
        if (aiTitle != null && !aiTitle.isBlank() && !GOAL_PREFIX.matcher(nfc(aiTitle)).find()) return truncate(nfc(aiTitle), MAX_TITLE_LENGTH);
        String text = shortIdea(nfc(topic));
        if (text.codePointCount(0, text.length()) <= MAX_TITLE_LENGTH) return text;
        String cut = text.substring(0, text.offsetByCodePoints(0, MAX_TITLE_LENGTH - 1));
        // Chỉ bỏ từ cuối khi bị cắt giữa chữ; bỏ dấu câu thừa trước "…".
        if (!Character.isWhitespace(text.codePointAt(cut.length())) && cut.lastIndexOf(' ') > 0) {
            cut = cut.substring(0, cut.lastIndexOf(' '));
        }
        return cut.replaceAll("[\\p{Punct}\\s]+$", "") + "…";
    }

    private static final Pattern GOAL_PREFIX = Pattern.compile("^[^\\p{L}\\p{N}]*Mục tiêu\\s*:[\\s*\"']*", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    /** Ý tưởng ghép từ thẻ mở đầu bằng "Mục tiêu: ..."; tên game chỉ lấy câu mục tiêu đầu tiên. */
    private static String shortIdea(String topic) {
        var goal = GOAL_PREFIX.matcher(topic);
        if (!goal.find()) return topic;
        String rest = topic.substring(goal.end()).split("\\.(?!\\d)|[\\n;]|Trẻ sẽ", 2)[0].strip();
        return rest.isEmpty() ? topic : rest.substring(0, 1).toUpperCase(java.util.Locale.ROOT) + rest.substring(1);
    }

    private static String nfc(String text) {
        return java.text.Normalizer.normalize(text.strip(), java.text.Normalizer.Form.NFC);
    }

    /** Cắt theo ký tự Unicode để không làm hỏng chữ có dấu. */
    static String truncate(String text, int maxLength) {
        if (text.codePointCount(0, text.length()) <= maxLength) {
            return text;
        }
        return text.substring(0, text.offsetByCodePoints(0, maxLength)).strip();
    }

    /** Lời dẫn AI viết hay đọc luôn đáp án ("...tạo thành từ Rose"); chứa đủ các đáp án thì thay bằng lời chung. */
    protected static String hideAnswer(String audioText, String fallback, String... answers) {
        return reveals(audioText, answers) ? fallback : audioText;
    }

    protected static boolean reveals(String text, String... answers) {
        if (text == null || answers.length == 0) return false;
        String haystack = Normalizer.normalize(text, Normalizer.Form.NFC);
        for (String answer : answers) {
            if (answer == null || answer.isBlank()) return false;
            var word = Pattern.compile("(?<![\\p{L}\\p{M}\\p{N}])"
                    + Pattern.quote(Normalizer.normalize(answer.strip(), Normalizer.Form.NFC))
                    + "(?![\\p{L}\\p{M}\\p{N}])", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
            if (!word.matcher(haystack).find()) return false;
        }
        return true;
    }
}
