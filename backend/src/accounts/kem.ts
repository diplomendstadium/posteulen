/**
 * Public X-Wing keys of the accounts (SPEC 5.7, 5.12). The server only keeps and delivers them –
 * whether a key belongs to a contact is decided by the contact's browser, with the signature and
 * the vault.
 */
import { fromBase64Url, toBase64Url } from '@posteulen/shared/crypto/encoding.ts';
import { verifiedKemKey, type KemRecord } from '@posteulen/shared/crypto/kem.ts';
import type { Context } from '../context.ts';
import { HttpError } from '../http/errors.ts';

interface KemRow {
  readonly alg: number;
  readonly public_key: Uint8Array;
  readonly signature: Uint8Array;
}

/** The signed key of an account, or null while it has none. */
export function kemKeyOf(ctx: Context, userId: string): KemRecord | null {
  const row = ctx.db.get<KemRow>(
    'SELECT alg, public_key, signature FROM kem_keys WHERE user_id = ?',
    userId,
  );
  if (!row) return null;
  return {
    alg: row.alg,
    publicKey: toBase64Url(row.public_key),
    signature: toBase64Url(row.signature),
  };
}

export function hasKemKey(ctx: Context, userId: string): boolean {
  return ctx.db.get('SELECT 1 FROM kem_keys WHERE user_id = ?', userId) !== undefined;
}

/**
 * Stores the key of an account once. It never changes (it follows from the vault key): the same
 * key again is fine, another one is refused – contacts would see it as a change of keys.
 */
export async function storeKemKey(ctx: Context, userId: string, record: KemRecord): Promise<void> {
  const user = ctx.db.get<{ ed25519_pub: Uint8Array }>(
    'SELECT ed25519_pub FROM users WHERE id = ?',
    userId,
  );
  if (!user) throw new HttpError(401, 'unauthorized');
  if ((await verifiedKemKey(userId, user.ed25519_pub, record)) === null)
    throw new HttpError(400, 'bad_request');
  ctx.db.transaction(() => {
    const existing = kemKeyOf(ctx, userId);
    if (existing) {
      if (existing.alg !== record.alg || existing.publicKey !== record.publicKey)
        throw new HttpError(400, 'bad_request');
      return;
    }
    // The account may have been deleted while the signature was checked.
    if (!ctx.db.get('SELECT 1 FROM users WHERE id = ?', userId))
      throw new HttpError(401, 'unauthorized');
    ctx.db.run(
      'INSERT INTO kem_keys (user_id, alg, public_key, signature) VALUES (?, ?, ?, ?)',
      userId,
      record.alg,
      fromBase64Url(record.publicKey),
      fromBase64Url(record.signature),
    );
  });
}
