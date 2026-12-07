package com.aigameplatform.backend.dto.response;

import com.aigameplatform.backend.entity.Game;
import com.aigameplatform.backend.entity.enums.GameType;
import java.time.Instant;

/** {@code GameSummary} của openapi.yaml: rút gọn, không kèm nội dung. Game CUSTOM lấy tên/môn/lớp từ metadata CPF (đã chép vào Game). */
public record GameSummaryResponse(String gameId, String title, String gameType, String subject, String gradeLevel,
        String status, String shareCode, String shareUrl, String thumbnailUrl, Instant updatedAt,
        Integer questionCount, int playCount, Instant lastPlayedAt) {

    /** Game CUSTOM là một tài liệu CPF (một "câu"), nên không có số câu để hiện. */
    public static GameSummaryResponse of(Game game, long questionCount, long playCount, Instant lastPlayedAt) {
        return new GameSummaryResponse(game.getId(), game.getTitle(), game.getGameType().name(),
                game.getSubject() == null ? null : game.getSubject().name(),
                game.getGrade() == null ? null : game.getGrade().name(),
                game.getStatus().name(), game.getShareCode(), null, null, game.getUpdatedAt(),
                game.getGameType() == GameType.CUSTOM ? null : Math.toIntExact(questionCount),
                Math.toIntExact(playCount), lastPlayedAt);
    }
}
