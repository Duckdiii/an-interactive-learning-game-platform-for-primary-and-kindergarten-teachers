ALTER TABLE teachers
    ADD COLUMN gender VARCHAR(20),
    ADD CONSTRAINT teachers_gender_check
        CHECK (gender IN ('MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY'));
