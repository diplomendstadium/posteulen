-- v3.2.0: invariants the database now guards itself (SPEC L.3).

-- An owl is offered in the bazaar at most once (the newest offer stays).
DELETE FROM bazaar_offers WHERE rowid NOT IN (SELECT MAX(rowid) FROM bazaar_offers GROUP BY owl_id);
DROP INDEX bazaar_offers_owl;
CREATE UNIQUE INDEX bazaar_offers_owl ON bazaar_offers (owl_id);

-- Letters with the Erklärbär of an account go with it, also when the account itself is deleted
-- (its row vanishes then by ON DELETE CASCADE, and nothing could recognise the letters later).
CREATE TRIGGER bots_letters_gone AFTER DELETE ON bots BEGIN
  DELETE FROM letters WHERE sender_id = OLD.id OR recipient_id = OLD.id;
END;

-- Letters with bots that earlier deletions of accounts left behind (no side is an account).
DELETE FROM letters
 WHERE plaintext IS NOT NULL
   AND sender_id NOT IN (SELECT id FROM users)
   AND recipient_id NOT IN (SELECT id FROM users);

-- A swapped owl on its way to its new holder carries no name until the new holder gives one
-- (the name of the former holder must not reach the new one, SPEC 9.13).
UPDATE flights SET owl_name = ''
 WHERE state = 'active' AND reveal_at IS NOT NULL
   AND owl_id IN (SELECT id FROM owls WHERE name IS NULL);
