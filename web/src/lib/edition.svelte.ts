/**
 * v1.4.2: the kind of this instance (SPEC 16.6). A Tor-only instance has no notifications and
 * shows a pattern of onions instead of the world map behind every page. The server tells it at
 * `/api/edition`; the answer is remembered on the device, so the next visit shows the right
 * background at once. v2.0.1: until the first answer only parchment, neither map nor onions
 * (class `edition-pending` on <html> from index.html; offline the map of the web).
 */
const KEY = 'posteulen.edition';

/**
 * v3.0: `web` – the server confirmed in this visit that the page came over the web address of a
 * web instance (not through Tor); only then is the live view offered (SPEC 8.14).
 */
export const edition = $state({ torOnly: false, web: false });

function show(torOnly: boolean): void {
  edition.torOnly = torOnly;
  document.documentElement.classList.toggle('tor-only', torOnly);
  document.documentElement.classList.remove('edition-pending');
}

export function startEdition(): void {
  try {
    const known = localStorage.getItem(KEY);
    if (known === 'tor-only' || known === 'web') show(known === 'tor-only');
  } catch {
    // Without storage the answer of the server decides a moment later.
  }
  void fetch('/api/edition', { credentials: 'same-origin' })
    .then((response) =>
      response.ok
        ? (response.json() as Promise<{ torOnly?: unknown; viaTor?: unknown }>)
        : Promise.reject(),
    )
    .then((result) => {
      const torOnly = result.torOnly === true;
      show(torOnly);
      edition.web = !torOnly && result.viaTor === false;
      try {
        localStorage.setItem(KEY, torOnly ? 'tor-only' : 'web');
      } catch {
        // Remembered only for this visit.
      }
    })
    // No answer (offline): the remembered kind stays, otherwise the background of the web.
    .catch(() => {
      if (document.documentElement.classList.contains('edition-pending')) show(false);
    });
}
