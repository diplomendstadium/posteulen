-- v3.3.5: the database of the panel process (SPEC 3, 5.11, 13): passwords, sessions and second
-- factor of the admin panel and the bots control centre, and the switches of the root helpers.
-- The process of the app cannot read this file.

CREATE TABLE admin (
  id                   INTEGER PRIMARY KEY CHECK (id = 1),
  credential_id        TEXT    NOT NULL,
  opaque_record        TEXT    NOT NULL,
  must_change_password INTEGER NOT NULL CHECK (must_change_password IN (0, 1))
) STRICT;

CREATE TABLE admin_sessions (
  token_hash   BLOB    PRIMARY KEY,
  created_at   INTEGER NOT NULL,
  last_used_at INTEGER NOT NULL
) STRICT;

CREATE TABLE bots_admin (
  id                   INTEGER PRIMARY KEY CHECK (id = 1),
  credential_id        TEXT    NOT NULL,
  opaque_record        TEXT    NOT NULL,
  must_change_password INTEGER NOT NULL CHECK (must_change_password IN (0, 1))
) STRICT;

CREATE TABLE bots_admin_sessions (
  token_hash   BLOB    PRIMARY KEY,
  created_at   INTEGER NOT NULL,
  last_used_at INTEGER NOT NULL
) STRICT;

-- The same columns as for the players in the game database (user_id stays empty here).
CREATE TABLE two_factor (
  subject   TEXT    PRIMARY KEY CHECK (subject IN ('admin', 'bots')),
  user_id   TEXT    CHECK (user_id IS NULL),
  secret    BLOB    NOT NULL,
  since     INTEGER NOT NULL,
  last_step INTEGER NOT NULL,
  backup    TEXT    NOT NULL
) STRICT;

-- tor_enabled, tor_admin_enabled, tor_bots_enabled, auto_update, osv_check, and the mark that the
-- access data of a version before 3.3.5 was taken over (once only).
CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
) STRICT;
