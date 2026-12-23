-- Công tắc đếm ngược của cả game: false = không đếm ngược, không tính hết giờ, không trừ điểm theo tốc độ.
-- Game có sẵn giữ hành vi cũ (bật).
ALTER TABLE games ADD COLUMN timer_enabled boolean NOT NULL DEFAULT true;
