/**
 * v3.0: fetches one piece of the satellite mosaic straight from the BKG (SPEC 8.14) – only
 * there, without cookies (`credentials: 'omit'`, the service would otherwise set one), without
 * the address of the page (`no-referrer`), without redirects and without keeping it in the
 * browser's cache. The picture is decoded off the page (createImageBitmap) before it is shown.
 */
import { LIVE } from '@posteulen/shared/constants.ts';

/** More than this is not a picture piece of the expected size. */
const MAX_BYTES = 12 * 1024 * 1024;

export async function fetchPicture(url: string, signal: AbortSignal): Promise<ImageBitmap> {
  if (!url.startsWith(`${LIVE.WMS_URL}?`)) throw new Error('live_wrong_host');
  const response = await fetch(url, {
    method: 'GET',
    mode: 'cors',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    redirect: 'error',
    signal,
  });
  // The WMS reports problems as XML with status 200: only pictures count.
  const type = response.headers.get('content-type') ?? '';
  if (!response.ok || !/^image\/(jpeg|png)\b/.test(type)) throw new Error('live_no_picture');
  const blob = await response.blob();
  if (blob.size === 0 || blob.size > MAX_BYTES) throw new Error('live_bad_picture');
  return createImageBitmap(blob);
}
