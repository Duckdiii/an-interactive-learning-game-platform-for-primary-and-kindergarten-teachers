ALTER TABLE teachers
    ADD COLUMN profile_avatar TEXT,
    ADD CONSTRAINT teachers_profile_avatar_length_check CHECK (char_length(profile_avatar) <= 65536);
