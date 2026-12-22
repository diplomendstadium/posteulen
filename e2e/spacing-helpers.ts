/**
 * v3.3.1: room between boxes (SPEC 14). Cards, frames and panels stacked on top of each other
 * keep a visible distance – to each other and to the text or form right above or below them.
 * Cards added by an update tended to stick to their neighbour, because every card sets its own
 * distance downwards (PROMPT „Abstände“); this check finds that on every page it is run on.
 */
import { expect, type Page } from '@playwright/test';

/** The least distance in pixels between a box and what stands right above or below it. */
export const MIN_GAP = 12;

/** Every box that touches (or nearly touches) the box above or below it, described. */
export async function crampedBoxes(page: Page, minGap = MIN_GAP): Promise<string[]> {
  return page.evaluate((least) => {
    const visible = (element: Element): boolean => {
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      if (style.position === 'absolute' || style.position === 'fixed') return false;
      const box = element.getBoundingClientRect();
      return box.width >= 2 && box.height >= 2;
    };
    const painted = (color: string): boolean =>
      color !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(color);
    /** A card, or a block with a frame or a shadow of its own (no buttons or form fields). */
    const boxed = (element: Element): boolean => {
      if (!(element instanceof HTMLElement)) return false;
      if (element.matches('button, input, select, textarea, a, label, summary, img, svg, canvas'))
        return false;
      const style = getComputedStyle(element);
      if (!['block', 'flex', 'grid', 'flow-root', 'list-item', 'table'].includes(style.display))
        return false;
      if (element.getBoundingClientRect().height < 32) return false;
      if (element.classList.contains('card')) return true;
      const framed = (['Top', 'Right', 'Bottom', 'Left'] as const).every(
        (side) =>
          parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0 &&
          style.getPropertyValue(`border-${side.toLowerCase()}-style`) !== 'none' &&
          painted(style.getPropertyValue(`border-${side.toLowerCase()}-color`)),
      );
      return framed || style.boxShadow !== 'none';
    };
    const describe = (element: Element): string => {
      const text = (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
      const id = element.getAttribute('data-testid') ?? element.getAttribute('aria-labelledby');
      return `<${element.tagName.toLowerCase()}${id ? ` ${id}` : ''}> „${text}“`;
    };
    /** The visible sibling right before (−1) or after (+1), climbing out of wrappers that add nothing. */
    const neighbour = (element: Element, direction: -1 | 1): Element | null => {
      let current: Element | null = element;
      while (current?.parentElement) {
        const siblings = [...current.parentElement.children].filter(visible);
        const index = siblings.indexOf(current);
        const next = siblings[index + direction];
        if (next) return next;
        const parent: HTMLElement = current.parentElement;
        const own = current.getBoundingClientRect();
        const outer = parent.getBoundingClientRect();
        // Only when the wrapper ends where the box ends (no padding, frame or own margin).
        const edge = direction === -1 ? outer.top - own.top : own.bottom - outer.bottom;
        if (Math.abs(edge) > 1 || boxed(parent) || parent === document.body) return null;
        current = parent;
      }
      return null;
    };
    const problems = new Set<string>();
    for (const element of document.querySelectorAll('body *')) {
      if (!visible(element) || !boxed(element)) continue;
      const box = element.getBoundingClientRect();
      for (const direction of [-1, 1] as const) {
        const other = neighbour(element, direction);
        if (!other) continue;
        const near = other.getBoundingClientRect();
        // Side by side (columns, rows of buttons) is not stacked.
        if (Math.min(box.right, near.right) - Math.max(box.left, near.left) < 8) continue;
        const gap = direction === -1 ? box.top - near.bottom : near.top - box.bottom;
        if (gap < -1) continue; // overlapping or next to each other in a wrapped row
        if (gap < least) {
          const [upper, lower] = direction === -1 ? [other, element] : [element, other];
          problems.add(`${Math.round(gap)}px between ${describe(upper)} and ${describe(lower)}`);
        }
      }
    }
    return [...problems];
  }, minGap);
}

/** Checks the page at several widths (phone to desktop), back at the original size after. */
export async function expectRoomBetweenBoxes(
  page: Page,
  label: string,
  widths: readonly number[] = [390, 1440],
): Promise<void> {
  const original = page.viewportSize();
  const found: string[] = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(150);
    for (const problem of await crampedBoxes(page)) found.push(`${label} ${width}px: ${problem}`);
  }
  if (original) await page.setViewportSize(original);
  expect(found).toEqual([]);
}
