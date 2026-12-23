-- v3.3.2

-- Cover letters of chicks given away on their own were sealed as `cover_owl` and stored as
-- `cover_chick` (SPEC 5.8, old stock), so nobody could open them. The app opens them now. Those
-- already reported as unreadable count as unread again, so that the recipient finds them, and
-- the sender no longer reads that the owl lost them.
UPDATE letters SET read = 0
 WHERE kind = 'cover_chick' AND unreadable = 1 AND recipient_has = 1 AND status = 'delivered';
UPDATE chats SET unread = (SELECT COUNT(*) FROM letters l
                            WHERE l.recipient_id = chats.owner_id AND l.sender_id = chats.peer_id
                              AND l.status = 'delivered' AND l.read = 0 AND l.recipient_has = 1)
 WHERE EXISTS (SELECT 1 FROM letters l
                WHERE l.recipient_id = chats.owner_id AND l.sender_id = chats.peer_id
                  AND l.kind = 'cover_chick' AND l.unreadable = 1 AND l.recipient_has = 1
                  AND l.status = 'delivered');
UPDATE letters SET unreadable = 0 WHERE kind = 'cover_chick' AND unreadable = 1;
