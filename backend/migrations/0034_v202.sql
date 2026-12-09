-- v2.0.2: the kilometres of an owl grow at every landing (SPEC 9.2.1). A flight remembers how
-- far its owl has already been credited, so the end of the flight only adds the rest.
-- Running flights start at 0: they credit everything at their next landing, as before.
ALTER TABLE flights ADD COLUMN km_credited REAL NOT NULL DEFAULT 0 CHECK (km_credited >= 0);

-- The maintenance mode (SPEC 13 item 19): at most one maintenance, planned by the admin with an
-- announcement (banner from then on), start and end. While it runs only the admin panel works,
-- the event queue rests, and a backup is made right after the start. 'done' keeps the last one
-- for the admin panel (with the state of its backup).
CREATE TABLE maintenance (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
  announce_at INTEGER NOT NULL,
  starts_at   INTEGER NOT NULL,
  ends_at     INTEGER NOT NULL,
  state       TEXT    NOT NULL CHECK (state IN ('planned', 'active', 'done')),
  started_at  INTEGER,
  ended_at    INTEGER,
  backup      TEXT    NOT NULL DEFAULT 'none' CHECK (backup IN ('none', 'requested', 'ok', 'failed')),
  backup_at   INTEGER,
  CHECK (announce_at <= starts_at),
  CHECK (ends_at > starts_at)
) STRICT;
