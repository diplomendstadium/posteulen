/**
 * v3.3.2: is this page of the admin panel or the bots control centre older than the server
 * (SPEC 16.3)? Every answer carries the server's version; when the page comes back into view it
 * asks once. No timer – a page in the background asks nothing (SPEC 11.6).
 */
import { VERSION } from '@posteulen/shared/version.ts';
import { CLIENT_VERSION_HEADER, VERSION_HEADER } from '@posteulen/shared/security/headers.ts';

export const page = $state({ outdated: false });

/** Sent with every request: the server refuses outdated pages with `409 client_outdated`. */
export const versionHeaders: Readonly<Record<string, string>> = {
  [CLIENT_VERSION_HEADER]: VERSION,
};

export function noteVersion(response: Pick<Response, 'headers'>): void {
  const server = response.headers.get(VERSION_HEADER);
  if (server !== null) page.outdated = server !== VERSION;
}

/** Asks the server for its version; offline changes nothing. */
export async function checkVersion(): Promise<boolean> {
  try {
    noteVersion(await fetch('/api/version', { cache: 'no-store', credentials: 'same-origin' }));
  } catch {
    // Offline: the next answer or the next return to the page tells.
  }
  return page.outdated;
}

/** Asks again whenever the page becomes visible; returns the function that stops it. */
export function watchVersion(): () => void {
  const visible = (): void => {
    if (document.visibilityState === 'visible') void checkVersion();
  };
  document.addEventListener('visibilitychange', visible);
  return () => document.removeEventListener('visibilitychange', visible);
}
