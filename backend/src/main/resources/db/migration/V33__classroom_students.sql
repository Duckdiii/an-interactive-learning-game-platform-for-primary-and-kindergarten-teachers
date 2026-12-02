-- Danh sách học sinh của lớp (tên gọi ở lớp, không họ tên đầy đủ) để nối kết quả giữa các buổi chơi.
CREATE TABLE classroom_students (
    id VARCHAR(255) PRIMARY KEY,
    classroom_id VARCHAR(255) NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    display_name VARCHAR(30) NOT NULL,
    sort_order INTEGER NOT NULL
);

CREATE INDEX ix_classroom_students_classroom ON classroom_students (classroom_id, sort_order);

-- Xóa học sinh khỏi lớp thì kết quả đã chơi vẫn giữ, chỉ không còn gắn với học sinh đó.
ALTER TABLE participants
    ADD COLUMN classroom_student_id VARCHAR(255) REFERENCES classroom_students(id) ON DELETE SET NULL;

CREATE INDEX ix_participants_classroom_student ON participants (classroom_student_id);

-- Mỗi học sinh chỉ vào một lần trong một phiên; chặn cả khi hai em bấm cùng lúc.
CREATE UNIQUE INDEX uq_participants_session_student
    ON participants (game_session_id, classroom_student_id)
    WHERE classroom_student_id IS NOT NULL;
