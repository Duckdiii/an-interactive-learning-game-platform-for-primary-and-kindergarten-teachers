package com.aigameplatform.backend.service.factory;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.dto.dsl.ai.AiGameOutput;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.service.generation.VisualClozeImageGenerationInput;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/** Chọn đúng factory theo loại game (đa hình, không dùng switch). Thiếu factory cho một loại là lỗi khi khởi động. */
@Component
public class GameDslFactoryRegistry {

    private final Map<GameType, AbstractGameDslFactory<?, ?, ?, ?>> factories = new EnumMap<>(GameType.class);

    public GameDslFactoryRegistry(List<AbstractGameDslFactory<?, ?, ?, ?>> allFactories) {
        for (AbstractGameDslFactory<?, ?, ?, ?> factory : allFactories) {
            if (factories.put(factory.supportedType(), factory) != null) {
                throw new IllegalStateException("Có hơn một factory cho loại game " + factory.supportedType());
            }
        }
        for (GameType type : GameType.dslTypes()) {
            if (!factories.containsKey(type)) {
                throw new IllegalStateException("Chưa có factory cho loại game " + type);
            }
        }
    }

    public GameDsl create(GameType type, AiGameOutput output, GameDslRequest request) {
        return honorWishes(factories.get(type).create(output, request), request);
    }

    public GameDsl create(GameType type, AiGameOutput output, GameDslRequest request,
            VisualClozeImageGenerationInput imageInput) {
        if (type == GameType.ODD_ONE_OUT
                && request.effectiveVisualClozeMode() == com.aigameplatform.backend.entity.enums.VisualClozeMode.IMAGE)
            return ((OddOneOutGameDslFactory) factories.get(type)).createImage(output, request);
        if (type == GameType.AUDIO_VISUAL_MATCH
                && request.effectiveVisualClozeMode() == com.aigameplatform.backend.entity.enums.VisualClozeMode.IMAGE)
            return ((AudioVisualMatchGameDslFactory) factories.get(type)).createCatalog(output, request);
        return honorWishes(factories.get(type).create(output, request, imageInput), request);
    }

    private static GameDsl honorWishes(GameDsl game, GameDslRequest request) {
        return TeacherWishes.noPictures(request.topic()) ? TeacherWishes.withoutPictures(game) : game;
    }
}
