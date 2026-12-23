package com.aigameplatform.backend.service.factory;

import com.aigameplatform.backend.dto.dsl.GameMetadata;
import com.aigameplatform.backend.dto.dsl.GameplaySettings;
import com.aigameplatform.backend.dto.dsl.MatchingGameDsl;
import com.aigameplatform.backend.dto.dsl.MatchingPairDsl;
import com.aigameplatform.backend.dto.dsl.MatchingQuestionDsl;
import com.aigameplatform.backend.dto.dsl.PairSideDsl;
import com.aigameplatform.backend.dto.dsl.ai.AiSide;
import com.aigameplatform.backend.dto.dsl.ai.MatchingAiOutput;
import com.aigameplatform.backend.dto.dsl.ai.MatchingAiQuestion;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.Subject;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import java.util.random.RandomGenerator;
import org.springframework.stereotype.Component;

@Component
public class MatchingGameDslFactory extends
        AbstractGameDslFactory<MatchingAiOutput, MatchingAiQuestion, MatchingQuestionDsl, MatchingGameDsl> {

    public MatchingGameDslFactory(RandomGenerator random, GameAssetCatalog assets) {
        super(GameType.MATCHING, MatchingAiOutput.class, random, assets);
    }

    @Override
    protected List<MatchingAiQuestion> aiQuestionsOf(MatchingAiOutput output) {
        return output.questions();
    }

    @Override
    protected MatchingQuestionDsl createQuestion(MatchingAiQuestion ai, QuestionBase base) {
        List<MatchingPairDsl> pairs = new ArrayList<>();
        for (int i = 0; i < ai.pairs().size(); i++) {
            var pair = ai.pairs().get(i);
            pairs.add(new MatchingPairDsl(Ids.numbered("p", i), side(pair.left()), side(pair.right())));
        }
        // Hai vế cùng một hình thì bé nối theo hình, không cần đọc chữ: bỏ hình cả cột phải.
        if (pairs.stream().anyMatch(pair -> samePicture(pair.left().imageUrl(), pair.right().imageUrl()))) {
            pairs.replaceAll(pair -> new MatchingPairDsl(pair.pairId(), pair.left(),
                    new PairSideDsl(pair.right().text(), pair.right().visualPrompt(), null)));
        }
        boolean leaked = ai.pairs().stream().anyMatch(pair -> reveals(ai.audioText(), pair.left().text(), pair.right().text()));
        return new MatchingQuestionDsl(base.id(), base.timeLimitSeconds(), base.points(),
                leaked ? "Em hãy nối mỗi mục bên trái với mục phù hợp ở bên phải." : ai.audioText(), null,
                null, null, pairs);
    }

    @Override
    protected MatchingGameDsl assemble(
            GameMetadata metadata, GameplaySettings settings, List<MatchingQuestionDsl> questions) {
        if (metadata.subject() == Subject.ENGLISH && TeacherWishes.normalized(metadata.topic()).contains("hình")
                && !TeacherWishes.noPictures(metadata.topic())) {
            questions = questions.stream().map(MatchingGameDslFactory::pictureColumnWithoutWords).toList();
        }
        return new MatchingGameDsl(schemaVersion(), supportedType(), metadata, settings, questions);
    }

    private static final Pattern ASCII = Pattern.compile("\\p{ASCII}*");

    /** Nối hình với từ tiếng Anh: chữ tiếng Việt cạnh hình làm bé nối theo nghĩa mà không cần nhìn hình. */
    private static MatchingQuestionDsl pictureColumnWithoutWords(MatchingQuestionDsl q) {
        boolean pictureToWord = q.pairs().stream().allMatch(pair -> pair.left().imageUrl() != null
                && pair.right().imageUrl() == null && pair.right().text() != null)
                && q.pairs().stream().map(pair -> pair.left().imageUrl()).distinct().count() == q.pairs().size()
                // Chỉ xoá khi chắc cột phải là tiếng Anh (không dấu) còn cột hình là tiếng Việt, không xoá mất từ cần học.
                && q.pairs().stream().allMatch(pair -> ASCII.matcher(pair.right().text()).matches())
                && q.pairs().stream().anyMatch(pair -> pair.left().text() != null && !ASCII.matcher(pair.left().text()).matches());
        if (!pictureToWord) return q;
        List<MatchingPairDsl> pairs = q.pairs().stream().map(pair -> new MatchingPairDsl(pair.pairId(),
                new PairSideDsl(null,
                pair.left().text() == null ? pair.right().text() : pair.left().text(), pair.left().imageUrl()), pair.right())).toList();
        return new MatchingQuestionDsl(q.id(), q.timeLimitSeconds(), q.points(), q.audioText(), q.audioUrl(),
                q.visualPrompt(), q.imageUrl(), pairs);
    }

    private PairSideDsl side(AiSide ai) {
        return new PairSideDsl(ai.text(), ai.visualPrompt(), cardImageOf(ai.asset(), ai.text()));
    }
}
