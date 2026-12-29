-- v3.3.4

-- The day log behind the rule on giving gold and owls (SPEC 9.1.5) counts letters now, not only
-- whether there was one that day. Still only days and numbers, never with whom; older than 15 days
-- deleted at 04:00. What letters still stored tell about the last days is counted at once.
DROP TRIGGER stats_user_created;
DROP TRIGGER stats_active_day;
DROP TRIGGER stats_letter_written;
DROP TRIGGER stats_letter_delivered;

CREATE TABLE activity_days_new (
  user_id        TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  day            TEXT    NOT NULL,
  active         INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0, 1)),
  sent_human     INTEGER NOT NULL DEFAULT 0 CHECK (sent_human >= 0),
  received_human INTEGER NOT NULL DEFAULT 0 CHECK (received_human >= 0),
  PRIMARY KEY (user_id, day)
) STRICT;
INSERT INTO activity_days_new (user_id, day, active, sent_human, received_human)
SELECT d.user_id, d.day, d.active,
       MAX(d.sent_human, (SELECT COUNT(*) FROM letters l
                           WHERE l.sender_id = d.user_id AND l.kind = 'letter' AND d.sent_human = 1
                             AND strftime('%Y-%m-%d', l.sent_at / 1000, 'unixepoch') = d.day
                             AND EXISTS (SELECT 1 FROM users u WHERE u.id = l.recipient_id))),
       MAX(d.received_human, (SELECT COUNT(*) FROM letters l
                               WHERE l.recipient_id = d.user_id AND l.kind = 'letter' AND d.received_human = 1
                                 AND l.status = 'delivered'
                                 AND strftime('%Y-%m-%d', l.arrives_at / 1000, 'unixepoch') = d.day
                                 AND EXISTS (SELECT 1 FROM users u WHERE u.id = l.sender_id)))
  FROM activity_days d;
DROP TABLE activity_days;
ALTER TABLE activity_days_new RENAME TO activity_days;

CREATE TRIGGER stats_user_created AFTER INSERT ON users
BEGIN
  INSERT OR IGNORE INTO user_stats (user_id, since, active_days) VALUES (NEW.id, NEW.last_active_date, 1);
  INSERT OR IGNORE INTO activity_days (user_id, day, active) VALUES (NEW.id, NEW.last_active_date, 1);
END;

CREATE TRIGGER stats_active_day AFTER UPDATE OF last_active_date ON users
WHEN NEW.last_active_date <> OLD.last_active_date
BEGIN
  UPDATE user_stats SET active_days = active_days + 1 WHERE user_id = NEW.id;
  INSERT INTO activity_days (user_id, day, active) VALUES (NEW.id, NEW.last_active_date, 1)
    ON CONFLICT (user_id, day) DO UPDATE SET active = 1;
END;

CREATE TRIGGER stats_letter_written AFTER INSERT ON letters
BEGIN
  UPDATE user_stats SET letters_sent = letters_sent + 1 WHERE user_id = NEW.sender_id;
  INSERT INTO activity_days (user_id, day, sent_human)
  SELECT NEW.sender_id, strftime('%Y-%m-%d', NEW.sent_at / 1000, 'unixepoch'), 1
   WHERE NEW.kind = 'letter'
     AND EXISTS (SELECT 1 FROM users WHERE id = NEW.sender_id)
     AND EXISTS (SELECT 1 FROM users WHERE id = NEW.recipient_id)
  ON CONFLICT (user_id, day) DO UPDATE SET sent_human = sent_human + 1;
END;

CREATE TRIGGER stats_letter_delivered AFTER UPDATE OF status ON letters
WHEN NEW.status = 'delivered' AND OLD.status <> 'delivered'
BEGIN
  UPDATE user_stats SET letters_received = letters_received + 1 WHERE user_id = NEW.recipient_id;
  INSERT INTO activity_days (user_id, day, received_human)
  SELECT NEW.recipient_id, strftime('%Y-%m-%d', NEW.arrives_at / 1000, 'unixepoch'), 1
   WHERE NEW.kind = 'letter'
     AND EXISTS (SELECT 1 FROM users WHERE id = NEW.recipient_id)
     AND EXISTS (SELECT 1 FROM users WHERE id = NEW.sender_id)
  ON CONFLICT (user_id, day) DO UPDATE SET received_human = received_human + 1;
END;

-- When a chick grew up at its player's (SPEC 9.9): as a partner for the pair rules it counts from
-- then on. NULL: bought, given as an adult, or grown up before this version.
ALTER TABLE owls ADD COLUMN grown_at INTEGER;

-- Chicks in the owl bazaar (SPEC 9.13): a wish may name the age. NULL: either. Offers made before
-- could only mean adult owls.
ALTER TABLE bazaar_offers ADD COLUMN want_age TEXT CHECK (want_age IN ('adult', 'chick'));
UPDATE bazaar_offers SET want_age = 'adult';

-- Events of treatments that no longer exist since v1.3 (SPEC 9.8).
DELETE FROM scheduled_events WHERE type = 'treatment_end';
