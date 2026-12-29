/**
 * Test account in the VM (SPEC 17.6: accounts can still log in after updates). Runs with the
 * code of the installed release and talks HTTPS to the local Caddy like a browser would.
 *   node vm-account.ts register <name> <password>
 *   node vm-account.ts login <name> <password>
 *   node vm-account.ts letters-setup <name> <password>   second account, coupling, one letter
 *   node vm-account.ts letters-check <name> <password> [--delivered]
 */
import fs from 'node:fs';
import { solveChallenge, type Challenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/sha';
import * as client from '../../shared/src/crypto/opaque-client.ts';
import {
  createAccountKeys,
  unlockAccount,
  type KeyPackage,
} from '../../shared/src/crypto/keypackage.ts';
import { fromBase64Url, toBase64Url } from '../../shared/src/crypto/encoding.ts';
import type { IdentityKeys } from '../../shared/src/crypto/keypackage.ts';
import {
  deriveKemKeys,
  signKemKey,
  verifiedKemKey,
  type KemKeys,
  type KemRecord,
} from '../../shared/src/crypto/kem.ts';

const BASE = process.env['POSTEULEN_TEST_BASE'] ?? 'https://posteulen.test';
// v1.4.2: the onion site is reached on its local listener (port in BASE), the origin stays the
// onion address without a port (Tor-only test, SPEC 16.6).
const ORIGIN = process.env['POSTEULEN_TEST_ORIGIN'] ?? BASE;
const STATE = process.env['POSTEULEN_TEST_STATE'] ?? '/root/vmtest-account.json';
let cookie = '';

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      origin: ORIGIN,
      'x-posteulen': '1',
      ...(cookie ? { cookie } : {}),
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const setCookie = response.headers.get('set-cookie');
  if (setCookie) cookie = setCookie.split(';')[0] ?? '';
  const data = (await response.json()) as T;
  if (!response.ok)
    throw new Error(`${method} ${path}: ${response.status} ${JSON.stringify(data)}`);
  return data;
}

async function captcha(): Promise<unknown> {
  const challenge = await call<Challenge>('GET', '/api/altcha/challenge');
  const solution = await solveChallenge({ challenge, deriveKey });
  if (!solution) throw new Error('captcha');
  return { challenge, solution: { counter: solution.counter, derivedKey: solution.derivedKey } };
}

const [command, name, password, flag] = process.argv.slice(2);
if (!command || !name || !password)
  throw new Error('usage: vm-account.ts <command> <name> <password>');
await client.ready();

const SECOND = { name: 'Vm Zweiteule', password: 'noch ein langes Passwort fuer die VM' };
const LETTER_TEXT = 'Brief aus der VM: bleibt nach jedem Update lesbar.';

/** Starts a login; over Tor every login needs the captcha (SPEC 5.10, v1.4.2 Tor-only test). */
async function loginStart(userName: string, userPassword: string) {
  type First = { status: string; attemptId: string; loginResponse: string };
  let start = client.startLogin(userPassword);
  let first = await call<First>('POST', '/api/login/start', {
    name: userName,
    startLoginRequest: start.request,
  });
  if (first.status === 'captcha_required') {
    start = client.startLogin(userPassword);
    first = await call<First>('POST', '/api/login/start', {
      name: userName,
      startLoginRequest: start.request,
      altcha: await captcha(),
    });
  }
  return { start, first };
}

interface Me {
  userId: string;
  identity: IdentityKeys;
  kem: KemKeys;
}

/** v3.3.5: like the app after a login – the X-Wing key is derived and handed in (SPEC 5.12). */
async function withKem(userId: string, identity: IdentityKeys, vaultKey: Uint8Array): Promise<Me> {
  const kem = await deriveKemKeys(vaultKey);
  await call(
    'PUT',
    '/api/account/kem-key',
    await signKemKey(userId, identity.ed25519Secret, kem.publicKey),
  );
  return { userId, identity, kem };
}

async function loginAs(userName: string, userPassword: string): Promise<Me> {
  cookie = '';
  const { start, first } = await loginStart(userName, userPassword);
  if (first.status !== 'ok') throw new Error(`login start: ${first.status}`);
  const result = client.finishLogin(userPassword, start.state, first.loginResponse);
  if (!result) throw new Error('falsches Passwort');
  const done = await call<{
    userId: string;
    keyPackage: KeyPackage;
    ed25519Public: string;
    x25519Public: string;
  }>('POST', '/api/login/finish', {
    attemptId: first.attemptId,
    finishLoginRequest: result.finishRequest,
  });
  const unlocked = await unlockAccount(done.userId, done.keyPackage, result.exportKey, {
    ed25519: fromBase64Url(done.ed25519Public),
    x25519: fromBase64Url(done.x25519Public),
  });
  return withKem(done.userId, unlocked.identity, unlocked.vaultKey);
}

async function registerAs(userName: string, userPassword: string): Promise<string> {
  cookie = '';
  const start = client.startRegistration(userPassword);
  const first = await call<{ reservationId: string; userId: string; registrationResponse: string }>(
    'POST',
    '/api/register/start',
    {
      name: userName,
      altcha: await captcha(),
      registrationRequest: start.request,
    },
  );
  const finish = client.finishRegistration(userPassword, start.state, first.registrationResponse);
  const { keyPackage, account } = await createAccountKeys(first.userId, finish.exportKey);
  await call('POST', '/api/register/finish', {
    reservationId: first.reservationId,
    registrationRecord: finish.record,
    ed25519Public: toBase64Url(account.identity.ed25519Public),
    x25519Public: toBase64Url(account.identity.x25519Public),
    keyPackage,
    // Same home as the first account: the owl arrives at once (no hours of flight in the VM).
    home: { lat: 52.52, lon: 13.4 },
  });
  await withKem(first.userId, account.identity, account.vaultKey);
  return first.userId;
}

interface Item {
  id: string;
  senderId: string;
  recipientId: string;
  sentAt: number;
  kind: 'letter';
  parchment: 'small';
  status: string;
  role: 'sender' | 'recipient';
  ciphertext: string;
  wrap: string;
}

if (command === 'letters-setup') {
  const { sealLetter } = await import('../../shared/src/crypto/letter.ts');
  const secondId = await registerAs(SECOND.name, SECOND.password);
  await call('POST', '/api/contacts/requests', { name, label: 'x'.repeat(60) });
  const first = await loginAs(name, password);
  await call('POST', '/api/contacts/requests', { name: SECOND.name, label: 'x'.repeat(60) });
  // A loan owl of today's offer carries the letter (SPEC 9.6).
  const menagerie = await call<{ offer: { species: string }[] }>('GET', '/api/menagerie');
  const loan = await call<{ owl: { id: string } }>('POST', '/api/menagerie/loan', {
    species: menagerie.offer[0]?.species,
  });
  const prepared = await call<{
    token: string;
    letters: { letterId: string; sentAt: number }[];
    keys: { ed25519: string; x25519: string; kem: KemRecord | null }[];
  }>('POST', '/api/letters/prepare', {
    recipients: [secondId],
    parchment: 'small',
    owlId: loan.owl.id,
  });
  const letter = prepared.letters[0];
  const key = prepared.keys[0];
  if (!letter || !key?.kem) throw new Error('prepare');
  const recipientKem = await verifiedKemKey(secondId, fromBase64Url(key.ed25519), key.kem);
  if (!recipientKem) throw new Error('X-Wing-Schlüssel ungültig');
  const sealed = await sealLetter(
    {
      letterId: letter.letterId,
      senderId: first.userId,
      recipientId: secondId,
      sentAt: letter.sentAt,
      kind: 'letter',
      parchment: 'small',
    },
    LETTER_TEXT,
    {
      senderEd25519Secret: first.identity.ed25519Secret,
      senderX25519Public: first.identity.x25519Public,
      recipientX25519Public: fromBase64Url(key.x25519),
      senderKemPublic: first.kem.publicKey,
      recipientKemPublic: recipientKem,
    },
  );
  await call('POST', '/api/letters/send', {
    token: prepared.token,
    items: [
      {
        letterId: letter.letterId,
        ciphertext: toBase64Url(sealed.ciphertext),
        wrapRecipient: toBase64Url(sealed.wrapRecipient),
        wrapSender: toBase64Url(sealed.wrapSender),
      },
    ],
  });
  console.log('Brief verschickt');
} else if (command === 'letters-check') {
  const { openLetter } = await import('../../shared/src/crypto/letter.ts');
  const { wrapFormat } = await import('../../shared/src/crypto/hpke.ts');
  const open = async (me: Me, peer: string, signer: Uint8Array): Promise<string | null> => {
    const { letters } = await call<{ letters: Item[] }>('GET', `/api/chats/${peer}/letters`);
    const item = letters[0];
    if (!item) return null;
    if (wrapFormat(fromBase64Url(item.wrap)) !== 'hybrid') throw new Error('Brief ohne X-Wing');
    const result = await openLetter({
      server: {
        letterId: item.id,
        senderId: item.senderId,
        recipientId: item.recipientId,
        sentAt: item.sentAt,
        kind: item.kind,
        parchment: item.parchment,
      },
      role: item.role,
      ownUserId: me.userId,
      ownX25519Secret: me.identity.x25519Secret,
      ownX25519Public: me.identity.x25519Public,
      ownKem: me.kem,
      senderEd25519Publics: [signer],
      ciphertext: fromBase64Url(item.ciphertext),
      wrap: fromBase64Url(item.wrap),
    });
    if (!result.ok || result.text !== LETTER_TEXT)
      throw new Error(`Brief nicht lesbar (${result.ok ? 'Text' : result.reason})`);
    return item.status;
  };
  const firstId = (JSON.parse(fs.readFileSync(STATE, 'utf8')) as { userId: string }).userId;
  const second = await loginAs(SECOND.name, SECOND.password);
  const firstKeys = await call<{ ed25519: string }>('GET', `/api/contacts/${firstId}/keys`);
  const received = await open(second, firstId, fromBase64Url(firstKeys.ed25519));
  if (flag === '--delivered' && received !== 'delivered')
    throw new Error('Brief noch nicht zugestellt');
  const first = await loginAs(name, password);
  const status = await open(first, second.userId, first.identity.ed25519Public);
  console.log(`Absender liest den Brief (${status}); Empfänger: ${received ?? 'noch unterwegs'}`);
} else if (command === 'register') {
  const start = client.startRegistration(password);
  const first = await call<{ reservationId: string; userId: string; registrationResponse: string }>(
    'POST',
    '/api/register/start',
    {
      name,
      altcha: await captcha(),
      registrationRequest: start.request,
    },
  );
  const finish = client.finishRegistration(password, start.state, first.registrationResponse);
  const { keyPackage, account } = await createAccountKeys(first.userId, finish.exportKey);
  await call('POST', '/api/register/finish', {
    reservationId: first.reservationId,
    registrationRecord: finish.record,
    ed25519Public: toBase64Url(account.identity.ed25519Public),
    x25519Public: toBase64Url(account.identity.x25519Public),
    keyPackage,
    home: { lat: 52.52, lon: 13.4 },
  });
  fs.writeFileSync(
    STATE,
    JSON.stringify({
      userId: first.userId,
      ed25519Public: toBase64Url(account.identity.ed25519Public),
    }),
  );
  console.log(`registriert: ${first.userId}`);
} else if (command === 'login') {
  const { start, first } = await loginStart(name, password);
  if (first.status !== 'ok') throw new Error(`login start: ${first.status}`);
  const result = client.finishLogin(password, start.state, first.loginResponse);
  if (!result) throw new Error('falsches Passwort');
  const done = await call<{
    userId: string;
    keyPackage: KeyPackage;
    ed25519Public: string;
    x25519Public: string;
  }>('POST', '/api/login/finish', {
    attemptId: first.attemptId,
    finishLoginRequest: result.finishRequest,
  });
  const unlocked = await unlockAccount(done.userId, done.keyPackage, result.exportKey, {
    ed25519: fromBase64Url(done.ed25519Public),
    x25519: fromBase64Url(done.x25519Public),
  });
  const saved = JSON.parse(fs.readFileSync(STATE, 'utf8')) as {
    userId: string;
    ed25519Public: string;
  };
  if (
    saved.userId !== done.userId ||
    saved.ed25519Public !== toBase64Url(unlocked.identity.ed25519Public)
  ) {
    throw new Error('Schlüssel stimmen nicht mit der Registrierung überein');
  }
  console.log('Anmeldung und Schlüssel ok');
}
