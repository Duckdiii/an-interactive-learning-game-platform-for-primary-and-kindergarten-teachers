-- Ảnh bằng chứng của góp ý (tối đa 3); chỉ backend đọc ghi.
CREATE TABLE user_feedback_images (
    feedback_id UUID NOT NULL REFERENCES user_feedback(id) ON DELETE CASCADE,
    position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 2),
    image_url VARCHAR(2048) NOT NULL,
    PRIMARY KEY (feedback_id, position)
);

ALTER TABLE user_feedback_images ENABLE ROW LEVEL SECURITY;
