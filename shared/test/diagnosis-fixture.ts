/** v3.3.0: a complete, valid error report for tests (SPEC 8.4.3). */
import type { DiagnosisData } from '../src/diagnosis.ts';
import { VERSION } from '../src/version.ts';

const KEYS = {
  vaultLoaded: true,
  vaultSynced: true,
  ownKeys: 'available',
  contactKeys: 'available',
  pendingSync: 'none',
} as const;

export function sampleReport(
  role: 'sender' | 'recipient' = 'recipient',
  at = 1_798_000_020_000 - (1_798_000_020_000 % 60_000),
): DiagnosisData {
  return {
    format: 1,
    versions: { app: VERSION, serviceWorker: 'current', cache: 'current' },
    device: {
      browser: 'firefox',
      browserVersion: 146,
      system: 'linux',
      systemVersion: null,
      deviceClass: 'desktop',
      mode: 'browser',
      network: 'online',
    },
    letter: { role, kind: 'letter', status: 'delivered', read: false, openedBefore: 'unknown' },
    error: { code: 'signature', cause: 'signature', step: 'signature', at },
    retry: { at, sync: 'ok', fetch: 'ok', result: 'signature', cause: 'signature' },
    before: { ...KEYS, contactKeys: role === 'sender' ? 'not_needed' : 'available' },
    after: { ...KEYS, contactKeys: role === 'sender' ? 'not_needed' : 'available' },
    storage: {
      indexedDb: 'yes',
      localStorage: 'yes',
      serviceWorker: 'yes',
      webCrypto: 'yes',
      webAssembly: 'yes',
      persistent: 'unknown',
      error: 'none',
    },
    protocol: { letterFormat: 2, vaultFormat: 1 },
  };
}
