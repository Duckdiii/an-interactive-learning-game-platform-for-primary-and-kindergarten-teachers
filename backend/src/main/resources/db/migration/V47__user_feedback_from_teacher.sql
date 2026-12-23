-- Người gửi tự đánh dấu mình là giáo viên; góp ý cũ để FALSE.
ALTER TABLE user_feedback ADD COLUMN from_teacher BOOLEAN NOT NULL DEFAULT FALSE;
