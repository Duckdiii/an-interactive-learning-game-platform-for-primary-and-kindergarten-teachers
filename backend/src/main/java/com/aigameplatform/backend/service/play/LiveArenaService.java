package com.aigameplatform.backend.service.play;

import com.aigameplatform.backend.dto.livearena.AnswerStatusPayload;
import com.aigameplatform.backend.dto.livearena.KickedPayload;
import com.aigameplatform.backend.dto.livearena.LeaderboardEntryDto;
import com.aigameplatform.backend.dto.livearena.LeaderboardUpdatedPayload;
import com.aigameplatform.backend.dto.livearena.ParticipantDto;
import com.aigameplatform.backend.dto.livearena.ParticipantsUpdatedPayload;
import com.aigameplatform.backend.entity.session.SessionParticipantScore;
import com.aigameplatform.backend.repository.SessionParticipantScoreRepository;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LiveArenaService {

    // Kết quả của StudentPlayService chưa có thời hạn từng câu nên dùng mức chung.
    private static final long DEFAULT_TIME_LIMIT_MS = 30_000L;
    private static final int LOCK_STRIPES = 64;

    private final Object[] sessionLocks = initLocks();
    private final SimpMessagingTemplate messagingTemplate;
    private final SessionParticipantRegistry sessionParticipantRegistry;
    private final LeaderboardRegistry leaderboardRegistry;
    private final SessionParticipantScoreRepository sessionParticipantScoreRepository;
    private final ScoringService scoringService;
    private final QuestionClock questionClock;

    public LiveArenaService(
            SimpMessagingTemplate messagingTemplate,
            SessionParticipantRegistry sessionParticipantRegistry,
            LeaderboardRegistry leaderboardRegistry,
            SessionParticipantScoreRepository sessionParticipantScoreRepository,
            ScoringService scoringService,
            QuestionClock questionClock) {
        this.messagingTemplate = messagingTemplate;
        this.sessionParticipantRegistry = sessionParticipantRegistry;
        this.leaderboardRegistry = leaderboardRegistry;
        this.sessionParticipantScoreRepository = sessionParticipantScoreRepository;
        this.scoringService = scoringService;
        this.questionClock = questionClock;
    }

    /** Học sinh tải câu hỏi: bắt đầu đo giờ phía server. */
    public void startQuestionClock(String sessionId, String participantId) {
        questionClock.start(sessionId, participantId);
    }

    public void pauseQuestionClock(String sessionId) {
        questionClock.pauseSession(sessionId);
    }

    public void resumeQuestionClock(String sessionId) {
        questionClock.resumeSession(sessionId);
    }

    /**
     * Chấm điểm một câu trả lời bằng giờ server rồi phát bảng xếp hạng. Câu gửi lại hoặc chưa tải đề
     * thì không cộng điểm. participantId phải đã được StudentPlayService xác thực.
     */
    public void recordAnswer(String sessionId, String participantId, String questionId, boolean isCorrect) {
        boolean updated = false;
        synchronized (lockFor(sessionId)) {
            if (!sessionParticipantRegistry.hasParticipant(sessionId, participantId)) return;
            var elapsed = questionClock.lap(sessionId, participantId, questionId);
            if (elapsed.isPresent()) {
                int points = scoringService.calculateScore(isCorrect, elapsed.get(), DEFAULT_TIME_LIMIT_MS);
                leaderboardRegistry.addScore(sessionId, participantId, getParticipantName(sessionId, participantId), points);
                updated = true;
            }
        }
        if (updated) broadcastLeaderboard(sessionId);
    }

    /**
     * Cập nhật bảng xếp hạng theo tổng điểm do server tính (participant.score) sau khi nộp một câu.
     * Chỉ áp dụng cho học sinh đã vào phòng live; chơi tự do (SELF) không có bảng xếp hạng.
     */
    public void syncScore(String sessionId, String participantId, int totalScore) {
        synchronized (lockFor(sessionId)) {
            if (!sessionParticipantRegistry.hasParticipant(sessionId, participantId)) return;
            leaderboardRegistry.setScore(sessionId, participantId, getParticipantName(sessionId, participantId), totalScore);
        }
        broadcastLeaderboard(sessionId);
    }

    public void registerHost(String sessionId, String hostId) {
        sessionParticipantRegistry.registerHost(sessionId, hostId);
    }

    public void addParticipant(String sessionId, ParticipantDto participant) {
        sessionParticipantRegistry.addOrUpdate(sessionId, participant);
        messagingTemplate.convertAndSend(
                "/topic/session/" + sessionId + "/participants",
                new ParticipantsUpdatedPayload(sessionParticipantRegistry.getAll(sessionId)));
    }

    public String getParticipantName(String sessionId, String participantId) {
        List<ParticipantDto> participants = sessionParticipantRegistry.getAll(sessionId);
        for (ParticipantDto p : participants) {
            if (p.id().equals(participantId)) {
                return p.name();
            }
        }
        return "Học sinh";
    }

    public boolean isHost(String sessionId, String requesterId) {
        return sessionParticipantRegistry.isHost(sessionId, requesterId);
    }

    public void broadcastAnswerStatus(String sessionId, String participantId) {
        messagingTemplate.convertAndSend(
                "/topic/session/" + sessionId + "/answer-status",
                new AnswerStatusPayload(participantId, true)
        );
    }

    public void broadcastLeaderboard(String sessionId) {
        List<LeaderboardRegistry.ScoreEntry> sorted = leaderboardRegistry.getSortedLeaderboard(sessionId);
        List<LeaderboardEntryDto> entries = new ArrayList<>();
        for (int i = 0; i < sorted.size(); i++) {
            LeaderboardRegistry.ScoreEntry entry = sorted.get(i);
            entries.add(new LeaderboardEntryDto(i + 1, entry.getParticipantName(), entry.getTotalScore()));
        }
        messagingTemplate.convertAndSend(
                "/topic/session/" + sessionId + "/leaderboard",
                new LeaderboardUpdatedPayload(entries)
        );
    }

    @Transactional
    void endSessionAndPersistScores(String sessionId) {
        List<LeaderboardRegistry.ScoreEntry> finalScores;
        synchronized (lockFor(sessionId)) {
            // Dọn danh sách tham gia trước để syncScore/recordAnswer đang chạy song song không thể ghi lại biệt danh vào bộ nhớ.
            sessionParticipantRegistry.clear(sessionId);
            questionClock.clearSession(sessionId);
            finalScores = leaderboardRegistry.drainSession(sessionId);
        }

        if (!finalScores.isEmpty()) {
            List<SessionParticipantScore> entities = finalScores.stream()
                    .map(entry -> SessionParticipantScore.builder()
                            .sessionId(sessionId)
                            .participantId(entry.getParticipantId())
                            // NFR-02: không lưu biệt danh học sinh khi đóng phòng, chỉ lưu điểm ẩn danh.
                            .participantName(null)
                            .finalScore(entry.getTotalScore())
                            .createdAt(LocalDateTime.now())
                            .build())
                    .toList();

            sessionParticipantScoreRepository.saveAll(entities);
        }
    }

    private Object lockFor(String sessionId) {
        int index = sessionId == null ? 0 : Math.floorMod(sessionId.hashCode(), LOCK_STRIPES);
        return sessionLocks[index];
    }

    private static Object[] initLocks() {
        Object[] locks = new Object[LOCK_STRIPES];
        for (int i = 0; i < LOCK_STRIPES; i++) locks[i] = new Object();
        return locks;
    }

    public void kickParticipant(String sessionId, String requesterId, String participantId) {
        if (!isHost(sessionId, requesterId)) {
            throw new AccessDeniedException("Chỉ giáo viên mới được loại học sinh khỏi phiên");
        }

        removeParticipant(sessionId, participantId);
    }

    public void removeParticipant(String sessionId, String participantId) {
        sessionParticipantRegistry.remove(sessionId, participantId);

        // Báo riêng cho học sinh bị kick (ngắt kết nối phía client)
        messagingTemplate.convertAndSendToUser(
                participantId,
                "/queue/kicked",
                new KickedPayload(sessionId)
        );

        // Báo cho tất cả client còn lại cập nhật danh sách
        messagingTemplate.convertAndSend(
                "/topic/session/" + sessionId + "/participants",
                new ParticipantsUpdatedPayload(sessionParticipantRegistry.getAll(sessionId))
        );
    }
}
