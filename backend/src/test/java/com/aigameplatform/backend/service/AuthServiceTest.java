package com.aigameplatform.backend.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.dto.request.LoginRequest;
import com.aigameplatform.backend.dto.request.RegisterRequest;
import com.aigameplatform.backend.dto.response.RegisterResponse;
import com.aigameplatform.backend.entity.RefreshToken;
import com.aigameplatform.backend.entity.Teacher;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.entity.enums.TeacherStatus;
import com.aigameplatform.backend.entity.enums.UserRole;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.exception.LoginTemporarilyLockedException;
import com.aigameplatform.backend.repository.RefreshTokenRepository;
import com.aigameplatform.backend.repository.TeacherRepository;
import com.aigameplatform.backend.security.AuthenticatedTeacher;
import com.aigameplatform.backend.security.JwtService;
import com.aigameplatform.backend.security.RefreshTokenCodec;
import com.aigameplatform.backend.service.profile.TeacherOnboardingService;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    private static final Instant NOW = Instant.parse("2026-09-26T10:00:00Z");
    private static final String SECRET = "0123456789abcdef0123456789abcdef-test-secret";

    @Mock
    private TeacherRepository teacherRepository;

    @Mock
    private TeacherOnboardingService onboarding;

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder(4);
    private final RefreshTokenCodec codec = new RefreshTokenCodec();

    private AuthService service;
    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        service = serviceAt(NOW);
    }

    private AuthService serviceAt(Instant instant) {
        Clock clock = Clock.fixed(instant, ZoneOffset.UTC);
        jwtService = new JwtService(SECRET, 15, clock);
        return new AuthService(teacherRepository, onboarding, refreshTokenRepository, passwordEncoder, jwtService, codec, clock,
                new com.aigameplatform.backend.service.validation.safety.BlockedWordList(java.util.List.of()), 24, 30);
    }

    private Teacher teacherWithPassword(String rawPassword) {
        Teacher teacher = new Teacher();
        teacher.setId("teacher-1");
        teacher.setFullName("Nguyễn Văn A");
        teacher.setEmail("a@school.edu.vn");
        teacher.setPasswordHash(passwordEncoder.encode(rawPassword));
        return teacher;
    }

    private RefreshToken storedToken(String raw, String familyId, LocalDateTime expiresAt, boolean revoked) {
        RefreshToken token = new RefreshToken();
        token.setTeacher(teacherWithPassword("Abcdef1!"));
        token.setTokenHash(codec.hash(raw));
        token.setFamilyId(familyId);
        token.setCreatedAt(LocalDateTime.ofInstant(NOW, ZoneOffset.UTC));
        token.setExpiresAt(expiresAt);
        if (revoked) {
            token.revoke(LocalDateTime.ofInstant(NOW, ZoneOffset.UTC));
        }
        return token;
    }

    private static LocalDateTime nowUtc() {
        return LocalDateTime.ofInstant(NOW, ZoneOffset.UTC);
    }

    // ---- register ----

    @Test
    void registerStoresHashedPasswordAndNormalizedEmail() {
        when(teacherRepository.existsByEmail("a@school.edu.vn")).thenReturn(false);
        when(teacherRepository.saveAndFlush(any(Teacher.class))).thenAnswer(inv -> {
            Teacher t = inv.getArgument(0);
            t.setId("teacher-1");
            return t;
        });

        RegisterResponse response = service.register(
                new RegisterRequest("  Nguyễn Văn A ", "  A@School.edu.VN ", "Abcdef1!", "  Trường Hoa Mai  ", true));

        ArgumentCaptor<Teacher> captor = ArgumentCaptor.forClass(Teacher.class);
        verify(teacherRepository).saveAndFlush(captor.capture());
        Teacher saved = captor.getValue();
        assertThat(saved.getEmail()).isEqualTo("a@school.edu.vn");
        assertThat(saved.getFullName()).isEqualTo("Nguyễn Văn A");
        assertThat(saved.getSchool()).isEqualTo("Trường Hoa Mai");
        assertThat(saved.getPolicyAcceptedAt()).isEqualTo(nowUtc());
        assertThat(saved.getPassword()).isNull();
        assertThat(saved.getPasswordHash()).isNotEqualTo("Abcdef1!");
        assertThat(passwordEncoder.matches("Abcdef1!", saved.getPasswordHash())).isTrue();
        verify(onboarding).offerOnRegistration("teacher-1");
        assertThat(response.teacherId()).isEqualTo("teacher-1");
        assertThat(response.email()).isEqualTo("a@school.edu.vn");
    }

    @Test
    void registerRejectsExistingEmail() {
        when(teacherRepository.existsByEmail(anyString())).thenReturn(true);

        assertThatThrownBy(() -> service.register(new RegisterRequest("A", "a@school.edu.vn", "Abcdef1!", true)))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
        verify(teacherRepository, never()).saveAndFlush(any());
    }

    @Test
    void registerMapsUniqueConstraintRaceToValidationError() {
        when(teacherRepository.existsByEmail(anyString())).thenReturn(false);
        when(teacherRepository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("duplicate"));

        assertThatThrownBy(() -> service.register(new RegisterRequest("A", "a@school.edu.vn", "Abcdef1!", true)))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
    }

    @Test
    void registerRejectsWhenPolicyIsNotAccepted() {
        assertThatThrownBy(() -> service.register(new RegisterRequest("A", "a@school.edu.vn", "Abcdef1!", null, false)))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
        assertThatThrownBy(() -> service.register(new RegisterRequest("A", "a@school.edu.vn", "Abcdef1!", null, null)))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
        verify(teacherRepository, never()).existsByEmail(anyString());
        verify(teacherRepository, never()).saveAndFlush(any());
    }

    // ---- login ----

    @Test
    void loginIssuesAccessTokenAndStoresOnlyTheRefreshTokenHash() {
        when(teacherRepository.findByEmail("a@school.edu.vn")).thenReturn(Optional.of(teacherWithPassword("Abcdef1!")));

        AuthResult result = service.login(new LoginRequest("A@school.edu.vn", "Abcdef1!"));

        ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(captor.capture());
        RefreshToken saved = captor.getValue();
        assertThat(saved.getTokenHash()).isEqualTo(codec.hash(result.refreshToken())).isNotEqualTo(result.refreshToken());
        assertThat(saved.getExpiresAt()).isEqualTo(nowUtc().plusHours(24));

        AuthenticatedTeacher claims = jwtService.parseAccessToken(result.response().accessToken());
        assertThat(claims.teacherId()).isEqualTo("teacher-1");
        assertThat(claims.sessionId()).isEqualTo(saved.getFamilyId());
        assertThat(result.response().expiresIn()).isEqualTo(900);
        assertThat(result.response().teacher().email()).isEqualTo("a@school.edu.vn");
        assertThat(result.response().teacher().role()).isEqualTo(UserRole.ROLE_TEACHER);
    }

    @Test
    void loginReturnsTheRoleStoredOnTheTeacher() {
        Teacher admin = teacherWithPassword("Abcdef1!");
        admin.setRole(UserRole.ROLE_ADMIN);
        when(teacherRepository.findByEmail("a@school.edu.vn")).thenReturn(Optional.of(admin));

        AuthResult result = service.login(new LoginRequest("a@school.edu.vn", "Abcdef1!"));

        assertThat(result.response().teacher().role()).isEqualTo(UserRole.ROLE_ADMIN);
    }

    @Test
    void loginRejectsWrongPassword() {
        when(teacherRepository.findByEmail(anyString())).thenReturn(Optional.of(teacherWithPassword("Abcdef1!")));

        assertThatThrownBy(() -> service.login(new LoginRequest("a@school.edu.vn", "Wrong123!")))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.UNAUTHORIZED));
        verify(refreshTokenRepository, never()).save(any());
    }

    @Test
    void loginRejectsUnknownEmailWithTheSameError() {
        when(teacherRepository.findByEmail(anyString())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.login(new LoginRequest("nobody@school.edu.vn", "Abcdef1!")))
                .isInstanceOfSatisfying(ApiException.class, e -> {
                    assertThat(e.getErrorCode()).isEqualTo(ErrorCode.UNAUTHORIZED);
                    assertThat(e.getMessage()).isEqualTo("Email hoặc mật khẩu không đúng");
                });
    }

    // ---- refresh ----

    @Test
    void refreshRotatesTokenInTheSameFamily() {
        RefreshToken stored = storedToken("old-token", "family-1", nowUtc().plusHours(1), false);
        when(refreshTokenRepository.findFamilyIdByTokenHash(codec.hash("old-token"))).thenReturn(Optional.of("family-1"));
        when(refreshTokenRepository.findByTokenHash(codec.hash("old-token"))).thenReturn(Optional.of(stored));

        AuthResult result = service.refresh("old-token");

        assertThat(stored.isRevoked()).isTrue();
        ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(captor.capture());
        assertThat(captor.getValue().getFamilyId()).isEqualTo("family-1");
        assertThat(result.refreshToken()).isNotEqualTo("old-token");
        assertThat(jwtService.parseAccessToken(result.response().accessToken()).sessionId()).isEqualTo("family-1");
        // Khóa family phải được lấy trước khi đọc lại token (findByTokenHash khóa dòng), để không thể deadlock
        // với logout() (khóa family trước, rồi mới khóa dòng khi chạy revokeFamily).
        InOrder order = inOrder(refreshTokenRepository);
        order.verify(refreshTokenRepository).findFamilyIdByTokenHash(codec.hash("old-token"));
        order.verify(refreshTokenRepository).lockFamily("family-1");
        order.verify(refreshTokenRepository).findByTokenHash(codec.hash("old-token"));
        order.verify(refreshTokenRepository).save(any());
    }

    @Test
    void refreshWithRevokedTokenRevokesTheWholeFamily() {
        RefreshToken stored = storedToken("used-token", "family-1", nowUtc().plusHours(1), true);
        when(refreshTokenRepository.findFamilyIdByTokenHash(codec.hash("used-token"))).thenReturn(Optional.of("family-1"));
        when(refreshTokenRepository.findByTokenHash(codec.hash("used-token"))).thenReturn(Optional.of(stored));

        assertThatThrownBy(() -> service.refresh("used-token"))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.UNAUTHORIZED));

        verify(refreshTokenRepository).revokeFamily("family-1", nowUtc());
        verify(refreshTokenRepository, never()).save(any());
        InOrder order = inOrder(refreshTokenRepository);
        order.verify(refreshTokenRepository).lockFamily("family-1");
        order.verify(refreshTokenRepository).revokeFamily("family-1", nowUtc());
    }

    @Test
    void refreshRejectsAnUnrevokedTokenFromBeforeAnAdminLock() {
        RefreshToken stored = storedToken("old-token", "family-1", nowUtc().plusHours(1), false);
        stored.getTeacher().setSessionVersion(1);
        String tokenHash = codec.hash("old-token");
        when(refreshTokenRepository.findFamilyIdByTokenHash(tokenHash)).thenReturn(Optional.of("family-1"));
        when(refreshTokenRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(stored));

        assertThatThrownBy(() -> service.refresh("old-token"))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.UNAUTHORIZED));
        verify(refreshTokenRepository).revokeFamily("family-1", nowUtc());
        verify(refreshTokenRepository, never()).save(any());
    }

    @Test
    void refreshRejectsExpiredToken() {
        RefreshToken stored = storedToken("old-token", "family-1", nowUtc().minusMinutes(1), false);
        when(refreshTokenRepository.findFamilyIdByTokenHash(codec.hash("old-token"))).thenReturn(Optional.of("family-1"));
        when(refreshTokenRepository.findByTokenHash(codec.hash("old-token"))).thenReturn(Optional.of(stored));

        assertThatThrownBy(() -> service.refresh("old-token")).isInstanceOf(ApiException.class);

        assertThat(stored.isRevoked()).isFalse();
        verify(refreshTokenRepository, never()).save(any());
    }

    @Test
    void refreshRejectsUnknownToken() {
        when(refreshTokenRepository.findFamilyIdByTokenHash(anyString())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.refresh("unknown"))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.UNAUTHORIZED));
        verify(refreshTokenRepository, never()).lockFamily(anyString());
    }

    @Test
    void refreshRejectsMissingToken() {
        assertThatThrownBy(() -> service.refresh(null)).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> service.refresh("  ")).isInstanceOf(ApiException.class);
        verify(refreshTokenRepository, never()).findFamilyIdByTokenHash(anyString());
        verify(refreshTokenRepository, never()).findByTokenHash(anyString());
    }

    // ---- logout ----

    @Test
    void logoutRevokesTheSessionFamily() {
        service.logout("family-1");

        verify(refreshTokenRepository).revokeFamily("family-1", nowUtc());
    }

    @Test
    void logoutLocksTheFamilyBeforeRevokingIt() {
        service.logout("family-1");

        InOrder order = inOrder(refreshTokenRepository);
        order.verify(refreshTokenRepository).lockFamily("family-1");
        order.verify(refreshTokenRepository).revokeFamily("family-1", nowUtc());
    }

    // ---- khóa tạm, khóa tài khoản, ghi nhớ đăng nhập (UC-15 3a, 4b, 4c) ----

    private void failLogin(Teacher teacher) {
        assertThatThrownBy(() -> service.login(new LoginRequest("a@school.edu.vn", "Wrong123!")))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.UNAUTHORIZED));
    }

    @Test
    void wrongPasswordCountsAFailureAtomicallyWithThe5AttemptAnd15MinuteRule() {
        Teacher teacher = teacherWithPassword("Abcdef1!");
        when(teacherRepository.findByEmail(anyString())).thenReturn(Optional.of(teacher));

        failLogin(teacher);

        verify(teacherRepository).registerFailedLogin("teacher-1", 5, nowUtc().plusMinutes(15));
    }

    @Test
    void unknownEmailCountsNothing() {
        when(teacherRepository.findByEmail(anyString())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.login(new LoginRequest("nobody@school.edu.vn", "Wrong123!")))
                .isInstanceOf(ApiException.class);
        verify(teacherRepository, never()).registerFailedLogin(anyString(), org.mockito.ArgumentMatchers.anyInt(), any());
    }

    @Test
    void whileTemporarilyLockedEvenTheCorrectPasswordGets429WithRetryAfter() {
        Teacher teacher = teacherWithPassword("Abcdef1!");
        teacher.setLoginLockedUntil(nowUtc().plusMinutes(15));
        when(teacherRepository.findByEmail(anyString())).thenReturn(Optional.of(teacher));

        assertThatThrownBy(() -> service.login(new LoginRequest("a@school.edu.vn", "Abcdef1!")))
                .isInstanceOfSatisfying(LoginTemporarilyLockedException.class, e -> {
                    assertThat(e.getErrorCode()).isEqualTo(ErrorCode.LOGIN_TEMPORARILY_LOCKED);
                    assertThat(e.getRetryAfterSeconds()).isEqualTo(15 * 60);
                    assertThat(e.getMessage()).isEqualTo(AuthService.LOGIN_TEMPORARILY_LOCKED);
                });
        verify(refreshTokenRepository, never()).save(any());
    }

    @Test
    void loginWorksAgainOnceTheTemporaryLockExpiresAndClearsIt() {
        Teacher teacher = teacherWithPassword("Abcdef1!");
        teacher.setLoginLockedUntil(nowUtc());
        teacher.setFailedLoginAttempts(2);
        when(teacherRepository.findByEmail(anyString())).thenReturn(Optional.of(teacher));

        service.login(new LoginRequest("a@school.edu.vn", "Abcdef1!"));

        assertThat(teacher.getLoginLockedUntil()).isNull();
        assertThat(teacher.getFailedLoginAttempts()).isZero();
    }

    @Test
    void aSuccessfulLoginResetsTheConsecutiveFailureCount() {
        Teacher teacher = teacherWithPassword("Abcdef1!");
        teacher.setFailedLoginAttempts(4);
        when(teacherRepository.findByEmail(anyString())).thenReturn(Optional.of(teacher));

        service.login(new LoginRequest("a@school.edu.vn", "Abcdef1!"));

        assertThat(teacher.getFailedLoginAttempts()).isZero();
        verify(teacherRepository, never()).registerFailedLogin(anyString(), org.mockito.ArgumentMatchers.anyInt(), any());
    }

    @Test
    void loginKeepsTheFailureCountWhenItThrows401() throws Exception {
        // Bộ đếm sai chỉ có tác dụng nếu giao dịch không rollback khi login ném lỗi 401.
        Transactional tx = AuthService.class.getMethod("login", LoginRequest.class).getAnnotation(Transactional.class);
        assertThat(tx.noRollbackFor()).contains(ApiException.class);
    }

    @Test
    void rememberMeRotationKeepsTheAbsolute30DayExpiryInsteadOfExtendingIt() {
        RefreshToken stored = storedToken("old-token", "family-1", nowUtc().plusDays(3), false);
        stored.setRememberMe(true);
        when(refreshTokenRepository.findFamilyIdByTokenHash(codec.hash("old-token"))).thenReturn(Optional.of("family-1"));
        when(refreshTokenRepository.findByTokenHash(codec.hash("old-token"))).thenReturn(Optional.of(stored));

        service.refresh("old-token");

        ArgumentCaptor<RefreshToken> saved = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(saved.capture());
        assertThat(saved.getValue().getExpiresAt()).isEqualTo(nowUtc().plusDays(3));
        assertThat(saved.getValue().isRememberMe()).isTrue();
    }

    @Test
    void lockedAccountWithCorrectPasswordGets403AndNoSession() {
        Teacher teacher = teacherWithPassword("Abcdef1!");
        teacher.setStatus(TeacherStatus.LOCKED);
        when(teacherRepository.findByEmail(anyString())).thenReturn(Optional.of(teacher));

        assertThatThrownBy(() -> service.login(new LoginRequest("a@school.edu.vn", "Abcdef1!")))
                .isInstanceOfSatisfying(ApiException.class, e -> {
                    assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ACCOUNT_LOCKED);
                    assertThat(e.getMessage()).isEqualTo(AuthService.ACCOUNT_LOCKED);
                });
        verify(refreshTokenRepository, never()).save(any());
    }

    @Test
    void lockedAccountWithWrongPasswordGetsThePlain401SoLockStatusIsNotRevealed() {
        Teacher teacher = teacherWithPassword("Abcdef1!");
        teacher.setStatus(TeacherStatus.LOCKED);
        when(teacherRepository.findByEmail(anyString())).thenReturn(Optional.of(teacher));

        failLogin(teacher);
    }

    @Test
    void rememberMeIssuesA30DayRefreshTokenAndRotationKeepsIt() {
        when(teacherRepository.findByEmail(anyString())).thenReturn(Optional.of(teacherWithPassword("Abcdef1!")));

        AuthResult result = service.login(new LoginRequest("a@school.edu.vn", "Abcdef1!", true));

        ArgumentCaptor<RefreshToken> saved = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(saved.capture());
        assertThat(result.rememberMe()).isTrue();
        assertThat(saved.getValue().isRememberMe()).isTrue();
        assertThat(saved.getValue().getExpiresAt()).isEqualTo(nowUtc().plusDays(30));

        RefreshToken stored = saved.getValue();
        when(refreshTokenRepository.findFamilyIdByTokenHash(stored.getTokenHash())).thenReturn(Optional.of(stored.getFamilyId()));
        when(refreshTokenRepository.findByTokenHash(stored.getTokenHash())).thenReturn(Optional.of(stored));

        AuthResult rotated = service.refresh(result.refreshToken());

        assertThat(rotated.rememberMe()).isTrue();
        verify(refreshTokenRepository, org.mockito.Mockito.times(2)).save(saved.capture());
        assertThat(saved.getValue().getExpiresAt()).isEqualTo(nowUtc().plusDays(30));
    }

    @Test
    void rotatedRememberMeTokenReportsOnlyTheTimeItHasLeft() {
        when(teacherRepository.findByEmail(anyString())).thenReturn(Optional.of(teacherWithPassword("Abcdef1!")));
        AuthResult result = service.login(new LoginRequest("a@school.edu.vn", "Abcdef1!", true));
        assertThat(result.refreshTtl()).isEqualTo(java.time.Duration.ofDays(30));

        ArgumentCaptor<RefreshToken> saved = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(saved.capture());
        RefreshToken stored = saved.getValue();
        stored.setExpiresAt(nowUtc().plusDays(10));
        when(refreshTokenRepository.findFamilyIdByTokenHash(stored.getTokenHash())).thenReturn(Optional.of(stored.getFamilyId()));
        when(refreshTokenRepository.findByTokenHash(stored.getTokenHash())).thenReturn(Optional.of(stored));

        AuthResult rotated = service.refresh(result.refreshToken());

        assertThat(rotated.refreshTtl()).isEqualTo(java.time.Duration.ofDays(10));
    }

    @Test
    void withoutRememberMeTheRefreshTokenLasts24Hours() {
        when(teacherRepository.findByEmail(anyString())).thenReturn(Optional.of(teacherWithPassword("Abcdef1!")));

        AuthResult result = service.login(new LoginRequest("a@school.edu.vn", "Abcdef1!"));

        ArgumentCaptor<RefreshToken> saved = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(saved.capture());
        assertThat(result.rememberMe()).isFalse();
        assertThat(saved.getValue().getExpiresAt()).isEqualTo(nowUtc().plusHours(24));
    }

    @Test
    void refreshForAnAccountLockedMeanwhileGets403AndEndsTheSession() {
        RefreshToken stored = storedToken("old-token", "family-1", nowUtc().plusHours(1), false);
        stored.getTeacher().setStatus(TeacherStatus.LOCKED);
        when(refreshTokenRepository.findFamilyIdByTokenHash(codec.hash("old-token"))).thenReturn(Optional.of("family-1"));
        when(refreshTokenRepository.findByTokenHash(codec.hash("old-token"))).thenReturn(Optional.of(stored));

        assertThatThrownBy(() -> service.refresh("old-token"))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.ACCOUNT_LOCKED));
        verify(refreshTokenRepository).revokeFamily("family-1", nowUtc());
        verify(refreshTokenRepository, never()).save(any());
    }
}
