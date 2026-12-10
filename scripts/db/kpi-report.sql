-- Tính KPI-01..04 (SRS Bảng 1.1). Chạy trong Supabase SQL Editor.
-- Chỉ tính được game sinh từ khi có bảng kpi_events. Muốn bỏ tài khoản của nhóm phát triển thì thêm điều kiện vào "ev", ví dụ:
--   where teacher_id not in (select id from teachers where email in ('...'))
with ev as (
    select * from kpi_events
),
gen as (
    select * from ev where type = 'GENERATE' and success
),
published as (
    select g.game_id from gen g where exists (select 1 from ev p where p.type = 'PUBLISH' and p.game_id = g.game_id)
),
-- Bấm tạo lại mà bị lỗi vẫn tính là một lượt (KPI.md: đếm số lượt nhấn nút).
redone as (
    select game_id from ev where type in ('REGENERATE_GAME', 'REGENERATE_QUESTION')
),
-- KPI-03 chỉ tính game chưa nhờ AI sửa lại: sau khi AI sửa, lần lưu không phân biệt được trường nào do giáo viên gõ.
hand_edited as (
    select g.game_id, g.field_count
    from published pu
    join gen g on g.game_id = pu.game_id
    join games on games.id = g.game_id
    where not exists (select 1 from ev a where a.game_id = g.game_id and a.success
                      and a.type in ('REGENERATE_GAME', 'REGENERATE_QUESTION', 'REVISE_GAME'))
),
-- shortcut: thêm/đảo thứ tự câu được đếm theo đường dẫn nên chỉ là xấp xỉ; cần chính xác hơn thì so nội dung theo id câu.
edit_rate as (
    select h.game_id, least(1.0, count(distinct p.path)::numeric / nullif(h.field_count, 0)) as rate
    from hand_edited h
    left join edit_logs e on e.game_id = h.game_id and e.edited_by = 'TEACHER'
    left join lateral jsonb_array_elements_text(e.changed_paths::jsonb) as p(path) on true
    group by h.game_id, h.field_count
)
select 'KPI-01 thời gian sinh game, p95 (giây)' as kpi,
       round((percentile_cont(0.95) within group (order by duration_ms) / 1000)::numeric, 1) as value,
       count(*) as sample_size, '< 60' as target
from gen
union all
select 'KPI-02 dùng được ngay (%)',
       round(100.0 * count(*) filter (where game_id not in (select game_id from redone where game_id is not null))
             / nullif(count(*), 0), 1),
       count(*), '>= 75'
from published
union all
select 'KPI-03 trường phải sửa tay (%)', round(100 * avg(rate), 1), count(*), '<= 25'
from edit_rate
union all
select 'KPI-04 tạo lại cả game (%)',
       round(100.0 * (select count(*) from ev r where r.type = 'REGENERATE_GAME' and r.game_id in (select game_id from gen))
             / nullif(count(*), 0), 1),
       count(*), '<= 10'
from gen
order by 1;
