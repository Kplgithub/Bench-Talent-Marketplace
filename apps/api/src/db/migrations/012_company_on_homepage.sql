-- Admin picks which companies appear in the homepage logo strip (at most 16).
ALTER TABLE companies ADD COLUMN on_homepage boolean NOT NULL DEFAULT false;
