package com.aigameplatform.backend.service.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.dto.dsl.GameMetadata;
import com.aigameplatform.backend.dto.dsl.GameplaySettings;
import com.aigameplatform.backend.dto.dsl.OddOneOutGameDsl;
import com.aigameplatform.backend.dto.dsl.OddOneOutQuestionDsl;
import com.aigameplatform.backend.dto.dsl.TextChoiceDsl;
import com.aigameplatform.backend.entity.Game;
import com.aigameplatform.backend.entity.enums.GameStatus;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.OddOneOutMode;
import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.repository.GameRepository;
import com.aigameplatform.backend.service.strategy.GameContentStrategy;
import com.aigameplatform.backend.service.strategy.GameContentStrategyRegistry;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class PublishedImageAuditTest {
    private final GameRepository games = mock(GameRepository.class);
    private final GameContentStrategyRegistry strategies = mock(GameContentStrategyRegistry.class);
    private final GameContentStrategy strategy = mock(GameContentStrategy.class);
    private final PublishedImageSafety imageSafety = mock(PublishedImageSafety.class);
    private final PublishedImageAudit audit = new PublishedImageAudit(games, strategies, imageSafety, JsonMapper.builder().build());

    private Game published(String id, String imageUrl) {
        Game game = new Game();
        game.setId(id);
        game.setGameType(GameType.ODD_ONE_OUT);
        game.setStatus(GameStatus.PUBLISHED);
        var question = new OddOneOutQuestionDsl("q1", 30, 10, null, null, null, null,
                List.of(new TextChoiceDsl("a", "Táo", "apple", imageUrl), new TextChoiceDsl("b", "Chuối")), "b", "Hình nào khác?");
        when(strategy.toGameDsl(game)).thenReturn(new OddOneOutGameDsl("1.1.0", GameType.ODD_ONE_OUT, OddOneOutMode.IMAGE,
                new GameMetadata("Trái cây", Subject.VIETNAMESE, GradeLevel.GRADE_1, "Trái cây"),
                new GameplaySettings(1), List.of(question)));
        return game;
    }

    @Test
    void gameWithExternalImageGoesBackToDraftAndTrustedOnesStayPublished() {
        Game external = published("external", "https://scene.example/a.png");
        Game catalog = published("catalog", "/assets/noto/a.svg");
        when(strategies.get(GameType.ODD_ONE_OUT)).thenReturn(strategy);
        when(games.findByStatusAndGameTypeIn(eq(GameStatus.PUBLISHED), any())).thenReturn(List.of(external, catalog));
        when(imageSafety.needsModeration("https://scene.example/a.png")).thenReturn(true);

        audit.run();

        assertThat(external.getStatus()).isEqualTo(GameStatus.DRAFT);
        assertThat(catalog.getStatus()).isEqualTo(GameStatus.PUBLISHED);
        verify(games).save(external);
        verify(games, never()).save(catalog);
    }
}
