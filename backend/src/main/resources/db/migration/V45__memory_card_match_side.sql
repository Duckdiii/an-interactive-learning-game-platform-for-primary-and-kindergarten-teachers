-- Mặt thứ hai (tùy chọn) của cặp thẻ lật; để trống thì hai thẻ của cặp giống nhau như trước.
alter table memory_card_pairs
    add column match_text varchar(255),
    add column match_visual_prompt varchar(255),
    add column match_image_url varchar(2048);
