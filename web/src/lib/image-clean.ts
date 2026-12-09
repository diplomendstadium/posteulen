/**
 * v2.0.2: cleans a picture in the browser before it is encrypted (SPEC 2.2, 10.11). Letters
 * between people are end-to-end encrypted, so the server never sees their content – pictures
 * that players send (planned for a later version) must therefore lose their metadata here, on
 * the device: the picture is drawn upright onto a canvas, scaled to at most 1,600 px and encoded
 * anew (WebP, or what the browser can write). A canvas carries no EXIF, GPS, XMP, IPTC, colour
 * profile or comment; the bytes are checked once more before they leave this function.
 */
import { IMAGES } from '@posteulen/shared/constants.ts';
import { findMetadata } from '@posteulen/shared/media/metadata.ts';

export type ImageCleanReason = 'unreadable' | 'too_large' | 'metadata';

export class ImageCleanError extends Error {
  readonly reason: ImageCleanReason;
  constructor(reason: ImageCleanReason) {
    super(reason);
    this.reason = reason;
  }
}

/** The size that fits into `max` × `max` without enlarging (pure). */
export function fitInside(
  width: number,
  height: number,
  max: number = IMAGES.MAX_EDGE_PX,
): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

type Canvas2D = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

async function encode(bitmap: ImageBitmap, width: number, height: number): Promise<Blob> {
  const quality = IMAGES.QUALITY / 100;
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d') as Canvas2D | null;
    if (!context) throw new ImageCleanError('unreadable');
    context.drawImage(bitmap, 0, 0, width, height);
    return canvas.convertToBlob({ type: 'image/webp', quality });
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new ImageCleanError('unreadable');
  context.drawImage(bitmap, 0, 0, width, height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new ImageCleanError('unreadable'))),
      'image/webp',
      quality,
    ),
  );
}

/** A picture without any metadata, upright and at most 1,600 px (throws `ImageCleanError`). */
export async function cleanImageInBrowser(file: Blob): Promise<Blob> {
  if (file.size === 0 || file.size > IMAGES.MAX_UPLOAD_BYTES)
    throw new ImageCleanError('too_large');
  let bitmap: ImageBitmap;
  try {
    // "from-image" turns the picture upright by its EXIF orientation before it is dropped.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new ImageCleanError('unreadable');
  }
  try {
    if (bitmap.width * bitmap.height > IMAGES.MAX_INPUT_PIXELS)
      throw new ImageCleanError('too_large');
    const size = fitInside(bitmap.width, bitmap.height);
    const blob = await encode(bitmap, size.width, size.height);
    const report = findMetadata(new Uint8Array(await blob.arrayBuffer()));
    if (report.format === null || report.found.length > 0) throw new ImageCleanError('metadata');
    return blob;
  } finally {
    bitmap.close();
  }
}
