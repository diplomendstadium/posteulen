-- v3.3.1

-- The order of one's own owls, chosen in the settings (SPEC 8.10). Checked by the server on
-- writing, an unknown value counts as the standard on reading (no CHECK, so that later
-- versions can add orders without rebuilding the table).
ALTER TABLE users ADD COLUMN owl_order TEXT NOT NULL DEFAULT 'seniority';
