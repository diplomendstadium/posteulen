-- v1.5.1: mealworms in the pouch, hiding paid feeding and the planned delivery (SPEC 8.4, 8.10,
-- 9.1.6, 10.8, 13).

-- Mealworms for chicks in the pouch (from bots and vouchers), like owl biscuits and treats.
ALTER TABLE users ADD COLUMN bag_mealworms INTEGER NOT NULL DEFAULT 0 CHECK (bag_mealworms >= 0);

-- Settings for letters: hide feeding that would cost gold right now, and the planned delivery
-- (choose when a letter, gold or a gift arrives). Both off by default.
ALTER TABLE users ADD COLUMN hide_paid_care INTEGER NOT NULL DEFAULT 0 CHECK (hide_paid_care IN (0, 1));
ALTER TABLE users ADD COLUMN scheduled_delivery INTEGER NOT NULL DEFAULT 0
  CHECK (scheduled_delivery IN (0, 1));

-- Bots of the control centre can also put mealworms into a letter (1 to 10, SPEC 10.8).
ALTER TABLE central_bot_events ADD COLUMN gift_mealworms INTEGER
  CHECK (gift_mealworms IS NULL OR gift_mealworms BETWEEN 1 AND 10);

-- Vouchers for mealworms (1 to 50, SPEC 13).
CREATE TABLE vouchers_new (
  id          TEXT    PRIMARY KEY,
  hmac        BLOB    NOT NULL UNIQUE,
  hint        TEXT    NOT NULL,
  kind        TEXT    NOT NULL CHECK (kind IN ('gold', 'owl', 'biscuits', 'treats', 'mealworms')),
  gold        INTEGER CHECK (gold IS NULL OR gold BETWEEN 1 AND 1000),
  species     TEXT,
  count       INTEGER CHECK (count IS NULL OR count BETWEEN 1 AND 50),
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  redeemed    INTEGER NOT NULL DEFAULT 0 CHECK (redeemed IN (0, 1)),
  CHECK ((kind = 'gold') = (gold IS NOT NULL)),
  CHECK ((kind = 'owl') = (species IS NOT NULL)),
  CHECK ((kind IN ('biscuits', 'treats', 'mealworms')) = (count IS NOT NULL))
) STRICT;
INSERT INTO vouchers_new (id, hmac, hint, kind, gold, species, count, created_at, expires_at, redeemed)
SELECT id, hmac, hint, kind, gold, species, count, created_at, expires_at, redeemed FROM vouchers;
DROP TABLE vouchers;
ALTER TABLE vouchers_new RENAME TO vouchers;
CREATE INDEX vouchers_expires ON vouchers (expires_at);
