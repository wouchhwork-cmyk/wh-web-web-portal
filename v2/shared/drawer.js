/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  THE SIDEBAR DRAWER — the nav on a screen too narrow to hold it.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Below 860px the sidebar leaves the layout and becomes a drawer. The CSS
 * for that has existed for a while and nothing opened it, which meant every
 * screen under 860px wide — a phone, a narrow window, a split screen — had
 * no navigation at all. Not a degraded nav: none. You could reach the inbox
 * only by already being on a page that linked to it.
 *
 * WHAT A DRAWER OWES THE PERSON USING IT, and all four are easy to leave out:
 *
 *   it closes on Escape, because every layer in this product does;
 *   it closes when the scrim is clicked, because that is what a scrim is for;
 *   it closes when a link inside it is followed, or the next page opens with
 *     a drawer over it that nobody asked for;
 *   it puts focus in the drawer when it opens and back on the button when it
 *     closes, so somebody on a keyboard is not left pointing at a sidebar
 *     that is no longer there.
 *
 * It does NOT trap focus. A `<dialog>` would give that for free, but making
 * the sidebar a dialog on narrow screens and a plain `<aside>` on wide ones
 * means two different elements with two different accessibility trees, and
 * the hard part of that is never the open state.
 */

import { el, attach } from './ui.js';
import { icon } from './icons.js';

export function drawer(side) {
  const scrim = el('div.side-scrim');
  scrim.dataset.open = '0';
  /* Attached on first open, not here — see `attach` in ui.js. The shell
   * replaces the body's children after this function returns. */

  const toggle = el('button.side-toggle.ghost.icon-only', {
    type: 'button',
    'aria-label': 'Menu',
    'aria-expanded': 'false',
    'aria-controls': 'side-nav',
  }, [icon('menu', { size: 18 })]);

  side.id = 'side-nav';

  function set(open) {
    attach(scrim);
    side.dataset.open = open ? '1' : '0';
    scrim.dataset.open = open ? '1' : '0';
    toggle.setAttribute('aria-expanded', String(open));
    /*
     * The page behind the drawer must not scroll under it. Without this, a
     * flick aimed at the nav scrolls the article behind it and the drawer
     * sits still over content that has moved, which reads as the whole page
     * being broken rather than as a missed target.
     */
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (open) side.querySelector('a')?.focus();
    else if (document.activeElement && side.contains(document.activeElement)) toggle.focus();
  }

  toggle.onclick = () => set(side.dataset.open !== '1');
  scrim.onclick = () => set(false);
  side.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && side.dataset.open === '1') set(false);
  });
  /*
   * Dragging the window back out to a wide layout while the drawer is open
   * leaves `overflow: hidden` on a page that is no longer covered — the
   * sidebar is back in the flow and the article cannot be scrolled. The
   * media query is read here rather than hardcoded so there is one copy of
   * the number, in shell.css, where the layout it describes lives.
   */
  const wide = window.matchMedia('(min-width: 861px)');
  wide.addEventListener('change', (e) => { if (e.matches) set(false); });

  set(false);
  return toggle;
}
