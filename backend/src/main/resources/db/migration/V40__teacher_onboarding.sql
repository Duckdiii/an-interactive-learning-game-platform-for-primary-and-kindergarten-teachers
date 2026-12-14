CREATE TABLE teacher_onboarding (
    teacher_id VARCHAR(255) PRIMARY KEY REFERENCES teachers(id) ON DELETE CASCADE,
    step VARCHAR(8) NOT NULL CHECK (step IN ('CREATE', 'PLAY', 'SAVE', 'COMPLETE')),
    game_id VARCHAR(255) REFERENCES games(id) ON DELETE SET NULL,
    show_invitation BOOLEAN NOT NULL DEFAULT FALSE,
    dismissed BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX ix_teacher_onboarding_game ON teacher_onboarding (game_id) WHERE game_id IS NOT NULL;

ALTER TABLE teacher_onboarding ENABLE ROW LEVEL SECURITY;
