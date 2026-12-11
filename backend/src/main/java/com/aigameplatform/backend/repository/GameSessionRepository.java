package com.aigameplatform.backend.repository;

import com.aigameplatform.backend.entity.enums.SessionStatus;
import com.aigameplatform.backend.entity.session.GameSession;
import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface GameSessionRepository extends JpaRepository<GameSession, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from GameSession s where s.id = :id")
    Optional<GameSession> findByIdForUpdate(@Param("id") String id);

    boolean existsByGame_Id(String gameId);

    boolean existsByGame_IdAndAccessCodeIsNotNullAndStatusIn(String gameId, Collection<SessionStatus> statuses);

    /**
     * Có phiên chưa kết thúc chặn việc sửa game không. Phiên tự luyện (SELF) chỉ chặn khi còn hạn VÀ mới mở sau
     * {@code selfActiveSince}: em mở link rồi bỏ dở không được khóa sửa game suốt 24 giờ hạn của phiên.
     */
    @Query("""
            select count(s) > 0 from GameSession s
            where s.game.id = :gameId and s.status in :statuses
            and not exists (select self.id from SelfSession self where self.id = s.id
                and (self.sessionExpiresAt is null or self.sessionExpiresAt <= :now or s.createdAt <= :selfActiveSince))
            """)
    boolean hasUnfinishedSession(@Param("gameId") String gameId, @Param("statuses") Collection<SessionStatus> statuses,
            @Param("now") LocalDateTime now, @Param("selfActiveSince") LocalDateTime selfActiveSince);

    Optional<GameSession> findByAccessCode(String accessCode);

    boolean existsByAccessCode(String accessCode);

    List<GameSession> findByGame_IdOrderByCreatedAtDesc(String gameId);

    List<GameSession> findByGame_IdAndStatusOrderByCreatedAtDesc(String gameId, SessionStatus status);

    long countByStatus(SessionStatus status);

    long countByStatusIn(Collection<SessionStatus> statuses);

    /** Số phiên do giáo viên mở đã có học sinh vào, và lần gần nhất, cho mọi game của một giáo viên (danh sách game). */
    @Query("""
            select s.game.id as gameId, count(s) as playCount, max(s.createdAt) as lastPlayedAt from TeacherSession s
            where s.game.author.id = :teacherId and s.participants is not empty
            group by s.game.id
            """)
    List<GamePlayStats> findPlayStatsByAuthor(@Param("teacherId") String teacherId);

    interface GamePlayStats {
        String getGameId();

        long getPlayCount();

        LocalDateTime getLastPlayedAt();
    }
}
