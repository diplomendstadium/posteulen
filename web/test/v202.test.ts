/** Version 2.0.2: the size a picture is scaled to before it is encrypted (SPEC 10.11). */
import { describe, expect, it } from 'vitest';
import { fitInside } from '../src/lib/image-clean.ts';

describe('pictures cleaned in the browser (v2.0.2)', () => {
  it('fit into 1,600 px without being enlarged', () => {
    expect(fitInside(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitInside(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(fitInside(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitInside(10_000, 1)).toEqual({ width: 1600, height: 1 });
    expect(fitInside(0, 10)).toEqual({ width: 0, height: 0 });
    expect(fitInside(100, 50, 10)).toEqual({ width: 10, height: 5 });
  });
});
