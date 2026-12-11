-- UC-01 (FR-01, FLD-48): lưu thời điểm giáo viên xác nhận đồng ý chính sách bảo vệ dữ liệu cá nhân khi đăng ký.
-- Để nullable cho các tài khoản đã tồn tại (kể cả tài khoản quản trị viên tạo sẵn); tài khoản tự đăng ký mới luôn ghi nhận thời điểm đồng ý.
alter table teachers
    add column if not exists policy_accepted_at timestamp(6);
