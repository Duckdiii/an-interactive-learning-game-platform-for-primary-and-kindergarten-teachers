package com.aigameplatform.backend.service.validation.rule;

import com.aigameplatform.backend.dto.dsl.MemoryCardGameDsl;
import com.aigameplatform.backend.dto.dsl.MemoryCardQuestionDsl;
import com.aigameplatform.backend.dto.dsl.MemoryPairDsl;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.service.validation.ValidationError;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class MemoryCardRule extends AbstractGameRule<MemoryCardGameDsl, MemoryCardQuestionDsl> {

    public MemoryCardRule() {
        super(GameType.MEMORY_CARD, MemoryCardGameDsl.class);
    }

    @Override
    protected List<MemoryCardQuestionDsl> questionsOf(MemoryCardGameDsl game) {
        return game.questions();
    }

    @Override
    protected void checkQuestion(MemoryCardQuestionDsl question, String path, List<ValidationError> errors) {
        String pairsPath = path + ".pairs";
        RuleSupport.checkUnique(question.pairs(), MemoryPairDsl::pairId, pairsPath, "pairId", errors);
        // Một mặt thẻ xuất hiện ở hai cặp thì trẻ lật trúng hai thẻ giống hệt mà vẫn bị tính sai.
        record Face(int pair, String field, String key) {
        }
        List<Face> faces = new ArrayList<>();
        for (int i = 0; i < question.pairs().size(); i++) {
            var pair = question.pairs().get(i);
            var content = new Face(i, "content", RuleSupport.sideKey(pair.content()));
            faces.add(content);
            if (pair.match() != null && !RuleSupport.sideKey(pair.match()).equals(content.key())) {
                faces.add(new Face(i, "match", RuleSupport.sideKey(pair.match())));
            }
        }
        RuleSupport.checkUnique(faces, Face::key,
                i -> pairsPath + "[" + faces.get(i).pair() + "]." + faces.get(i).field(), errors);
    }
}
