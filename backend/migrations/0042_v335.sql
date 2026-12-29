-- v3.3.5

-- Quantum-safe letter keys (SPEC 5.12): the public X-Wing key of an account, signed with its
-- Ed25519 identity key. An account without a row has not opened the app since then. The secret part
-- is derived in the browser and never stored here.
CREATE TABLE kem_keys (
  user_id    TEXT    PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  alg        INTEGER NOT NULL CHECK (alg = 2),
  public_key BLOB    NOT NULL CHECK (length(public_key) = 1216),
  signature  BLOB    NOT NULL CHECK (length(signature) = 64)
) STRICT;

-- Owl bazaar (SPEC 9.13): "any chick" is a wish of its own, without a species or a sex. The rule
-- of the table changes, so the table is built anew with all offers.
CREATE TABLE bazaar_offers_new (
  id           TEXT    PRIMARY KEY,
  user_id      TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  owl_id       TEXT    NOT NULL REFERENCES owls (id) ON DELETE CASCADE,
  want_species TEXT,
  want_sex     TEXT    CHECK (want_sex IN ('f', 'm')),
  want_age     TEXT    CHECK (want_age IN ('adult', 'chick')),
  created_at   INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL,
  CHECK (want_species IS NOT NULL OR want_sex IS NOT NULL OR want_age IS 'chick'),
  CHECK (expires_at > created_at)
) STRICT;
INSERT INTO bazaar_offers_new (id, user_id, owl_id, want_species, want_sex, want_age, created_at, expires_at)
SELECT id, user_id, owl_id, want_species, want_sex, want_age, created_at, expires_at FROM bazaar_offers;
DROP TABLE bazaar_offers;
ALTER TABLE bazaar_offers_new RENAME TO bazaar_offers;
CREATE INDEX bazaar_offers_user ON bazaar_offers (user_id);
CREATE UNIQUE INDEX bazaar_offers_owl ON bazaar_offers (owl_id);

-- The admin panel and the bots control centre are a process of their own now: their passwords,
-- sessions and second factors live in its database, which took them over before this migration
-- ran (cli panel-migrate, SPEC 16.3). Nothing of it stays here.
DROP TABLE admin;
DROP TABLE admin_sessions;
DROP TABLE bots_admin;
DROP TABLE bots_admin_sessions;
DELETE FROM two_factor WHERE subject IN ('admin', 'bots');
DELETE FROM settings WHERE key IN ('auto_update', 'osv_check');

-- What the panel process asks the process of the app to do (wake the queue, live hints, pushes).
-- The app takes a row and deletes it.
CREATE TABLE panel_signals (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  body TEXT    NOT NULL
) STRICT;
