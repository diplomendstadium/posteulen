-- v3.3.0

-- A voucher for an owl may bring a chick instead of an adult owl (SPEC 13, 9.9).
ALTER TABLE vouchers ADD COLUMN chick INTEGER NOT NULL DEFAULT 0;

-- Owl gifts of bot events (SPEC 10.8): several species, as chicks, automatic names and letter
-- texts per species. NULL = an event from before v3.3.0 (one species, adult, the recipient names it).
ALTER TABLE central_bot_events ADD COLUMN gift_owls TEXT;
ALTER TABLE central_bot_events ADD COLUMN species_texts TEXT;

-- What a player gets from an owl gift is drawn once when the event runs and never again.
ALTER TABLE central_bot_deliveries ADD COLUMN gift_species TEXT;
ALTER TABLE central_bot_deliveries ADD COLUMN gift_sex TEXT;
ALTER TABLE central_bot_deliveries ADD COLUMN gift_name TEXT;
CREATE INDEX central_bot_deliveries_letter ON central_bot_deliveries (letter_id) WHERE letter_id IS NOT NULL;

-- A chick no longer flies itself: an adult owl that carries gold brings it (SPEC 9.9). The
-- chick of such a flight; NULL for every other flight (and for chick flights from before).
ALTER TABLE flights ADD COLUMN chick_id TEXT;

-- Minimum flight time (SPEC 9.4.7): a holiday way shorter than five minutes of flight is a curve
-- of exactly that length; its length is kept with the trip (NULL: straight, as before)
ALTER TABLE owl_vacations ADD COLUMN out_len REAL;
ALTER TABLE owl_vacations ADD COLUMN back_len REAL;

-- Voluntary error reports for letters that cannot be shown (SPEC 8.4.2, 13 item 7). Whether the
-- sender or the recipient of a letter already sent one: one report per participant and letter,
-- also after the report itself is gone. Deleted with the letter.
ALTER TABLE letters ADD COLUMN diag_sender INTEGER NOT NULL DEFAULT 0 CHECK (diag_sender IN (0, 1));
ALTER TABLE letters ADD COLUMN diag_recipient INTEGER NOT NULL DEFAULT 0 CHECK (diag_recipient IN (0, 1));

-- At most a few reports per account and day (abuse).
ALTER TABLE users ADD COLUMN diagnosis_day TEXT;
ALTER TABLE users ADD COLUMN diagnosis_count INTEGER NOT NULL DEFAULT 0;

-- An entry of the error log that carries reports: never merged with other entries.
ALTER TABLE error_log ADD COLUMN diagnosis INTEGER NOT NULL DEFAULT 0 CHECK (diagnosis IN (0, 1));

-- The reports: a pseudonymous case ID (the same for both sides of one letter, never the same for
-- two letters), the side, when it arrived, the server version and the checked fields as JSON.
-- No letter, account or contact IDs.
CREATE TABLE diagnosis_reports (
  id          INTEGER PRIMARY KEY,
  error_id    INTEGER NOT NULL REFERENCES error_log (id) ON DELETE CASCADE,
  case_id     TEXT    NOT NULL,
  role        TEXT    NOT NULL CHECK (role IN ('sender', 'recipient')),
  received_at INTEGER NOT NULL,
  backend     TEXT    NOT NULL,
  data        TEXT    NOT NULL,
  UNIQUE (case_id, role)
) STRICT;
CREATE INDEX diagnosis_reports_error ON diagnosis_reports (error_id);
CREATE INDEX diagnosis_reports_received ON diagnosis_reports (received_at);
