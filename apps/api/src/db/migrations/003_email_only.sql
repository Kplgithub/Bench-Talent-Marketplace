-- Everything runs on official email now: phone numbers and notice periods are no longer collected.
ALTER TABLE users DROP COLUMN IF EXISTS phone;
ALTER TABLE companies DROP COLUMN IF EXISTS phone;
ALTER TABLE developers DROP COLUMN IF EXISTS mobile;
ALTER TABLE developers DROP COLUMN IF EXISTS notice_days;
