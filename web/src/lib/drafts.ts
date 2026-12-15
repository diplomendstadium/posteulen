/**
 * v3.1.0: letter drafts in the browser (SPEC 8.4) – one per conversation, encrypted with the
 * vault key before it leaves the device (`shared/src/crypto/draft.ts`). Every operation belongs
 * to the account context it started in (SPEC 5.5): a draft of an earlier account is never shown,
 * stored or deleted.
 */
import type { LetterDraft } from '@posteulen/shared/crypto/draft.ts';
import { api } from './api.ts';
import { account } from './auth.svelte.ts';
import { isCurrent, type AccountContext } from './context.ts';

export type { LetterDraft } from '@posteulen/shared/crypto/draft.ts';

const draftCrypto = () => import('@posteulen/shared/crypto/draft.ts');

function keysOf(context: AccountContext): { userId: string; vaultKey: Uint8Array } | null {
  const keys = account.keys;
  if (!keys || keys.userId !== context.accountId || !isCurrent(context)) return null;
  return { userId: keys.userId, vaultKey: keys.vaultKey };
}

/** The draft of this conversation, or null (none, or not readable with this account's key). */
export async function loadDraft(
  context: AccountContext,
  peerId: string,
): Promise<{ draft: LetterDraft; savedAt: number } | null> {
  const { draft } = await api<{ draft: { blob: string; savedAt: number } | null }>(
    'GET',
    `/api/drafts/${peerId}`,
    undefined,
    { context },
  );
  const keys = keysOf(context);
  if (!draft || !keys) return null;
  const opened = await (
    await draftCrypto()
  ).openDraft(keys.vaultKey, keys.userId, peerId, draft.blob);
  if (!opened || !isCurrent(context)) return null;
  return { draft: opened, savedAt: draft.savedAt };
}

/** Stores the draft of this conversation – it replaces the one before. */
export async function saveDraft(
  context: AccountContext,
  peerId: string,
  draft: LetterDraft,
): Promise<number> {
  const keys = keysOf(context);
  if (!keys) throw new Error('no_keys');
  const blob = await (await draftCrypto()).sealDraft(keys.vaultKey, keys.userId, peerId, draft);
  if (!isCurrent(context)) throw new Error('context_ended');
  const { savedAt } = await api<{ savedAt: number }>(
    'PUT',
    `/api/drafts/${peerId}`,
    { blob },
    { context },
  );
  return savedAt;
}

/** Sent (or thrown away): the draft goes. */
export async function deleteDraft(context: AccountContext, peerId: string): Promise<void> {
  if (!isCurrent(context)) return;
  await api('DELETE', `/api/drafts/${peerId}`, undefined, { context });
}
