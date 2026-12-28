/**
 * The integrations strip: a label, and a row of platform marks that scrolls.
 *
 * SEAMLESS BY DUPLICATION. The track holds the list twice and animates from 0
 * to -50%, so the moment it would run out it is already showing the copy and
 * the reset is invisible. The second copy is `aria-hidden`, because a screen
 * reader announcing every platform twice is worse than one that announces a
 * static list.
 *
 * MOTION IS A PREFERENCE, NOT A DECISION. Under `prefers-reduced-motion` the
 * animation never starts and the track becomes an ordinary scrollable row —
 * still usable, still complete, just still. Hovering pauses it for the same
 * reason the banner scroller does: something moving under a cursor that is
 * trying to read it is an irritation, not a feature.
 *
 * AND THERE IS A BUTTON, BECAUSE HOVER IS NOT A MECHANISM.
 *
 * This moves by itself, runs well past five seconds and sits beside other
 * content, so WCAG 2.2.2 (Level A) wants a way to stop it. There were two
 * here and neither counted: `:hover` reaches nobody without a pointer, and
 * the `:focus-within` beside it could never fire, because the strip renders
 * nothing focusable to be within. A system preference is not a mechanism in
 * the content either — and somebody who wants THIS still does not
 * necessarily want every animation on their machine off.
 *
 * The button is hidden when the preference already stopped it, since a
 * pause control over something that is not moving is a control that lies.
 */

import { el } from './ui.js';

export function logoStrip({ label, items, seconds = 34 }) {
  /*
   * One row, rendered twice. Built from the same function so the two halves can
   * never drift — a duplicate that differs by one item makes the loop jump.
   */
  const row = (hidden) =>
    el(
      'ul.strip-row',
      { 'aria-hidden': hidden ? 'true' : null },
      items.map((item) =>
        el('li.strip-item', [
          el('img', {
            src: item.src,
            // Placeholder marks today; the alt is the platform's name either way.
            alt: '',
            width: 50,
            height: 50,
            loading: 'lazy',
            decoding: 'async',
          }),
          el('span.strip-name', item.name),
          item.soon ? el('span.badge.soon', 'Coming soon') : null,
        ]),
      ),
    );

  const track = el('div.strip-track', { style: `--strip-seconds:${seconds}s` }, [row(false), row(true)]);
  const viewport = el('div.strip-viewport', [track]);

  const toggle = el('button.strip-pause', {
    type: 'button',
    'aria-pressed': 'false',
    /* The label says what pressing it DOES, and changes when the state
     * does — "Pause" on a stopped marquee is a button describing the past. */
    'aria-label': 'Pause the scrolling list of integrations',
  }, 'Pause');

  toggle.onclick = () => {
    const paused = viewport.toggleAttribute('data-paused');
    toggle.setAttribute('aria-pressed', paused ? 'true' : 'false');
    toggle.textContent = paused ? 'Play' : 'Pause';
    toggle.setAttribute('aria-label', paused
      ? 'Start the scrolling list of integrations'
      : 'Pause the scrolling list of integrations');
  };

  return el('section.strip-band', { 'aria-label': label }, [
    el('div.wrap', [
      el('div.strip-inner', [
        el('p.strip-label', label),
        viewport,
        toggle,
      ]),
    ]),
  ]);
}
