package com.aigameplatform.backend.service.profile;

import com.aigameplatform.backend.dto.profile.OnboardingState;
import com.aigameplatform.backend.dto.profile.OnboardingUpdate;
import com.aigameplatform.backend.entity.TeacherOnboarding;
import com.aigameplatform.backend.entity.TeacherOnboarding.Step;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.repository.GameRepository;
import com.aigameplatform.backend.repository.TeacherOnboardingRepository;
import com.aigameplatform.backend.repository.TeacherRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class TeacherOnboardingService {

    private final TeacherOnboardingRepository onboarding;
    private final TeacherRepository teachers;
    private final GameRepository games;

    public void offerOnRegistration(String teacherId) {
        onboarding.save(new TeacherOnboarding(teacherId, true));
    }

    @Transactional(readOnly = true)
    public OnboardingState get(String teacherId) {
        TeacherOnboarding progress = onboarding.findById(teacherId)
                .orElseGet(() -> new TeacherOnboarding(teacherId, false));
        return isGameMissing(progress)
                ? new OnboardingState(Step.CREATE, null, progress.isShowInvitation(), progress.isDismissed())
                : stateOf(progress);
    }

    @Transactional
    public OnboardingState update(String teacherId, OnboardingUpdate request) {
        // Khóa dòng giáo viên để tuần tự hóa cả lượt đầu khi chưa có dòng tiến độ.
        teachers.findProfileForUpdate(teacherId)
                .orElseThrow(() -> new ApiException(ErrorCode.UNAUTHORIZED, "Tài khoản không còn khả dụng"));
        TeacherOnboarding progress = onboarding.findById(teacherId)
                .orElseGet(() -> new TeacherOnboarding(teacherId, false));
        if (isGameMissing(progress)) {
            progress.resetGame();
        }

        switch (request.action()) {
            case START -> progress.start();
            case DEFER -> progress.defer();
            case RESTART -> progress.restart();
            case CREATED -> recordCreated(progress, requireGameId(request));
            case PLAYED -> progress.played(requireGameId(request));
            case SAVED -> progress.saved(requireGameId(request));
        }
        return stateOf(onboarding.save(progress));
    }

    private void recordCreated(TeacherOnboarding progress, String gameId) {
        if (progress.getStep() != Step.CREATE || progress.isDismissed() || progress.isShowInvitation()) {
            return;
        }
        games.findByIdAndAuthor_IdForUpdate(gameId, progress.getTeacherId())
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy trò chơi"));
        progress.created(gameId);
    }

    private boolean isGameMissing(TeacherOnboarding progress) {
        return (progress.getStep() == Step.PLAY || progress.getStep() == Step.SAVE)
                && progress.getGameId() == null;
    }

    private static String requireGameId(OnboardingUpdate request) {
        if (request.gameId() == null || request.gameId().isBlank()) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Cần mã trò chơi để cập nhật hướng dẫn");
        }
        return request.gameId();
    }

    private static OnboardingState stateOf(TeacherOnboarding progress) {
        return new OnboardingState(progress.getStep(), progress.getGameId(),
                progress.isShowInvitation(), progress.isDismissed());
    }
}
