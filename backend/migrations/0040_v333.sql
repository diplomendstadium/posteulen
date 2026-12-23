-- v3.3.3

-- Until 21 November 2026 the app sometimes checked a letter before all keys were loaded and
-- reported a sound one as unreadable (SPEC 8.4, old stock); the sender has read ever since that
-- the owl lost it. Encrypted letters reported back then (arrived before that day, 00:00 UTC) count
-- as unread again: the recipient's app checks them once more and reports what really is
-- unreadable. Letters the recipient no longer has cannot be checked and stay as they are.
UPDATE letters SET read = 0, unreadable = 0
 WHERE unreadable = 1 AND arrives_at < 1795219200000 AND ciphertext IS NOT NULL
   AND recipient_has = 1 AND status = 'delivered';
UPDATE chats SET unread = (SELECT COUNT(*) FROM letters l
                            WHERE l.recipient_id = chats.owner_id AND l.sender_id = chats.peer_id
                              AND l.status = 'delivered' AND l.read = 0 AND l.recipient_has = 1)
 WHERE EXISTS (SELECT 1 FROM letters l
                WHERE l.recipient_id = chats.owner_id AND l.sender_id = chats.peer_id
                  AND l.read = 0 AND l.arrives_at < 1795219200000 AND l.recipient_has = 1
                  AND l.status = 'delivered');
