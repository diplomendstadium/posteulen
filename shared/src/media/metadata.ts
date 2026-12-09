/**
 * v2.0.2: finds metadata in a picture (SPEC 2.2, 10.11) – camera, place (GPS), time, author,
 * colour profiles, comments. Works on the bytes alone (server and browser), for JPEG, PNG and
 * WebP. Used to check that a cleaned picture really carries nothing but the image, and to decide
 * whether an imported picture must be cleaned again.
 */

export type ImageFormat = 'jpeg' | 'png' | 'webp';
export type MetadataKind = 'exif' | 'xmp' | 'icc' | 'iptc' | 'text' | 'comment' | 'other';

export interface MetadataReport {
  /** null: none of the three formats (or broken). */
  readonly format: ImageFormat | null;
  /** The kinds of metadata found, each once. */
  readonly found: readonly MetadataKind[];
}

const ascii = (bytes: Uint8Array, from: number, length: number): string =>
  String.fromCharCode(...bytes.subarray(from, from + length));

const startsWith = (bytes: Uint8Array, from: number, text: string): boolean =>
  from + text.length <= bytes.length && ascii(bytes, from, text.length) === text;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** The format by its first bytes. */
export function imageFormat(bytes: Uint8Array): ImageFormat | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return 'jpeg';
  if (bytes.length >= 8 && PNG_SIGNATURE.every((value, index) => bytes[index] === value))
    return 'png';
  if (bytes.length >= 12 && startsWith(bytes, 0, 'RIFF') && startsWith(bytes, 8, 'WEBP'))
    return 'webp';
  return null;
}

function jpeg(bytes: Uint8Array, found: Set<MetadataKind>): void {
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return;
    const marker = bytes[at + 1] ?? 0;
    // Fill bytes, markers without a length (restart, TEM).
    if (marker === 0xff) {
      at++;
      continue;
    }
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      at += 2;
      continue;
    }
    // Start of scan or end of image: the image data follows, no more segments to read.
    if (marker === 0xda || marker === 0xd9) return;
    const length = ((bytes[at + 2] ?? 0) << 8) | (bytes[at + 3] ?? 0);
    if (length < 2) return;
    const payload = at + 4;
    if (marker === 0xe1) {
      if (startsWith(bytes, payload, 'Exif\0')) found.add('exif');
      else if (startsWith(bytes, payload, 'http://ns.adobe.com/xap/1.0/')) found.add('xmp');
      else found.add('other');
    } else if (marker === 0xe2) {
      found.add(startsWith(bytes, payload, 'ICC_PROFILE\0') ? 'icc' : 'other');
    } else if (marker === 0xed) {
      found.add('iptc');
    } else if (marker === 0xfe) {
      found.add('comment');
    } else if (marker >= 0xe3 && marker <= 0xef && marker !== 0xee) {
      // APP3 … APP15 (maker notes and the like); APP0 (JFIF) and APP14 (Adobe colour transform)
      // say nothing about the picture's origin.
      found.add('other');
    }
    at = payload + length - 2;
  }
}

function png(bytes: Uint8Array, found: Set<MetadataKind>): void {
  let at = 8;
  while (at + 8 <= bytes.length) {
    const length =
      (((bytes[at] ?? 0) << 24) |
        ((bytes[at + 1] ?? 0) << 16) |
        ((bytes[at + 2] ?? 0) << 8) |
        (bytes[at + 3] ?? 0)) >>>
      0;
    const type = ascii(bytes, at + 4, 4);
    const data = at + 8;
    if (type === 'IEND') return;
    if (type === 'eXIf') found.add('exif');
    else if (type === 'iCCP') found.add('icc');
    else if (type === 'iTXt')
      found.add(startsWith(bytes, data, 'XML:com.adobe.xmp\0') ? 'xmp' : 'text');
    else if (type === 'tEXt' || type === 'zTXt') found.add('text');
    else if (type === 'tIME') found.add('other');
    at = data + length + 4;
  }
}

function webp(bytes: Uint8Array, found: Set<MetadataKind>): void {
  let at = 12;
  while (at + 8 <= bytes.length) {
    const type = ascii(bytes, at, 4);
    const size =
      ((bytes[at + 4] ?? 0) |
        ((bytes[at + 5] ?? 0) << 8) |
        ((bytes[at + 6] ?? 0) << 16) |
        ((bytes[at + 7] ?? 0) << 24)) >>>
      0;
    if (type === 'EXIF') found.add('exif');
    else if (type === 'XMP ') found.add('xmp');
    else if (type === 'ICCP') found.add('icc');
    at += 8 + size + (size % 2);
  }
}

/** All metadata of a JPEG, PNG or WebP picture. */
export function findMetadata(bytes: Uint8Array): MetadataReport {
  const format = imageFormat(bytes);
  const found = new Set<MetadataKind>();
  if (format === 'jpeg') jpeg(bytes, found);
  else if (format === 'png') png(bytes, found);
  else if (format === 'webp') webp(bytes, found);
  return { format, found: [...found] };
}

/** True if the picture carries anything besides the image itself. */
export function hasMetadata(bytes: Uint8Array): boolean {
  return findMetadata(bytes).found.length > 0;
}
