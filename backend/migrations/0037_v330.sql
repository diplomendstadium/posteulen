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
