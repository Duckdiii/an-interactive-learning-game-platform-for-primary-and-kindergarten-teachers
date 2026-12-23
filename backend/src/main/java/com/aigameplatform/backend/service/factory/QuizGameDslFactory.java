package com.aigameplatform.backend.service.factory;

import com.aigameplatform.backend.dto.dsl.GameMetadata;
import com.aigameplatform.backend.dto.dsl.GameplaySettings;
import com.aigameplatform.backend.dto.dsl.QuizGameDsl;
import com.aigameplatform.backend.dto.dsl.QuizQuestionDsl;
import com.aigameplatform.backend.dto.dsl.TextChoiceDsl;
import com.aigameplatform.backend.dto.dsl.ai.QuizAiOutput;
import com.aigameplatform.backend.dto.dsl.ai.QuizAiQuestion;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;
import java.util.random.RandomGenerator;
import org.springframework.stereotype.Component;

/**
 * QuizGameDslFactory: Assembles validated QuizGameDsl from AI output.
 * Stage 2.5 Dressing Integration:
 * - imageUrl từ hình AI chọn trong danh mục (trường asset), không đoán theo từ khóa
 * - Ensures students receive visual sprites in the DSL
 * - Binds audioUrl when audioText is present
 */
@Component
public class QuizGameDslFactory
        extends AbstractGameDslFactory<QuizAiOutput, QuizAiQuestion, QuizQuestionDsl, QuizGameDsl> {

    /** Dấu để trống trong đề: "...", "___", ô vuông, "?" đứng vào chỗ một số hoặc dấu phép tính, hoặc đề tự gọi tên chỗ trống. */
    private static final Pattern BLANK_IN_QUESTION = Pattern.compile("\\.{2,}|…|_{2,}|[□▢⬜☐]"
            + "|\\?(?=\\s*[-+x×÷:=<>−])|(?<=[-+x×÷=<>−,]\\s{0,3})\\?|(?<=\\d\\s)\\?(?=\\s*\\d)"
            + "|chỗ trống|ô trống|chỗ chấm|dấu (?:chấm )?hỏi");

    public QuizGameDslFactory(RandomGenerator random, GameAssetCatalog assets) {
        super(GameType.QUIZ, QuizAiOutput.class, random, assets);
    }

    @Override
    protected List<QuizAiQuestion> aiQuestionsOf(QuizAiOutput output) {
        return output.questions();
    }

    @Override
    protected QuizQuestionDsl createQuestion(QuizAiQuestion ai, QuestionBase base) {
        // AI hay đặt đáp án đúng ở đầu, nên xáo rồi tính lại id của đáp án đúng.
        // Nút Đúng/Sai, Có/Không đổi chỗ giữa các câu thì trẻ dễ bấm nhầm: luôn để Đúng, Có bên trái.
        List<Integer> order = yesNoOrder(ai.options())
                .orElseGet(() -> ShuffleSupport.shuffledIndices(ai.options().size(), random));
        List<TextChoiceDsl> options = new ArrayList<>();
        String correctOptionId = null;
        for (int position = 0; position < order.size(); position++) {
            int original = order.get(position);
            String id = Ids.positional(position);
            options.add(new TextChoiceDsl(id, ai.options().get(original)));
            if (original == ai.correctIndex()) {
                correctOptionId = id;
            }
        }

        // Chặng 2.5: Gắn tài nguyên hình ảnh trực quan. audioUrl chỉ được gắn khi đã có tệp TTS thật.
        String imageUrl = imageOf(ai.asset(), ai.text(), ai.visualPrompt(), ai.audioText(), String.join(" ", ai.options()));

        return new QuizQuestionDsl(
                base.id(),
                base.timeLimitSeconds(),
                base.points(),
                audioTextOf(ai),
                null,
                ai.visualPrompt(),
                imageUrl,
                ai.text(),
                options,
                correctOptionId,
                ai.explanation());
    }

    private static final List<List<String>> YES_NO = List.of(
            List.of("đúng", "sai"), List.of("có", "không"), List.of("true", "false"), List.of("yes", "no"));

    private static Optional<List<Integer>> yesNoOrder(List<String> options) {
        List<String> plain = options.stream().map(o -> TeacherWishes.normalized(o).strip()).toList();
        return YES_NO.stream().filter(pair -> plain.size() == 2 && plain.containsAll(pair))
                .map(pair -> pair.stream().map(plain::indexOf).toList()).findFirst();
    }

    /** AI có lúc đọc "các số chỗ trống" thay cho các con số; bỏ lời đọc đó thì giọng đọc dùng nguyên câu hỏi. */
    private static String audioTextOf(QuizAiQuestion ai) {
        String audio = ai.audioText();
        boolean inventedBlank = audio != null && audio.toLowerCase(Locale.ROOT).contains("chỗ trống")
                && !BLANK_IN_QUESTION.matcher(ai.text().toLowerCase(Locale.ROOT)).find();
        return inventedBlank ? null : audio;
    }

    @Override
    protected QuizGameDsl assemble(GameMetadata metadata, GameplaySettings settings, List<QuizQuestionDsl> questions) {
        if (metadata.gradeLevel() == GradeLevel.KINDERGARTEN) {
            questions = questions.stream().map(QuizGameDslFactory::ascending).toList();
        }
        return new QuizGameDsl(schemaVersion(), supportedType(), metadata, settings, questions);
    }

    /** Trẻ mầm non đếm theo thứ tự: đáp án toàn số thì xếp tăng dần (đánh lại id theo vị trí). */
    private static QuizQuestionDsl ascending(QuizQuestionDsl q) {
        if (!q.options().stream().allMatch(o -> o.text().strip().matches("\\d{1,6}"))) return q;
        List<TextChoiceDsl> sorted = q.options().stream()
                .sorted(java.util.Comparator.comparingInt((TextChoiceDsl o) -> Integer.parseInt(o.text().strip()))).toList();
        List<TextChoiceDsl> options = new ArrayList<>();
        String correct = null;
        for (int i = 0; i < sorted.size(); i++) {
            options.add(new TextChoiceDsl(Ids.positional(i), sorted.get(i).text()));
            if (sorted.get(i).id().equals(q.correctOptionId())) correct = Ids.positional(i);
        }
        return new QuizQuestionDsl(q.id(), q.timeLimitSeconds(), q.points(), q.audioText(), q.audioUrl(), q.visualPrompt(),
                q.imageUrl(), q.questionText(), options, correct, q.explanation());
    }

}
