package com.aigameplatform.backend.service.play;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;

import com.aigameplatform.backend.entity.enums.SessionStatus;
import com.aigameplatform.backend.entity.session.SoloSession;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Bảng chuyển trạng thái phòng chơi, xem mục 1 của docs/testing/test-design-vao-phong-cham-diem.md. */
class SessionStateTransitionTest {

    private final SessionServiceFixture fixture = new SessionServiceFixture();

    @ParameterizedTest(name = "{1} khi {0} -> {2}")
    @CsvSource({
            "WAITING, start,  ACTIVE", "WAITING, pause,  CONFLICT", "WAITING, resume, CONFLICT", "WAITING, close, CLOSED",
            "ACTIVE,  start,  ACTIVE", "ACTIVE,  pause,  PAUSED",   "ACTIVE,  resume, ACTIVE",   "ACTIVE,  close, CLOSED",
            "PAUSED,  start,  CONFLICT", "PAUSED, pause, PAUSED",   "PAUSED,  resume, ACTIVE",   "PAUSED,  close, CLOSED",
            "CLOSED,  start,  CONFLICT", "CLOSED, pause, CONFLICT", "CLOSED,  resume, CONFLICT", "CLOSED,  close, CLOSED",
    })
    void teacherAction(SessionStatus from, String action, String expected) {
        SoloSession session = fixture.session(from);
        Runnable act = () -> {
            switch (action) {
                case "start" -> fixture.service.startSession("s1", fixture.teacher);
                case "pause" -> fixture.service.pauseSession("s1", fixture.teacher);
                case "resume" -> fixture.service.resumeSession("s1", fixture.teacher);
                case "close" -> fixture.service.closeSession("s1", fixture.teacher);
                default -> throw new IllegalArgumentException(action);
            }
        };

        if ("CONFLICT".equals(expected)) {
            assertThatThrownBy(act::run).isInstanceOf(ApiException.class)
                    .extracting("errorCode").isEqualTo(ErrorCode.CONFLICT);
            assertThat(session.getStatus()).isEqualTo(from);
        } else {
            act.run();
            assertThat(session.getStatus()).isEqualTo(SessionStatus.valueOf(expected));
        }
        // Đóng phòng đã đóng thì không được lưu điểm lần nữa.
        if (from == SessionStatus.CLOSED) verifyNoInteractions(fixture.liveArena);
    }

    @ParameterizedTest
    @CsvSource({"WAITING, true", "ACTIVE, true", "PAUSED, true", "CLOSED, false"})
    void studentJoin(SessionStatus status, boolean allowed) {
        SoloSession session = fixture.session(status);

        if (allowed) {
            fixture.join("Bé An");
            assertThat(session.getParticipants()).hasSize(1);
        } else {
            assertThatThrownBy(() -> fixture.join("Bé An")).isInstanceOf(ApiException.class)
                    .extracting("errorCode").isEqualTo(ErrorCode.CONFLICT);
            assertThat(session.getParticipants()).isEmpty();
        }
    }
}
