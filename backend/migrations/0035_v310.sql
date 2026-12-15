-- v3.1.0: letter drafts (SPEC 8.4). One draft per account and conversation, encrypted in the
-- browser with the vault key (XChaCha20-Poly1305, associated data own ID and peer ID) and
-- padded, so that the server sees only its rough size and when it was saved. A new draft
-- replaces the old one, sending or deleting the chat removes it.
CREATE TABLE letter_drafts (
  owner_id   TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  peer_id    TEXT    NOT NULL,
  blob       TEXT    NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (owner_id, peer_id)
) STRICT;
