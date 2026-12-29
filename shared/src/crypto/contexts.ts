/** Domain-separation strings (SPEC Anhang L.2). Never change existing values. */
export const CONTEXTS = {
  MASTER_KEY_WRAP: 'PostEulen/master-key-wrap/v1',
  IDENTITY_KEYS: 'PostEulen/identity-keys/v1',
  CONTACT_VAULT: 'PostEulen/contact-vault/v1',
  LETTER: 'PostEulen/letter/v1',
  LETTER_SIG: 'PostEulen/letter-sig/v1',
  LETTER_AD: 'PostEulen/letter-ad/v1',
  LETTER_KEY: 'PostEulen/letter-key/v1',
  SAFETY_NUMBER: 'PostEulen/safety-number/v1',
  AD_MASTER_KEY: 'PostEulen/ad/master-key/v1',
  AD_IDENTITY_KEYS: 'PostEulen/ad/identity-keys/v1',
  AD_VAULT: 'PostEulen/ad/vault/v1',
  AD_REQUEST_LABEL: 'PostEulen/ad/request-label/v1',
  /** v3.1.0: a letter draft of one conversation (SPEC 8.4). */
  AD_DRAFT: 'PostEulen/ad/draft/v1',
  /** v3.3.5: quantum-safe letter keys (SPEC 5.12): wrapping, seed, signature and fingerprint. */
  LETTER_KEY_HYBRID: 'PostEulen/letter-key/v2',
  KEM_SEED: 'PostEulen/kem-seed/v1',
  KEM_KEY_SIG: 'PostEulen/kem-key-sig/v1',
  KEM_KEY_ID: 'PostEulen/kem-key-id/v1',
} as const;

/** Server-side derivations from the root secret (SPEC Anhang L.2). */
export const SERVER_CONTEXTS = {
  OPENAI_KEY: 'PostEulen/server/openai-key/v1',
  /** v3.3.0: the API key of OpenRouter (SPEC 10.5). */
  OPENROUTER_KEY: 'PostEulen/server/openrouter-key/v1',
  /** v3.3.0: the pseudonymous case ID of an error report (SPEC 13 item 7). */
  DIAGNOSIS_CASE: 'PostEulen/server/diagnosis-case/v1',
  NAME_LOCK: 'PostEulen/server/name-lock/v1',
  CONTACT_REQUEST: 'PostEulen/server/contact-request/v1',
  LOAN_NAME: 'PostEulen/server/loan-name/v1',
  FAKE_CREDENTIAL: 'PostEulen/server/fake-credential/v1',
  INVITE: 'PostEulen/server/invite/v1',
  ALTCHA: 'PostEulen/server/altcha/v1',
  BACKUP_CHECK: 'PostEulen/server/backup-check/v1',
  /** v0.7: vouchers (stored as HMAC, like invitation codes). */
  VOUCHER: 'PostEulen/server/voucher/v1',
  /** v1.1: the Christmas parchment of a conversation (8.4). */
  CHRISTMAS_PAPER: 'PostEulen/server/christmas-paper/v1',
  /** v1.4.3: TOTP secrets (encrypted) and backup codes (HMAC) of the second factor (SPEC 5.11). */
  TWO_FACTOR: 'PostEulen/server/two-factor/v1',
  TWO_FACTOR_BACKUP: 'PostEulen/server/two-factor-backup/v1',
} as const;
