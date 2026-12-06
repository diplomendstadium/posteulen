/**
 * v2.0.1: keeps the bottom bar at the lower edge of the screen (SPEC 8.3, 14). On iPads with
 * iPadOS 16 Safari sometimes leaves elements with `position: fixed` where the top of the
 * on-screen keyboard was once it has closed (WebKit bug 254861) – the bar then hangs about a
 * third of the screen too high while scrolling. The watcher compares the natural position of the
 * bar with the bottom of the visible area (`visualViewport`) and moves it back by the
 * difference. Nothing happens while a text field has the focus (the keyboard covers the bar on
 * purpose), while the page is zoomed, or for small differences (toolbars of the browser that
 * slide in and out).
 */

/** Differences up to this many CSS pixels are left alone (browser toolbars). */
export const BAR_TOLERANCE_PX = 40;

export interface BarSituation {
  /** Bottom edge of the bar without any correction (client coordinates). */
  readonly barBottom: number;
  /** Bottom edge of the visible area in the same coordinates (offsetTop + height). */
  readonly viewportBottom: number;
  /** Pinch zoom of the visual viewport (1 = not zoomed). */
  readonly scale: number;
  /** A text field has the focus (the on-screen keyboard may be open). */
  readonly typing: boolean;
}

/** How far the bar must move down (positive) or up (negative); 0 = it is where it belongs. */
export function barCorrection(situation: BarSituation): number {
  if (situation.typing || Math.abs(situation.scale - 1) > 0.01) return 0;
  const gap = situation.viewportBottom - situation.barBottom;
  return Math.abs(gap) > BAR_TOLERANCE_PX ? Math.round(gap) : 0;
}

/** Text fields that open the on-screen keyboard. */
export function isTyping(element: Element | null): boolean {
  if (!element) return false;
  if (element instanceof HTMLTextAreaElement) return true;
  if (element instanceof HTMLInputElement)
    return !['button', 'checkbox', 'radio', 'submit', 'reset', 'range', 'color', 'file'].includes(
      element.type,
    );
  return element instanceof HTMLElement && element.isContentEditable;
}

/**
 * Watches the bar until the returned function is called. Checks once per frame at most, only on
 * scrolling and on changes of the visible area – never in the background.
 */
export function watchBottomBar(bar: HTMLElement, win: Window = window): () => void {
  const viewport = win.visualViewport;
  if (!viewport) return () => undefined;
  let offset = 0;
  let frame = 0;
  const check = (): void => {
    frame = 0;
    const rect = bar.getBoundingClientRect();
    const correction = barCorrection({
      barBottom: rect.bottom - offset,
      viewportBottom: viewport.offsetTop + viewport.height,
      scale: viewport.scale,
      typing: isTyping(win.document.activeElement),
    });
    if (correction === offset) return;
    offset = correction;
    // CSSOM, not an inline style attribute (CSP, SPEC 6).
    bar.style.transform = offset === 0 ? '' : `translateY(${offset}px)`;
  };
  const schedule = (): void => {
    if (frame === 0) frame = win.requestAnimationFrame(check);
  };
  viewport.addEventListener('resize', schedule);
  viewport.addEventListener('scroll', schedule);
  win.addEventListener('scroll', schedule, { passive: true });
  win.addEventListener('focusout', schedule);
  return () => {
    viewport.removeEventListener('resize', schedule);
    viewport.removeEventListener('scroll', schedule);
    win.removeEventListener('scroll', schedule);
    win.removeEventListener('focusout', schedule);
    if (frame !== 0) win.cancelAnimationFrame(frame);
    bar.style.transform = '';
  };
}
