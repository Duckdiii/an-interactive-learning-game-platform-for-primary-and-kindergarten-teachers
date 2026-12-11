update participants
set student_nickname = null,
    classroom_student_id = null
where game_session_id in (
    select id from game_sessions where status = 'CLOSED'
)
  and (student_nickname is not null or classroom_student_id is not null);

alter table session_participant_scores
    alter column participant_name drop not null;

update session_participant_scores
set participant_name = null
where participant_name is not null;
