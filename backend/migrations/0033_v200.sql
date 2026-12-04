-- v2.0.0: the owl bazaar (SPEC 9.13). Players swap owls one for one, anonymously.

-- Offers: one own owl against a wish (species, sex or both). At most three per player, valid
-- for two weeks. They go with the owl and with the account.
CREATE TABLE bazaar_offers (
  id           TEXT    PRIMARY KEY,
  user_id      TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  owl_id       TEXT    NOT NULL REFERENCES owls (id) ON DELETE CASCADE,
  want_species TEXT,
  want_sex     TEXT    CHECK (want_sex IN ('f', 'm')),
  created_at   INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL,
  CHECK (want_species IS NOT NULL OR want_sex IS NOT NULL),
  CHECK (expires_at > created_at)
) STRICT;
CREATE INDEX bazaar_offers_user ON bazaar_offers (user_id);
CREATE INDEX bazaar_offers_owl ON bazaar_offers (owl_id);

-- The flight of a swapped owl to its new holder: from this moment on the new holder sees it on
-- the map (5 to 25 per cent of the way, at random). NULL for every other flight.
ALTER TABLE flights ADD COLUMN reveal_at INTEGER;

-- The landing of a swapped owl is shown like a homecoming, with its arrival picture ('trade').
CREATE TABLE homecomings_new (
  id         TEXT    PRIMARY KEY,
  user_id    TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  owl_name   TEXT    NOT NULL,
  species    TEXT    NOT NULL,
  letters    INTEGER NOT NULL DEFAULT 0 CHECK (letters >= 0),
  created_at INTEGER NOT NULL,
  kind       TEXT    NOT NULL DEFAULT 'home' CHECK (kind IN ('home', 'freedom', 'trade'))
) STRICT;
INSERT INTO homecomings_new (id, user_id, owl_name, species, letters, created_at, kind)
SELECT id, user_id, owl_name, species, letters, created_at, kind FROM homecomings;
DROP TABLE homecomings;
ALTER TABLE homecomings_new RENAME TO homecomings;
CREATE INDEX homecomings_user ON homecomings (user_id, created_at);
