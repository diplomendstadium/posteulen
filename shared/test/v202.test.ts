/**
 * Version 2.0.2: the gift holidays (pure rules) and finding metadata in pictures.
 */
import { describe, expect, it } from 'vitest';
import { giftBlock, type ActivityDay } from '../src/game/gifts.ts';
import {
  easterSunday,
  giftHolidayAt,
  giftHolidayOfDay,
  giftHolidays,
  nextGiftHoliday,
} from '../src/game/holidays.ts';
import { findMetadata, hasMetadata, imageFormat } from '../src/media/metadata.ts';

describe('gift holidays (SPEC 9.1.5)', () => {
  it('Easter Sunday after the Gregorian computus', () => {
    const known: Record<number, string> = {
      1961: '1961-04-02',
      2000: '2000-04-23',
      2008: '2008-03-23',
      2019: '2019-04-21',
      2024: '2024-03-31',
      2025: '2025-04-20',
      2026: '2026-04-05',
      2027: '2027-03-28',
      2038: '2038-04-25',
      2285: '2285-03-22',
    };
    for (const [year, day] of Object.entries(known)) expect(easterSunday(Number(year))).toBe(day);
  });

  it('Good Friday to Easter Sunday and 21 to 24 December, UTC days included', () => {
    expect(giftHolidays(2027)).toEqual([
      {
        kind: 'easter',
        from: '2027-03-26',
        to: '2027-03-28',
        startsAt: Date.UTC(2027, 2, 26),
        endsAt: Date.UTC(2027, 2, 29),
      },
      {
        kind: 'christmas',
        from: '2027-12-21',
        to: '2027-12-24',
        startsAt: Date.UTC(2027, 11, 21),
        endsAt: Date.UTC(2027, 11, 25),
      },
    ]);
    expect(giftHolidayOfDay('2026-12-20')).toBeNull();
    expect(giftHolidayOfDay('2026-12-21')?.kind).toBe('christmas');
    expect(giftHolidayOfDay('2026-12-24')?.kind).toBe('christmas');
    expect(giftHolidayOfDay('2026-12-25')).toBeNull();
    expect(giftHolidayOfDay('2027-03-25')).toBeNull();
    expect(giftHolidayOfDay('2027-03-29')).toBeNull();
    expect(giftHolidayOfDay('kein Tag')).toBeNull();
    expect(giftHolidayAt(Date.UTC(2026, 11, 24, 23, 59, 59))?.kind).toBe('christmas');
    expect(giftHolidayAt(Date.UTC(2026, 11, 25))).toBeNull();
  });

  it('the next holiday', () => {
    expect(nextGiftHoliday(Date.UTC(2026, 11, 9)).from).toBe('2026-12-21');
    expect(nextGiftHoliday(Date.UTC(2026, 11, 21)).from).toBe('2027-03-26');
    expect(nextGiftHoliday(Date.UTC(2027, 0, 1)).kind).toBe('easter');
    expect(nextGiftHoliday(Date.UTC(2027, 2, 27)).kind).toBe('christmas');
  });

  it('a recent gift does not hold back on the holidays – the other conditions do', () => {
    const days = (count: number, today: string): ActivityDay[] =>
      Array.from({ length: count }, (_, index) => ({
        day: new Date(Date.parse(`${today}T00:00:00Z`) - index * 86_400_000)
          .toISOString()
          .slice(0, 10),
        active: true,
        sentHuman: true,
        receivedHuman: true,
      }));
    expect(
      giftBlock({ today: '2026-12-20', lastGiftDay: '2026-12-20', days: days(10, '2026-12-20') }),
    ).toBe('recent_gift');
    expect(
      giftBlock({ today: '2026-12-22', lastGiftDay: '2026-12-21', days: days(10, '2026-12-22') }),
    ).toBeNull();
    expect(
      giftBlock({ today: '2026-12-22', lastGiftDay: '2026-12-21', days: days(3, '2026-12-22') }),
    ).toBe('inactive');
    expect(
      giftBlock({ today: '2026-12-25', lastGiftDay: '2026-12-24', days: days(10, '2026-12-25') }),
    ).toBe('recent_gift');
  });
});

// ── Pictures ────────────────────────────────────────────────────────────────────────────

const bytes = (...parts: (number[] | string | Uint8Array)[]): Uint8Array => {
  const list: number[] = [];
  for (const part of parts) {
    if (typeof part === 'string') for (const char of part) list.push(char.charCodeAt(0));
    else list.push(...part);
  }
  return new Uint8Array(list);
};
const be16 = (n: number) => [(n >> 8) & 0xff, n & 0xff];
const be32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const le32 = (n: number) => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];

/** A JPEG segment: marker and payload (the length counts itself). */
const segment = (marker: number, payload: string | number[]) => {
  const data = typeof payload === 'string' ? [...payload].map((c) => c.charCodeAt(0)) : payload;
  return [0xff, marker, ...be16(data.length + 2), ...data];
};
const SOI = [0xff, 0xd8];
const SOS = [0xff, 0xda, 0, 2];

const chunk = (type: string, payload: string) =>
  bytes(be32(payload.length), type, payload, [0, 0, 0, 0]);
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const riff = (...chunks: Uint8Array[]) => {
  const body = bytes('WEBP', ...chunks);
  return bytes('RIFF', le32(body.length), body);
};
const webpChunk = (type: string, payload: string) =>
  bytes(type, le32(payload.length), payload, payload.length % 2 ? [0] : []);

describe('metadata in pictures (SPEC 2.2, 10.11)', () => {
  it('recognises the three formats', () => {
    expect(imageFormat(bytes(SOI, [0xff]))).toBe('jpeg');
    expect(imageFormat(bytes(PNG))).toBe('png');
    expect(imageFormat(riff())).toBe('webp');
    expect(imageFormat(bytes('GIF89a'))).toBeNull();
    expect(findMetadata(bytes('GIF89a'))).toEqual({ format: null, found: [] });
  });

  it('JPEG: EXIF, XMP, ICC, IPTC, comments and maker segments', () => {
    const clean = bytes(SOI, segment(0xe0, 'JFIF\0'), segment(0xee, 'Adobe'), SOS);
    expect(findMetadata(clean)).toEqual({ format: 'jpeg', found: [] });
    expect(hasMetadata(clean)).toBe(false);
    const full = bytes(
      SOI,
      [0xff], // a fill byte
      segment(0xe0, 'JFIF\0'),
      segment(0xe1, 'Exif\0\0MM'),
      segment(0xe1, 'http://ns.adobe.com/xap/1.0/\0<x/>'),
      segment(0xe1, 'something else'),
      segment(0xe2, 'ICC_PROFILE\0\x01\x01'),
      segment(0xe2, 'FPXR'),
      segment(0xed, 'Photoshop 3.0\0'),
      segment(0xe3, 'Meta'),
      segment(0xfe, 'Kommentar'),
      [0xff, 0xd0], // a marker without length
      SOS,
      segment(0xe1, 'Exif\0\0'), // after the start of scan: image data, not read
    );
    expect(new Set(findMetadata(full).found)).toEqual(
      new Set(['exif', 'xmp', 'other', 'icc', 'iptc', 'comment']),
    );
    expect(hasMetadata(full)).toBe(true);
    // Broken: no marker where one belongs, a length below 2, the end of the image.
    expect(findMetadata(bytes(SOI, [0x00, 0x00, 0x00, 0x00])).found).toEqual([]);
    expect(findMetadata(bytes(SOI, [0xff, 0xe1, 0, 1, 0])).found).toEqual([]);
    expect(findMetadata(bytes(SOI, [0xff, 0xd9, 0, 0])).found).toEqual([]);
  });

  it('PNG: eXIf, iCCP, XMP, text and time', () => {
    const clean = bytes(PNG, chunk('IHDR', '0123456789abc'), chunk('IDAT', 'x'), chunk('IEND', ''));
    expect(findMetadata(clean)).toEqual({ format: 'png', found: [] });
    const full = bytes(
      PNG,
      chunk('IHDR', '0123456789abc'),
      chunk('eXIf', 'MM'),
      chunk('iCCP', 'sRGB\0\0'),
      chunk('iTXt', 'XML:com.adobe.xmp\0\0\0\0\0<x/>'),
      chunk('iTXt', 'Author\0\0\0\0\0Anna'),
      chunk('tEXt', 'Software\0x'),
      chunk('zTXt', 'Comment\0\0x'),
      chunk('tIME', '1234567'),
      chunk('IEND', ''),
      chunk('eXIf', 'after the end'),
    );
    expect(new Set(findMetadata(full).found)).toEqual(
      new Set(['exif', 'icc', 'xmp', 'text', 'other']),
    );
  });

  it('WebP: EXIF, XMP and ICCP chunks (with padding)', () => {
    expect(findMetadata(riff(webpChunk('VP8 ', 'abc')))).toEqual({ format: 'webp', found: [] });
    const full = riff(
      webpChunk('VP8X', '0123456789'),
      webpChunk('ICCP', 'abc'),
      webpChunk('VP8 ', 'abcd'),
      webpChunk('EXIF', 'MM'),
      webpChunk('XMP ', '<x/>'),
    );
    expect(new Set(findMetadata(full).found)).toEqual(new Set(['icc', 'exif', 'xmp']));
  });
});
