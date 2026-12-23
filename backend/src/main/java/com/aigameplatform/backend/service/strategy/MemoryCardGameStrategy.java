package com.aigameplatform.backend.service.strategy;

import java.util.regex.Pattern;
import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.dto.dsl.GameMetadata;
import com.aigameplatform.backend.dto.dsl.GameplaySettings;
import com.aigameplatform.backend.dto.dsl.MemoryCardGameDsl;
import com.aigameplatform.backend.dto.dsl.MemoryCardQuestionDsl;
import com.aigameplatform.backend.dto.dsl.MemoryPairDsl;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.question.MemoryCardQuestion;
import com.aigameplatform.backend.entity.question.embedded.MemoryPair;
import com.aigameplatform.backend.service.validation.GameDslSchemaRegistry;
import tools.jackson.databind.json.JsonMapper;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class MemoryCardGameStrategy extends GameContentStrategy<MemoryCardQuestionDsl, MemoryCardQuestion> {

    private static final Pattern ITEM_COUNT = Pattern.compile("(\\d{1,3})\\s*cặp(?![\\p{L}\\p{M}])");

    public MemoryCardGameStrategy(JsonMapper jsonMapper) {
        super(MemoryCardQuestionDsl.class, MemoryCardQuestion.class, jsonMapper);
        setPromptTemplate("""
                Bạn tạo game MEMORY_CARD để người chơi lật thẻ và tìm hai thẻ tạo thành một cặp.
                Sinh DTO nội dung AI: mỗi phần tử pairs là một object chứa visualPrompt và text tùy chọn, mô tả mặt
                của thẻ. Bình thường hai thẻ của cặp giống hệt nhau, KHÔNG sinh match. Chỉ khi giáo viên muốn ghép hai
                thứ khác nhau (phép tính với kết quả, hình với chữ, từ với nghĩa) thì thêm match là mặt của thẻ thứ
                hai: mặt chữ phải có text; mặt hình không có text và phải có asset trong danh mục (không có hình phù hợp thì dùng chữ). Ví dụ {"visualPrompt":"phép cộng 3 + 4","text":"3 + 4",
                "match":{"visualPrompt":"số bảy","text":"7"}}. Factory tự tạo định danh và cấu trúc DSL; không tự sinh ID.
                Không mặt nào được xuất hiện ở hai cặp (hai phép tính cùng kết quả sẽ ghép mơ hồ).
                Nội dung ngắn gọn, phù hợp độ tuổi; không tạo câu hỏi trắc nghiệm. Chỉ trả JSON theo schema.
                """);
    }

    @Override
    public int itemCount(com.aigameplatform.backend.dto.dsl.GameDsl game) {
        return ((com.aigameplatform.backend.dto.dsl.MemoryCardGameDsl) game).questions().stream().mapToInt(q -> q.pairs().size()).sum();
    }

    @Override
    public int itemsPerScreen() {
        return 8;
    }

    @Override
    public Pattern itemCountPattern() {
        return ITEM_COUNT;
    }

    @Override
    protected String buildTypeSpecificInstruction(String topic, GradeLevel grade) {
        return "Chủ đề: " + topic + ". Mỗi cặp thẻ phải giúp luyện đúng một quan hệ hoặc nội dung thuộc YCCĐ ở " + grade
                + "; không dùng kiến thức ngoài căn cứ để tạo cặp."
                + " Mỗi cặp chỉ xuất hiện một lần trong cả game, không lặp lại giữa các câu.";
    }

    @Override
    protected MemoryCardQuestion toEntity(MemoryCardQuestionDsl dsl) {
        List<MemoryPair> pairs = new ArrayList<>();
        for (MemoryPairDsl pairDsl : dsl.pairs()) {
            MemoryPair pair = new MemoryPair();
            pair.setPairId(pairDsl.pairId());
            pair.setContent(ChoiceMapping.toEntity(pairDsl.content()));
            if (pairDsl.match() != null) pair.setMatch(ChoiceMapping.toEntity(pairDsl.match()));
            pairs.add(pair);
        }
        MemoryCardQuestion question = new MemoryCardQuestion();
        question.setPairs(pairs);
        return question;
    }

    @Override
    protected MemoryCardQuestionDsl toDsl(MemoryCardQuestion entity, String questionId) {
        List<MemoryPairDsl> pairs = entity.getPairs().stream()
                .map(pair -> new MemoryPairDsl(pair.getPairId(), ChoiceMapping.toDsl(pair.getContent()),
                        pair.getMatch() == null ? null : ChoiceMapping.toDsl(pair.getMatch())))
                .toList();
        return new MemoryCardQuestionDsl(questionId, entity.getTimeLimit(), entity.getPoint(), entity.getAudioText(),
                entity.getAudioUrl(), entity.getVisualPrompt(), entity.getImageUrl(), pairs,
                entity.getExplanation());
    }

    @Override
    protected GameDsl assemble(
            GameMetadata metadata, GameplaySettings settings, List<MemoryCardQuestionDsl> questions) {
        return new MemoryCardGameDsl(GameDslSchemaRegistry.SUPPORTED_VERSION, GameType.MEMORY_CARD, metadata, settings,
                questions);
    }

    @Override
    public GameType getSupportedType() {
        return GameType.MEMORY_CARD;
    }
}
