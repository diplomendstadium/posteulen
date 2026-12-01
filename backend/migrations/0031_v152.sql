-- v1.5.2: events of the control centre can be edited and deleted after they ran (SPEC 10.8,
-- 10.10, 10.12).

-- The language a bot letter was written in (needed when its event is edited later). Older
-- letters have none and fall back to the language whose text they still show.
ALTER TABLE central_bot_deliveries ADD COLUMN language TEXT
  CHECK (language IS NULL OR language IN ('de', 'en'));

-- An unread letter that the AI had personalised waits for a new personalisation with the
-- edited text (1). Until then it keeps its old text.
ALTER TABLE central_bot_deliveries ADD COLUMN rewrite INTEGER NOT NULL DEFAULT 0
  CHECK (rewrite IN (0, 1));
CREATE INDEX central_bot_deliveries_rewrite ON central_bot_deliveries (rewrite) WHERE rewrite = 1;
