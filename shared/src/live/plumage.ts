/**
 * v3.0.1: the colours of the owl in the live view (SPEC 8.14) – roughly the plumage of its
 * species as seen from above: `body` (head and body), `wing` (wings and tail, a little darker)
 * and `line` (outline and ear tufts). Shape and wing beats stay the same for every species.
 * Unknown species fall back to the tawny owl.
 */
export interface Plumage {
  readonly body: string;
  readonly wing: string;
  readonly line: string;
}

/** The tawny owl – also for every species without colours of its own. */
const TAWNY: Plumage = { body: '#a0714a', wing: '#7a5232', line: '#3f1f08' };

export const PLUMAGE: Readonly<Record<string, Plumage>> = {
  // Brown and rufous
  waldkauz: TAWNY,
  waldohreule: { body: '#bd8549', wing: '#8f5c2c', line: '#3f240c' },
  maehnenkauz: { body: '#a8693a', wing: '#7e4b25', line: '#3a200c' },
  maskeneule: { body: '#c98048', wing: '#9a582b', line: '#4a2810' },
  haubenkauz: { body: '#7f5337', wing: '#5d3a23', line: '#28160a' },
  brillenkauz: { body: '#5e4232', wing: '#41291b', line: '#1b100a' },
  virginiauhu: { body: '#94775a', wing: '#6b5339', line: '#2e2214' },
  // Buff and sandy
  schleiereule: { body: '#e8c58a', wing: '#cf9d57', line: '#6b4a1f' },
  sumpfohreule: { body: '#d4ad6c', wing: '#a77b44', line: '#4a3416' },
  kanincheneule: { body: '#b38f63', wing: '#8a6a45', line: '#43301b' },
  riesenfischuhu: { body: '#a88e6b', wing: '#7d6649', line: '#352a1c' },
  elfenkauz: { body: '#b0916f', wing: '#856a51', line: '#3a2c1f' },
  // Grey
  bartkauz: { body: '#9d9c95', wing: '#75746d', line: '#33332f' },
  milchuhu: { body: '#c8c1b6', wing: '#9f978b', line: '#4a443d' },
  'suedliche-weissgesichtseule': { body: '#b9b7b1', wing: '#8d8b85', line: '#3a3936' },
  ostkreischeule: { body: '#a49d92', wing: '#7a7469', line: '#35312b' },
  zypernzwergohreule: { body: '#8f8271', wing: '#6b5f51', line: '#302820' },
  // Dark
  sperbereule: { body: '#7d6857', wing: '#54412f', line: '#241a12' },
  riesenkauz: { body: '#6f6152', wing: '#4f4338', line: '#231c16' },
  // Grey-buff with a cinnamon face, and grey-brown with moss-green bands on the wings
  zimtwangenkauz: { body: '#c2b4a1', wing: '#958571', line: '#7a4421' },
  moosohreule: { body: '#8d7d60', wing: '#6a6a3c', line: '#2b2416' },
  // White
  schneeeule: { body: '#f7f5ef', wing: '#e3dfd3', line: '#5c5a52' },
  // Fire
  phoenix: { body: '#e8641f', wing: '#c42d12', line: '#5c1404' },
};

/** The colours for a species (the tawny owl's for anything unknown). */
export function plumageOf(species: string | null | undefined): Plumage {
  return (species ? PLUMAGE[species] : undefined) ?? TAWNY;
}
