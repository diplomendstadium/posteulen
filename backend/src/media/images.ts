/**
 * v2.0.2: the one place where the server cleans uploaded pictures (SPEC 2.2, 10.11). A picture
 * (JPEG, PNG or WebP) is decoded, turned upright, scaled to at most 1,600 px, encoded anew as
 * WebP and checked afterwards: no EXIF (camera, GPS), XMP, IPTC, colour profile or comment may
 * remain. Used for the pictures of bot letters (upload and import); pictures that players send
 * in a later version are cleaned in the browser before the encryption (`web/src/lib/image-clean.ts`).
 */
import crypto from 'node:crypto';
import sharp from 'sharp';
import { IMAGES } from '@posteulen/shared/constants.ts';
import { findMetadata } from '@posteulen/shared/media/metadata.ts';
import { HttpError } from '../http/errors.ts';

const ALLOWED = new Set(['jpeg', 'png', 'webp']);

export interface CleanImage {
  readonly data: Buffer;
  readonly width: number;
  readonly height: number;
  readonly sha256: string;
}

const sha256 = (data: Uint8Array): string => crypto.createHash('sha256').update(data).digest('hex');

/** Cleans a picture; `400 media_too_large` / `media_invalid` for anything else. */
export async function cleanImage(input: Uint8Array): Promise<CleanImage> {
  if (input.length === 0 || input.length > IMAGES.MAX_UPLOAD_BYTES)
    throw new HttpError(400, 'media_too_large');
  const options = { limitInputPixels: IMAGES.MAX_INPUT_PIXELS, failOn: 'error' as const };
  let format: string | undefined;
  try {
    format = (await sharp(input, options).metadata()).format;
  } catch {
    throw new HttpError(400, 'media_invalid');
  }
  if (!format || !ALLOWED.has(format)) throw new HttpError(400, 'media_invalid');
  let result: { data: Buffer; info: { width: number; height: number } };
  try {
    // Without withMetadata() sharp writes no EXIF, XMP, IPTC or ICC data.
    result = await sharp(input, options)
      .rotate()
      .resize({
        width: IMAGES.MAX_EDGE_PX,
        height: IMAGES.MAX_EDGE_PX,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: IMAGES.QUALITY })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new HttpError(400, 'media_invalid');
  }
  // Checked once more on the bytes: nothing but the image may leave this function.
  const report = findMetadata(result.data);
  if (report.format !== 'webp' || report.found.length > 0)
    throw new HttpError(400, 'media_invalid');
  return {
    data: result.data,
    width: result.info.width,
    height: result.info.height,
    sha256: sha256(result.data),
  };
}

/**
 * A picture that is already clean as stored (WebP without metadata, within the size) stays as it
 * is – so exporting and importing again does not lose quality. Anything else is cleaned.
 */
export async function keepOrClean(input: Uint8Array): Promise<CleanImage> {
  const report = findMetadata(input);
  if (
    report.format === 'webp' &&
    report.found.length === 0 &&
    input.length <= IMAGES.MAX_UPLOAD_BYTES
  ) {
    try {
      const meta = await sharp(input, { limitInputPixels: IMAGES.MAX_INPUT_PIXELS }).metadata();
      const width = meta.width ?? 0;
      const height = meta.height ?? 0;
      if (
        meta.format === 'webp' &&
        width > 0 &&
        height > 0 &&
        width <= IMAGES.MAX_EDGE_PX &&
        height <= IMAGES.MAX_EDGE_PX &&
        !meta.exif &&
        !meta.xmp &&
        !meta.icc &&
        !meta.iptc
      ) {
        const data = Buffer.from(input);
        return { data, width, height, sha256: sha256(data) };
      }
    } catch {
      // Broken: cleaning below refuses it.
    }
  }
  return cleanImage(input);
}
