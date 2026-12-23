package com.aigameplatform.backend.service.factory;

import com.aigameplatform.backend.dto.dsl.GameMetadata;
import com.aigameplatform.backend.dto.dsl.GameplaySettings;
import com.aigameplatform.backend.dto.dsl.MemoryCardGameDsl;
import com.aigameplatform.backend.dto.dsl.MemoryCardQuestionDsl;
import com.aigameplatform.backend.dto.dsl.MemoryPairDsl;
import com.aigameplatform.backend.dto.dsl.PairSideDsl;
import com.aigameplatform.backend.dto.dsl.ai.AiMemoryCard;
import com.aigameplatform.backend.dto.dsl.ai.AiSide;
import com.aigameplatform.backend.dto.dsl.ai.MemoryCardAiOutput;
import com.aigameplatform.backend.dto.dsl.ai.MemoryCardAiQuestion;
import com.aigameplatform.backend.entity.enums.GameType;
import java.util.ArrayList;
import java.util.List;
import java.util.random.RandomGenerator;
import org.springframework.stereotype.Component;

@Component
public class MemoryCardGameDslFactory extends
        AbstractGameDslFactory<MemoryCardAiOutput, MemoryCardAiQuestion, MemoryCardQuestionDsl, MemoryCardGameDsl> {

    public MemoryCardGameDslFactory(RandomGenerator random, GameAssetCatalog assets) {
        super(GameType.MEMORY_CARD, MemoryCardAiOutput.class, random, assets);
    }

    @Override
    protected List<MemoryCardAiQuestion> aiQuestionsOf(MemoryCardAiOutput output) {
        return output.questions();
    }

    @Override
    protected MemoryCardQuestionDsl createQuestion(MemoryCardAiQuestion ai, QuestionBase base) {
        List<MemoryPairDsl> pairs = new ArrayList<>();
        for (int i = 0; i < ai.pairs().size(); i++) {
            var card = ai.pairs().get(i);
            pairs.add(pairOf(Ids.numbered("p", i), card));
        }
        return new MemoryCardQuestionDsl(base.id(), base.timeLimitSeconds(), base.points(), ai.audioText(), null,
                null, null, pairs);
    }

    /** Hai mặt khác nhau mà cùng hình thì bỏ hình ở mặt có chữ, nếu không trẻ ghép theo hình mà không cần nghĩ. */
    private MemoryPairDsl pairOf(String pairId, AiMemoryCard card) {
        String image = cardImageOf(card.asset(), card.text());
        AiSide other = card.match();
        // AI điền match y hệt mặt chính: coi là cặp hai thẻ giống nhau.
        if (other == null || (other.text() != null && other.text().equalsIgnoreCase(card.text()))) {
            return new MemoryPairDsl(pairId, new PairSideDsl(card.text(), card.visualPrompt(), image));
        }
        String otherImage = cardImageOf(other.asset(), other.text());
        if (samePicture(image, otherImage)) {
            if (other.text() != null) otherImage = null;
            else if (card.text() != null) image = null;
        }
        return new MemoryPairDsl(pairId, new PairSideDsl(card.text(), card.visualPrompt(), image),
                new PairSideDsl(other.text(), other.visualPrompt(), otherImage));
    }

    @Override
    protected MemoryCardGameDsl assemble(
            GameMetadata metadata, GameplaySettings settings, List<MemoryCardQuestionDsl> questions) {
        return new MemoryCardGameDsl(schemaVersion(), supportedType(), metadata, settings, questions);
    }
}
