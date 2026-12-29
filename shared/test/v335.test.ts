/** v3.3.5: quantum-safe letter keys with X-Wing (SPEC 5.7, 5.8, 5.12). */
import { describe, expect, it } from 'vitest';
import {
  HYBRID_WRAPPED_KEY_BYTES,
  unwrapKey,
  unwrapKeyHybrid,
  WRAPPED_KEY_BYTES,
  wrapFormat,
  wrapKey,
  wrapKeyHybrid,
} from '../src/crypto/hpke.ts';
import {
  checkedKemFingerprint,
  deriveKemKeys,
  KEM_XWING,
  kemFingerprint,
  signKemKey,
  verifiedKemKey,
} from '../src/crypto/kem.ts';
import { generateIdentity } from '../src/crypto/keypackage.ts';
import { openLetter, sealLetter, type LetterMeta } from '../src/crypto/letter.ts';
import { bindKeys, currentKeys, pinKem } from '../src/crypto/vault.ts';
import { fromBase64Url, toBase64Url } from '../src/crypto/encoding.ts';
import { sodium } from '../src/crypto/sodium.ts';
import * as v from 'valibot';
import { WrappedKey } from '../src/schemas/common.ts';
import { KemKey } from '../src/schemas/auth.ts';
import { XWING_VECTORS } from './xwing-vectors.ts';

const hex = (text: string): Uint8Array => new Uint8Array(Buffer.from(text, 'hex'));
const s = await sodium();
const vaultKey = (fill: number): Uint8Array => new Uint8Array(32).fill(fill);
const ALICE = 'A'.repeat(22);
const BOB = 'B'.repeat(22);

describe('X-Wing of libsodium', () => {
  it.each(XWING_VECTORS.map((vector, index) => [index + 1, vector] as const))(
    'matches test vector %i of the draft',
    (_index, vector) => {
      const pair = s.crypto_kem_xwing_seed_keypair(hex(vector.seed));
      expect(Buffer.from(pair.publicKey).toString('hex')).toBe(vector.pk);
      const sealed = s.crypto_kem_xwing_enc_deterministic(pair.publicKey, hex(vector.eseed));
      expect(Buffer.from(sealed.ciphertext).toString('hex')).toBe(vector.ct);
      expect(Buffer.from(sealed.sharedSecret).toString('hex')).toBe(vector.ss);
      const opened = s.crypto_kem_xwing_dec(hex(vector.ct), pair.privateKey);
      expect(Buffer.from(opened).toString('hex')).toBe(vector.ss);
    },
  );
});

describe('own X-Wing keys', () => {
  it('follow from the vault key: the same on every device, different for every account', async () => {
    const first = await deriveKemKeys(vaultKey(1));
    expect(await deriveKemKeys(vaultKey(1))).toEqual(first);
    expect((await deriveKemKeys(vaultKey(2))).publicKey).not.toEqual(first.publicKey);
    expect(first.publicKey).toHaveLength(1216);
    expect(first.secretKey).toHaveLength(32);
  });

  it('are accepted only with the signature of exactly this account and procedure', async () => {
    const [alice, mallory] = [await generateIdentity(), await generateIdentity()];
    const { publicKey } = await deriveKemKeys(vaultKey(1));
    const record = await signKemKey(ALICE, alice.ed25519Secret, publicKey);
    expect(v.is(KemKey, record)).toBe(true);
    expect(await verifiedKemKey(ALICE, alice.ed25519Public, record)).toEqual(publicKey);
    // Someone else's identity, another account, another procedure, another key.
    expect(await verifiedKemKey(ALICE, mallory.ed25519Public, record)).toBeNull();
    expect(await verifiedKemKey(BOB, alice.ed25519Public, record)).toBeNull();
    expect(await verifiedKemKey(ALICE, alice.ed25519Public, { ...record, alg: 3 })).toBeNull();
    const other = toBase64Url((await deriveKemKeys(vaultKey(2))).publicKey);
    expect(
      await verifiedKemKey(ALICE, alice.ed25519Public, { ...record, publicKey: other }),
    ).toBeNull();
    // Damaged data never throws.
    for (const broken of ['', '!', record.publicKey.slice(4)])
      expect(
        await verifiedKemKey(ALICE, alice.ed25519Public, { ...record, publicKey: broken }),
      ).toBeNull();
    // Correctly signed, but nothing can be wrapped for it.
    const zero = await signKemKey(ALICE, alice.ed25519Secret, new Uint8Array(1216));
    expect(await verifiedKemKey(ALICE, alice.ed25519Public, zero)).toBeNull();
    const print = await checkedKemFingerprint(ALICE, toBase64Url(alice.ed25519Public), record);
    expect(print).toBe(await kemFingerprint(KEM_XWING, publicKey));
    expect(print).toHaveLength(43);
    expect(
      await checkedKemFingerprint(ALICE, toBase64Url(mallory.ed25519Public), record),
    ).toBeNull();
  });
});

describe('wrapping of letter keys', () => {
  const info = new TextEncoder().encode('info');
  const key = new Uint8Array(32).fill(7);

  it('names its procedure, and nothing about it can be changed', async () => {
    const own = await deriveKemKeys(vaultKey(1));
    const wrapped = await wrapKeyHybrid(own.publicKey, info, key);
    expect(wrapped).toHaveLength(HYBRID_WRAPPED_KEY_BYTES);
    expect(wrapped[0]).toBe(KEM_XWING);
    expect(wrapFormat(wrapped)).toBe('hybrid');
    expect(await unwrapKeyHybrid(own, info, wrapped)).toEqual(key);
    await expect(
      unwrapKeyHybrid(own, new TextEncoder().encode('other'), wrapped),
    ).rejects.toBeTruthy();
    await expect(
      unwrapKeyHybrid(await deriveKemKeys(vaultKey(2)), info, wrapped),
    ).rejects.toBeTruthy();
    // Identifier, ML-KEM part, X25519 part, sealed key.
    for (const at of [0, 1, 600, 1 + 1088, 1 + 1119, 1121, 1168]) {
      const changed = wrapped.slice();
      changed[at] = (changed[at] ?? 0) ^ 1;
      await expect(unwrapKeyHybrid(own, info, changed)).rejects.toBeTruthy();
    }
  });

  it('knows exactly two forms', async () => {
    const x = await generateIdentity();
    const classic = await wrapKey(x.x25519Public, info, key);
    expect(classic).toHaveLength(WRAPPED_KEY_BYTES);
    expect(wrapFormat(classic)).toBe('classic');
    expect(await unwrapKey(x.x25519Secret, x.x25519Public, info, classic)).toEqual(key);
    for (const length of [0, 79, 81, 1168, 1170]) {
      expect(wrapFormat(new Uint8Array(length).fill(KEM_XWING))).toBeNull();
    }
    expect(wrapFormat(new Uint8Array(HYBRID_WRAPPED_KEY_BYTES).fill(3))).toBeNull();
    // The server's schema knows the same two lengths.
    const own = await deriveKemKeys(vaultKey(1));
    expect(v.is(WrappedKey, toBase64Url(classic))).toBe(true);
    expect(v.is(WrappedKey, toBase64Url(await wrapKeyHybrid(own.publicKey, info, key)))).toBe(true);
    expect(v.is(WrappedKey, toBase64Url(new Uint8Array(500)))).toBe(false);
  });
});

describe('letters with X-Wing', () => {
  const meta: LetterMeta = {
    letterId: 'L'.repeat(22),
    senderId: ALICE,
    recipientId: BOB,
    sentAt: 1_000,
    kind: 'letter',
    parchment: 'small',
  };

  async function pair(recipientHybrid: boolean) {
    const [alice, bob] = [await generateIdentity(), await generateIdentity()];
    const [aliceKem, bobKem] = [await deriveKemKeys(vaultKey(1)), await deriveKemKeys(vaultKey(2))];
    const sealed = await sealLetter(meta, 'Hallo', {
      senderEd25519Secret: alice.ed25519Secret,
      senderX25519Public: alice.x25519Public,
      recipientX25519Public: bob.x25519Public,
      senderKemPublic: aliceKem.publicKey,
      recipientKemPublic: recipientHybrid ? bobKem.publicKey : null,
    });
    const read = (role: 'sender' | 'recipient', wrap: Uint8Array, withKem = true) => {
      const [me, kem] = role === 'sender' ? [alice, aliceKem] : [bob, bobKem];
      return openLetter({
        server: meta,
        role,
        ownUserId: role === 'sender' ? ALICE : BOB,
        ownX25519Secret: me.x25519Secret,
        ownX25519Public: me.x25519Public,
        ownKem: withKem ? kem : null,
        senderEd25519Publics: [alice.ed25519Public],
        ciphertext: sealed.ciphertext,
        wrap,
      });
    };
    return { sealed, read };
  }

  it('both sides read them; X25519 alone opens nothing any more', async () => {
    const { sealed, read } = await pair(true);
    expect(wrapFormat(sealed.wrapRecipient)).toBe('hybrid');
    expect(wrapFormat(sealed.wrapSender)).toBe('hybrid');
    expect(await read('recipient', sealed.wrapRecipient)).toMatchObject({
      ok: true,
      text: 'Hallo',
    });
    expect(await read('sender', sealed.wrapSender)).toMatchObject({ ok: true, text: 'Hallo' });
    expect(await read('recipient', sealed.wrapRecipient, false)).toEqual({
      ok: false,
      reason: 'key',
    });
    // The wrapping of the other side does not fit.
    expect(await read('recipient', sealed.wrapSender)).toEqual({ ok: false, reason: 'key' });
  });

  it('a recipient without an X-Wing key gets the known form, the own copy is hybrid', async () => {
    const { sealed, read } = await pair(false);
    expect(wrapFormat(sealed.wrapRecipient)).toBe('classic');
    expect(wrapFormat(sealed.wrapSender)).toBe('hybrid');
    // Still readable after the recipient has got the new keys – like every letter from before.
    expect(await read('recipient', sealed.wrapRecipient)).toMatchObject({
      ok: true,
      text: 'Hallo',
    });
  });
});

describe('binding in the vault', () => {
  it('takes only the identity from the server; the X-Wing key joins after its check', () => {
    const keys = { ed25519: 'e', x25519: 'x', kem: { alg: 2, publicKey: 'p', signature: 's' } };
    const { entry } = bindKeys(null, BOB, keys, 1);
    expect(currentKeys(entry)).toEqual({ ed25519: 'e', x25519: 'x', firstSeen: 1 });
    const pinned = pinKem({ ...entry, compared: true }, 'print');
    expect(currentKeys(pinned)?.kem).toBe('print');
    expect(pinned.compared).toBe(true);
    // Coupling again with the same identity keeps it, another identity starts anew.
    expect(currentKeys(bindKeys(pinned, BOB, keys, 2).entry)?.kem).toBe('print');
    const other = bindKeys(pinned, BOB, { ed25519: 'e2', x25519: 'x2' }, 3).entry;
    expect(currentKeys(other)?.kem).toBeUndefined();
    expect(other.keySets[0]?.kem).toBe('print');
    expect(fromBase64Url('AA')).toHaveLength(1);
  });
});
