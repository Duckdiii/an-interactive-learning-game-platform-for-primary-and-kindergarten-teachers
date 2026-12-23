-- metadata.presentation.music: nhạc nền giáo viên chọn. Cột cho phép null; game cũ để trống thì nhạc theo nền.
alter table games add column presentation_music varchar(20);
