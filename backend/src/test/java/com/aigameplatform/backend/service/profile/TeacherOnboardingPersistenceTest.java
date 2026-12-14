package com.aigameplatform.backend.service.profile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.aigameplatform.backend.db.AbstractPostgresTest;
import com.aigameplatform.backend.dto.profile.OnboardingState;
import com.aigameplatform.backend.dto.profile.OnboardingUpdate;
import com.aigameplatform.backend.dto.profile.OnboardingUpdate.Action;
import com.aigameplatform.backend.dto.request.RegisterRequest;
import com.aigameplatform.backend.entity.Game;
import com.aigameplatform.backend.entity.Teacher;
import com.aigameplatform.backend.entity.TeacherOnboarding.Step;
import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.repository.GameRepository;
import com.aigameplatform.backend.repository.TeacherRepository;
import com.aigameplatform.backend.service.AuthService;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class TeacherOnboardingPersistenceTest extends AbstractPostgresTest {

    @Autowired TeacherRepository teachers;
    @Autowired GameRepository games;
    @Autowired TeacherOnboardingService onboarding;
    @Autowired AuthService auth;

    @Test
    void onlyPublicRegistrationInvitesAndProgressSurvivesSeparateRequests() {
        String owner = auth.register(new RegisterRequest(
                "Giáo viên mới", UUID.randomUUID() + "@gmail.com", "Example1!", true)).teacherId();
        String existing = existingTeacher().getId();

        assertThat(onboarding.get(owner)).isEqualTo(new OnboardingState(Step.CREATE, null, true, false));
        assertThat(onboarding.get(existing)).isEqualTo(new OnboardingState(Step.CREATE, null, false, false));
        assertThat(update(owner, Action.START, null)).isEqualTo(new OnboardingState(Step.CREATE, null, false, false));

        String game = game(teachers.findById(owner).orElseThrow());
        assertThat(update(owner, Action.CREATED, game).step()).isEqualTo(Step.PLAY);
        assertThat(update(owner, Action.SAVED, game).step()).isEqualTo(Step.PLAY);
        assertThat(update(owner, Action.DEFER, null).dismissed()).isTrue();
        assertThat(onboarding.get(owner)).isEqualTo(new OnboardingState(Step.PLAY, game, false, true));
        assertThat(update(owner, Action.START, null)).isEqualTo(new OnboardingState(Step.PLAY, game, false, false));
        assertThat(update(owner, Action.PLAYED, game).step()).isEqualTo(Step.SAVE);
        assertThat(update(owner, Action.CREATED, game).step()).isEqualTo(Step.SAVE);
        assertThat(update(owner, Action.SAVED, game).step()).isEqualTo(Step.COMPLETE);
        assertThat(update(owner, Action.DEFER, null).dismissed()).isFalse();
        assertThat(update(owner, Action.START, null).step()).isEqualTo(Step.COMPLETE);
        assertThat(update(owner, Action.RESTART, null)).isEqualTo(new OnboardingState(Step.CREATE, null, false, false));
        assertThat(onboarding.get(existing).step()).isEqualTo(Step.CREATE);
    }

    @Test
    void onlyOwnerCanAttachGameAndDeletingItAllowsStartingOver() {
        Teacher owner = existingTeacher();
        String teacherId = owner.getId();
        String otherGame = game(existingTeacher());
        update(teacherId, Action.START, null);
        assertThatThrownBy(() -> update(teacherId, Action.CREATED, otherGame))
                .isInstanceOfSatisfying(ApiException.class, error ->
                        assertThat(error.getErrorCode()).isEqualTo(ErrorCode.NOT_FOUND));

        String game = game(owner);
        update(teacherId, Action.CREATED, game);
        assertThat(update(teacherId, Action.PLAYED, otherGame).step()).isEqualTo(Step.PLAY);
        update(teacherId, Action.DEFER, null);
        games.deleteById(game);

        assertThat(onboarding.get(teacherId)).isEqualTo(new OnboardingState(Step.CREATE, null, false, true));
        update(teacherId, Action.START, null);
        String replacement = game(owner);
        assertThat(update(teacherId, Action.CREATED, replacement).gameId()).isEqualTo(replacement);
    }

    private OnboardingState update(String teacherId, Action action, String gameId) {
        return onboarding.update(teacherId, new OnboardingUpdate(action, gameId));
    }

    private Teacher existingTeacher() {
        Teacher teacher = new Teacher();
        teacher.setEmail(UUID.randomUUID() + "@example.test");
        teacher.setFullName("Giáo viên");
        teacher.setPasswordHash("unused");
        return teachers.saveAndFlush(teacher);
    }

    private String game(Teacher author) {
        Game game = new Game();
        game.setAuthor(author);
        game.setTitle("Trò chơi hướng dẫn");
        game.setGameType(GameType.QUIZ);
        return games.saveAndFlush(game).getId();
    }
}
