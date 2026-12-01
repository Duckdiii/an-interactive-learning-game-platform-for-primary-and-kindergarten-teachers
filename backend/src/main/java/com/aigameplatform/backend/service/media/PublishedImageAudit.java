package com.aigameplatform.backend.service.media;

import com.aigameplatform.backend.entity.Game;
import com.aigameplatform.backend.entity.enums.GameStatus;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.repository.GameRepository;
import com.aigameplatform.backend.service.strategy.GameContentStrategyRegistry;
import com.aigameplatform.backend.service.validation.MediaUrlPolicy;
import java.util.Collection;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * Chạy một lần khi khởi động (bật bằng {@code app.media.audit-published-images=true}): game đã xuất bản từ trước khi có kiểm duyệt
 * và sao chép ảnh lúc xuất bản mà còn trỏ tới ảnh nguồn ngoài thì về bản nháp. Giáo viên xuất bản lại để ảnh được kiểm duyệt
 * và chép vào kho hệ thống; mã chia sẻ cũ được giữ nên link đã phát vẫn dùng được sau khi xuất bản lại.
 */
@Slf4j
@Component
@ConditionalOnProperty(name = "app.media.audit-published-images", havingValue = "true")
public class PublishedImageAudit implements CommandLineRunner {
    private static final Collection<GameType> IMAGE_TYPES = List.of(GameType.VISUAL_CLOZE, GameType.ODD_ONE_OUT);

    private final GameRepository games;
    private final GameContentStrategyRegistry strategies;
    private final PublishedImageSafety imageSafety;
    private final JsonMapper mapper;

    public PublishedImageAudit(GameRepository games, GameContentStrategyRegistry strategies,
            PublishedImageSafety imageSafety, JsonMapper mapper) {
        this.games = games;
        this.strategies = strategies;
        this.imageSafety = imageSafety;
        this.mapper = mapper;
    }

    @Override
    @Transactional
    public void run(String... args) {
        int demoted = 0;
        int failed = 0;
        for (Game game : games.findByStatusAndGameTypeIn(GameStatus.PUBLISHED, IMAGE_TYPES)) {
            try {
                // Chỉ xét ảnh: audioUrl ngoài không được kiểm hay chép khi xuất bản lại nên không thể làm game thoát khỏi lần rà.
                var urls = MediaUrlPolicy.imageUrlsIn(mapper.valueToTree(strategies.get(game.getGameType()).toGameDsl(game)));
                if (urls.stream().anyMatch(imageSafety::needsModeration)) {
                    game.setStatus(GameStatus.DRAFT);
                    games.save(game);
                    demoted++;
                    log.warn("Rà ảnh: game {} về bản nháp vì còn ảnh nguồn ngoài", game.getId());
                }
            } catch (RuntimeException e) {
                // Một game dữ liệu hỏng không được làm hỏng cả lần rà hay chặn ứng dụng khởi động.
                failed++;
                log.error("Rà ảnh game {} không được: {}", game.getId(), e.toString());
            }
        }
        log.warn("Rà ảnh game đã xuất bản: {} game có ảnh nguồn ngoài đã về bản nháp (cần xuất bản lại), {} game không rà được.",
                demoted, failed);
    }
}
