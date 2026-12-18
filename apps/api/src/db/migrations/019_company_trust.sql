-- Company trust: GST and CIN numbers sent with the verification document, and the date an admin verified the company.
-- The numbers are seen only by the company and the admin; the public page shows which ones were checked.
ALTER TABLE companies
  ADD COLUMN gst_number text,
  ADD COLUMN cin_number text,
  ADD COLUMN verified_at timestamptz;
UPDATE companies SET verified_at = COALESCE(approved_at, created_at) WHERE verified AND verified_at IS NULL;
