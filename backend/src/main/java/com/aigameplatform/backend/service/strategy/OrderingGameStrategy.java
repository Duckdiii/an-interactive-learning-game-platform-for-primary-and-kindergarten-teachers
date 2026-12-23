package com.aigameplatform.backend.service.strategy;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.dto.dsl.GameMetadata;
import com.aigameplatform.backend.dto.dsl.GameplaySettings;
import com.aigameplatform.backend.dto.dsl.OrderStepDsl;
import com.aigameplatform.backend.dto.dsl.OrderingGameDsl;
import com.aigameplatform.backend.dto.dsl.OrderingQuestionDsl;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.question.OrderStep;
import com.aigameplatform.backend.entity.question.OrderingQuestion;
import com.aigameplatform.backend.service.factory.Ids;
import com.aigameplatform.backend.service.validation.GameDslSchemaRegistry;
import tools.jackson.databind.json.JsonMapper;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

@Component
public class OrderingGameStrategy extends GameContentStrategy<OrderingQuestionDsl, OrderingQuestion> {

    public OrderingGameStrategy(JsonMapper jsonMapper) {
        super(OrderingQuestionDsl.class, OrderingQuestion.class, jsonMapper);
        setPromptTemplate("""
                Bạn tạo game ORDERING để người chơi sắp xếp các bước theo thứ tự đúng.
                Dùng steps đúng schema; mỗi bước có text và correctPosition là vị trí đúng (đánh số từ 1, trong giới hạn schema).
                Thứ tự phải có căn cứ và có một trình tự hợp lý; không dùng thứ tự tùy ý hoặc biến thành câu hỏi trắc nghiệm.
                Yêu cầu xếp từ thành câu thì mỗi câu hỏi là một câu: steps là 2-6 từ hoặc cụm từ của câu đó theo đúng thứ tự;
                chọn câu chỉ có một cách xếp đúng (không để trạng ngữ hay từ nào đổi chỗ mà câu vẫn đúng).
                Không để hai mảnh giống nhau (không phân biệt hoa thường): từ lặp thì gộp với từ bên cạnh thành cụm.
                audioText chỉ là lời yêu cầu, không đọc trước câu đúng.
                Chỉ trả JSON theo schema.
                """);
    }

    // "5 bước" là một màn xếp 5 bước, không phải 5 câu.
    private static final Pattern ITEM_COUNT = Pattern.compile("(\\d{1,3})\\s*bước(?![\\p{L}\\p{M}])");

    @Override
    public int itemCount(GameDsl game) {
        return ((OrderingGameDsl) game).questions().stream().mapToInt(q -> q.steps().size()).sum();
    }

    @Override
    public int itemsPerScreen() {
        return 6;
    }

    @Override
    public Pattern itemCountPattern() {
        return ITEM_COUNT;
    }

    @Override
    protected String buildTypeSpecificInstruction(String topic, GradeLevel grade) {
        return "Chủ đề: " + topic + ". Tạo trình tự, chuỗi số hoặc các bước chỉ khi kỹ năng sắp xếp đó được nêu/đỡ bởi YCCĐ ở "
                + grade + "; không áp đặt quy trình ngoài nguồn.";
    }

    /**
     * Entity giữ thứ tự đúng (correctPosition). Các bước mới được lưu cùng câu hỏi.
     */
    @Override
    protected OrderingQuestion toEntity(OrderingQuestionDsl dsl) {
        List<OrderStep> steps = new ArrayList<>();
        for (OrderStepDsl stepDsl : dsl.steps()) {
            OrderStep step = new OrderStep();
            step.setText(stepDsl.text());
            step.setVisualPrompt(stepDsl.visualPrompt());
            step.setImageUrl(stepDsl.imageUrl());
            step.setCorrectPosition(stepDsl.correctPosition());
            steps.add(step);
        }
        steps.sort(Comparator.comparingInt(OrderStep::getCorrectPosition));
        OrderingQuestion question = new OrderingQuestion();
        question.setSteps(steps);
        return question;
    }

    /**
     * Thứ tự hiển thị không được lưu nên dựng lại bằng cách dịch vòng một vị trí: luôn khác thứ tự đúng khi có từ 2
     * bước trở lên (đúng luật Layer 2) và ổn định giữa các lần đọc.
     */
    @Override
    protected OrderingQuestionDsl toDsl(OrderingQuestion entity, String questionId) {
        List<OrderStep> sorted = entity.getSteps().stream()
                .sorted(Comparator.comparingInt(OrderStep::getCorrectPosition)).toList();
        List<OrderStepDsl> display = new ArrayList<>();
        for (int i = 0; i < sorted.size(); i++) {
            OrderStep step = sorted.get((i + 1) % sorted.size());
            // Id bước theo vị trí hiển thị (s1, s2...) vì schema chỉ nhận dạng này.
            display.add(new OrderStepDsl(Ids.numbered("s", i), step.getText(), step.getVisualPrompt(), step.getImageUrl(),
                    step.getCorrectPosition()));
        }
        return new OrderingQuestionDsl(questionId, entity.getTimeLimit(), entity.getPoint(), entity.getAudioText(),
                entity.getAudioUrl(), entity.getVisualPrompt(), entity.getImageUrl(), display,
                entity.getExplanation());
    }

    @Override
    protected GameDsl assemble(GameMetadata metadata, GameplaySettings settings, List<OrderingQuestionDsl> questions) {
        return new OrderingGameDsl(GameDslSchemaRegistry.SUPPORTED_VERSION, GameType.ORDERING, metadata, settings,
                questions);
    }

    @Override
    public GameType getSupportedType() {
        return GameType.ORDERING;
    }
}
