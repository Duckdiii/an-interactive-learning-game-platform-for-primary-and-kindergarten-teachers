package com.aigameplatform.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "teacher_onboarding")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TeacherOnboarding {

    public enum Step { CREATE, PLAY, SAVE, COMPLETE }

    @Id
    @Column(name = "teacher_id")
    private String teacherId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 8)
    private Step step = Step.CREATE;

    @Column(name = "game_id")
    private String gameId;

    @Column(name = "show_invitation", nullable = false)
    private boolean showInvitation;

    @Column(nullable = false)
    private boolean dismissed;

    public TeacherOnboarding(String teacherId, boolean showInvitation) {
        this.teacherId = teacherId;
        this.showInvitation = showInvitation;
    }

    public void start() {
        showInvitation = false;
        dismissed = false;
    }

    public void defer() {
        if (step != Step.COMPLETE) {
            showInvitation = false;
            dismissed = true;
        }
    }

    public void restart() {
        if (step == Step.COMPLETE) {
            resetGame();
            start();
        }
    }

    public void resetGame() {
        step = Step.CREATE;
        gameId = null;
    }

    public void created(String gameId) {
        this.gameId = gameId;
        step = Step.PLAY;
    }

    public void played(String gameId) {
        if (step == Step.PLAY && gameId.equals(this.gameId)) {
            step = Step.SAVE;
        }
    }

    public void saved(String gameId) {
        if (step == Step.SAVE && gameId.equals(this.gameId)) {
            step = Step.COMPLETE;
            dismissed = false;
        }
    }
}
