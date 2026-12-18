CREATE TABLE user_feedback (
    id UUID PRIMARY KEY,
    teacher_id VARCHAR(255) NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    request_id UUID NOT NULL,
    category VARCHAR(16) NOT NULL CHECK (category IN ('BUG', 'SUGGESTION', 'GENERAL')),
    message VARCHAR(2000) NOT NULL CHECK (length(btrim(message)) > 0),
    rating INTEGER CHECK (rating BETWEEN 1 AND 5),
    status VARCHAR(16) NOT NULL CHECK (status IN ('NEW', 'IN_REVIEW', 'RESOLVED')),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_user_feedback_teacher_request UNIQUE (teacher_id, request_id)
);

CREATE INDEX ix_user_feedback_teacher_created ON user_feedback (teacher_id, created_at);
CREATE INDEX ix_user_feedback_created ON user_feedback (created_at DESC, id DESC);

ALTER TABLE user_feedback ENABLE ROW LEVEL SECURITY;
