-- v1.5.3: up to three players get news from the admin panel as system messages (SPEC 13
-- item 16), for good or until a point in time. Ends with the account.
CREATE TABLE admin_info_recipients (
  user_id    TEXT    PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  since_at   INTEGER NOT NULL,
  until_at   INTEGER,
  CHECK (until_at IS NULL OR until_at > since_at)
) STRICT;

-- Messages of the admin info are removed after 90 days and when the access ends.
CREATE INDEX system_messages_admin_info ON system_messages (type, created_at)
  WHERE type IN ('admin_info_error', 'admin_info_feedback', 'admin_info_event', 'admin_info_weekly');
