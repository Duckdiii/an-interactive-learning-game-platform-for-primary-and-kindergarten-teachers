-- Sự kiện đo KPI-01..04 (SRS Bảng 1.1). Không có khóa ngoại: xóa game không làm mất số liệu đã đo.
create table kpi_events (
    id varchar(255) not null,
    type varchar(32) not null check (type in ('GENERATE','REGENERATE_GAME','REGENERATE_QUESTION','REVISE_GAME','PUBLISH')),
    teacher_id varchar(255),
    game_id varchar(255),
    success boolean not null,
    duration_ms bigint,
    field_count integer,
    created_at timestamp(6) with time zone not null,
    primary key (id)
);

create index ix_kpi_events_game_id on kpi_events (game_id);

-- Chặn Data API của Supabase; backend nối bằng tài khoản chủ bảng nên không bị ảnh hưởng.
alter table kpi_events enable row level security;
