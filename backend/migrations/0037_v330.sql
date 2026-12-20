-- v3.3.0

-- A voucher for an owl may bring a chick instead of an adult owl (SPEC 13, 9.9).
ALTER TABLE vouchers ADD COLUMN chick INTEGER NOT NULL DEFAULT 0;
