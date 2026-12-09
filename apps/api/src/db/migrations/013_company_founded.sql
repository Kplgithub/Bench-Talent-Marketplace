-- Year the company was founded (incorporated). Shown on the company page instead of the date it joined the platform.
ALTER TABLE companies ADD COLUMN founded_year integer CHECK (founded_year BETWEEN 1900 AND 2100);
