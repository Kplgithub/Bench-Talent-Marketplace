-- Per-developer featured listing and paid company verification.
ALTER TABLE developers ADD COLUMN featured_until timestamptz;
ALTER TABLE companies ADD COLUMN verification_paid_at timestamptz;
ALTER TABLE orders DROP CONSTRAINT orders_purpose_check;
ALTER TABLE orders ADD CONSTRAINT orders_purpose_check CHECK (purpose IN ('slots','client_hire','featured','screening','dev_featured','verification'));
