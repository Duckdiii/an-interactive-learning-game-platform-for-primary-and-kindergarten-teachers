package com.aigameplatform.backend.service.play;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.entity.enums.SessionStatus;
import com.aigameplatform.backend.entity.session.Participant;
import com.aigameplatform.backend.entity.session.SoloSession;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import java.util.Optional;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

/** Giá trị biên khi vào phòng, xem mục 2 của docs/testing/test-design-vao-phong-cham-diem.md. */
class JoinBoundaryTest {

    private final SessionServiceFixture fixture = new SessionServiceFixture();

    @ParameterizedTest
    @ValueSource(ints = {1, 20})
    void nicknameAtTheLimitsIsAccepted(int length) {
        fixture.session(SessionStatus.WAITING);

        assertThat(fixture.join(" " + "a".repeat(length) + " ")).hasSize(length);
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"   ", "abcdefghijklmnopqrstu"})
    void nicknameOutsideTheLimitsIsRejected(String nickname) {
        fixture.session(SessionStatus.WAITING);

        assertThatThrownBy(() -> fixture.join(nickname)).isInstanceOf(ApiException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"12345", "1234567", "12a456", " 123456"})
    void pinThatIsNotSixDigitsNeverReachesTheDatabase(String pin) {
        assertThatThrownBy(() -> fixture.service.getSessionByCode(pin, null)).isInstanceOf(ApiException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        verifyNoInteractions(fixture.sessions);
    }

    @ParameterizedTest
    @ValueSource(strings = {"000000", "999999"})
    void sixDigitPinIsLookedUp(String pin) {
        SoloSession session = fixture.session(SessionStatus.WAITING);
        session.getGame().setTitle("Toán");
        when(fixture.sessions.findByAccessCode(pin)).thenReturn(Optional.of(session));

        assertThat(fixture.service.getSessionByCode(pin, null).sessionId()).isEqualTo("s1");
    }

    @ParameterizedTest(name = "tối đa {0}, đang có {1} -> vào được: {2}")
    @CsvSource({"2, 1, true", "2, 2, false", "0, 5, true"})
    void roomCapacity(int max, int present, boolean allowed) {
        SoloSession session = fixture.session(SessionStatus.WAITING);
        session.setMaxParticipants(max);
        for (int i = 0; i < present; i++) {
            Participant participant = new Participant();
            participant.setStudentNickname("bạn " + i);
            session.getParticipants().add(participant);
        }

        if (allowed) {
            fixture.join("Bé mới");
            assertThat(session.getParticipants()).hasSize(present + 1);
        } else {
            assertThatThrownBy(() -> fixture.join("Bé mới")).isInstanceOf(ApiException.class)
                    .extracting("errorCode").isEqualTo(ErrorCode.FORBIDDEN);
        }
    }
}
