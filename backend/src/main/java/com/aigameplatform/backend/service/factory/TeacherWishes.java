package com.aigameplatform.backend.service.factory;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** Lời dặn rõ ràng của giáo viên mà AI hay bỏ qua, nên kiểm bằng chữ. */
public final class TeacherWishes {

    // Chỉ nhận khi "hình/ảnh" kết thúc ý: "không dùng hình tròn", "không dùng ảnh bạo lực" là chuyện khác.
    private static final Pattern NO_PICTURES = Pattern.compile("(?<![\\p{L}\\p{M}])(?:không|đừng|ko) (?:cần |dùng |kèm |chèn |thêm )?"
            + "(?:tranh ảnh|hình ảnh|hình|ảnh|tranh)(?=\\s*(?:$|[.,;:!?)\\n»]|(?:nào|gì|nhé|nha|đâu|vẽ|minh họa|minh hoạ|trang trí|trên|trong)(?![\\p{L}\\p{M}])))");
    private static final List<String> TEXT_FIELDS = List.of("text", "questionText", "label", "correctWord");
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private TeacherWishes() {
    }

    public static String normalized(String text) {
        return text == null ? "" : Normalizer.normalize(text, Normalizer.Form.NFC).toLowerCase(Locale.ROOT);
    }

    public static boolean noPictures(String text) {
        return NO_PICTURES.matcher(normalized(text)).find();
    }

    /** Chủ đề lưu trong game bị cắt ngắn; giữ lời dặn để lần làm lại sau vẫn thấy. */
    static String keepInTopic(String topic, int maxLength) {
        String cut = AbstractGameDslFactory.truncate(topic, maxLength);
        if (!noPictures(topic) || noPictures(cut)) return cut;
        String wish = " Không dùng hình.";
        return AbstractGameDslFactory.truncate(topic, maxLength - wish.length()) + wish;
    }

    /** Bỏ hình ở mọi mục đã có chữ; mục chỉ có hình (nghe chọn hình, cặp hình và chữ) giữ nguyên để game còn chơi được. */
    static GameDsl withoutPictures(GameDsl game) {
        JsonNode tree = JSON.valueToTree(game);
        strip(tree);
        return JSON.treeToValue(tree, game.getClass());
    }

    private static void strip(JsonNode node) {
        if (node instanceof ObjectNode object
                && TEXT_FIELDS.stream().anyMatch(field -> !object.path(field).asString("").isBlank())) {
            object.remove("imageUrl");
            // Còn mô tả hình thì QuestionIllustrationEnricher lại gắn ảnh.
            object.remove("visualPrompt");
        }
        node.forEach(TeacherWishes::strip);
    }
}
