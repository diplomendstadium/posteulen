/**
 * Version 2.0.1 (web app): the bottom bar stays at the lower edge on iPadOS 16 (SPEC 8.3) and
 * the naming dialog asks for the owl just bought or swapped (SPEC 8.5, 9.2.3).
 */
import { describe, expect, it, vi } from 'vitest';

// owls.ts sends through the API and seals letters – neither is needed here.
vi.mock('../src/lib/api.ts', () => ({ api: vi.fn() }));
vi.mock('../src/lib/letters.ts', () => ({ sealFor: vi.fn() }));

const { BAR_TOLERANCE_PX, barCorrection } = await import('../src/lib/bottom-bar.ts');
const { askNameFor, takeNameFirst, toName } = await import('../src/lib/owls.ts');

describe('the bottom bar (SPEC 8.3)', () => {
  const where = { barBottom: 1000, viewportBottom: 1000, scale: 1, typing: false };

  it('stays where it is when it sits at the bottom or the toolbars move a little', () => {
    expect(barCorrection(where)).toBe(0);
    expect(barCorrection({ ...where, viewportBottom: 1000 + BAR_TOLERANCE_PX })).toBe(0);
    expect(barCorrection({ ...where, viewportBottom: 1000 - BAR_TOLERANCE_PX })).toBe(0);
  });

  it('goes back down when it hangs a third of the screen too high', () => {
    expect(barCorrection({ ...where, barBottom: 680.4 })).toBe(320);
    expect(barCorrection({ ...where, barBottom: 1200 })).toBe(-200);
  });

  it('is left alone while typing or zoomed', () => {
    expect(barCorrection({ ...where, barBottom: 600, typing: true })).toBe(0);
    expect(barCorrection({ ...where, barBottom: 600, scale: 1.5 })).toBe(0);
  });
});

describe('the naming dialog (SPEC 8.5, 9.2.3)', () => {
  const owls = [
    { id: 'tausch', name: null },
    { id: 'kauz', name: 'Kauz' },
    { id: 'gekauft', name: null },
  ];

  it('asks for the owl just bought, not another one still waiting for its name', () => {
    askNameFor('gekauft');
    const first = takeNameFirst();
    expect(toName(owls, first)?.id).toBe('gekauft');
    // Taken once: the next visit asks in list order.
    expect(takeNameFirst()).toBeNull();
    expect(toName(owls, null)?.id).toBe('tausch');
  });

  it('falls back to the first unnamed owl when the wanted one has its name already', () => {
    expect(toName(owls, 'kauz')?.id).toBe('tausch');
    expect(toName([{ id: 'kauz', name: 'Kauz' }], 'kauz')).toBeUndefined();
  });
});
