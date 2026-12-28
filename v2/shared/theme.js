/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  THEME — light, dark, or whatever the machine says.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * THREE STATES, NOT TWO. A two-way toggle has to pick a side the first time
 * somebody loads the page, and whichever it picks is wrong for half of them.
 * "System" is the honest default: the person already told their computer,
 * and asking them a second question they have answered once is rude. The
 * other two exist because the people who want to override do so deliberately
 * and expect it to stick.
 *
 * THE VALUE IS WRITTEN IN THE DOCUMENT, NOT IN A CLASS. `color-scheme` is
 * what makes the native things — scrollbars, the caret, a date picker, a
 * `<select>` popup — come up dark, and no class can reach those. tokens.css
 * maps `[data-theme]` onto `color-scheme`; this file only decides what to
 * put in the attribute.
 *
 * ─── THE FLASH ─────────────────────────────────────────────────────────────
 *
 * This module is an ES module, which means `defer`, which means it runs
 * AFTER the first paint. A stored "dark" applied here would show one white
 * frame on every single navigation. So the actual apply is a four-line
 * synchronous script in the <head> of every page — see `bootstrap` below,
 * which is the exact text those pages carry — and this module only takes
 * over afterwards for reading, writing and drawing the control.
 */

import { el } from './ui.js';
import { icon } from './icons.js';

const KEY = 'wh.theme';
const MODES = ['light', 'system', 'dark'];

/*
 * The head script, kept here beside the module that depends on it so the two
 * cannot drift. If this string changes, re-run tools/bootstrap.mjs, which
 * writes it into every page and fails if a page is missing it.
 */
export const bootstrap =
  `<script>try{var t=localStorage.getItem('${KEY}');`
  + `if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}</script>`;

export function getTheme() {
  try {
    const t = localStorage.getItem(KEY);
    return MODES.includes(t) ? t : 'system';
  } catch {
    /* Private browsing and a blocked third-party context both throw on read.
     * Neither is a reason to fail to draw a page, and "system" is the right
     * answer when we cannot remember what we were told. */
    return 'system';
  }
}

/*
 * AND THE BROWSER'S OWN CHROME IS TOLD TOO.
 *
 * On a phone the address bar and the status bar take their colour from
 * `<meta name="theme-color">`, and with no such tag they stay white — so a
 * page in dark mode sat under a white bar with a hairline where the two
 * met. The marketing pages are the ones people open on a phone, which is
 * exactly where this showed.
 *
 * IT IS SET FROM THE RESOLVED PAGE COLOUR RATHER THAN DECLARED TWICE. The
 * obvious shape is a pair of static tags with `media="(prefers-color-
 * scheme: ...)"`, and it is wrong here: this product lets somebody force
 * light or dark against what their machine says, and a media query cannot
 * see that override. Reading `--bg` back off the document gets the colour
 * that is actually painted, whichever of the three modes produced it.
 */
function paintBrowserChrome() {
  let tag = document.querySelector('meta[name="theme-color"]');
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute('name', 'theme-color');
    document.head.appendChild(tag);
  }
  /*
   * THE PAINTED COLOUR, NOT THE TOKEN. Reading `--bg` back off the document
   * hands you the string `light-dark(#f7f7f7, #161717)` — custom properties
   * substitute, they do not resolve, and `light-dark()` is decided later.
   * Writing that into the tag sets an invalid colour and the bar stays
   * white, which is the bug this was added to fix, shipped quietly. The
   * body's computed `background-color` is the same declaration after the
   * browser has picked a side, and comes back as plain `rgb(...)`.
   */
  const painted = getComputedStyle(document.body).backgroundColor;
  if (painted && painted !== 'transparent' && !painted.startsWith('rgba(0, 0, 0, 0')) {
    tag.setAttribute('content', painted);
  }
}

/**
 * Keep the browser's own chrome in step with the page, for as long as it is
 * open. Called by both shells — the portal's and the public site's — because
 * a marketing page is the one somebody opens on a phone, and it never loaded
 * this module at all until it did so for this.
 */
let watchingSystem = false;
export function followBrowserChrome() {
  paintBrowserChrome();
  /* Called by every shell, and a page has exactly one — but signing in swaps
     one shell for another inside the same document, so this guards against
     stacking a second listener that would repaint the same tag twice. */
  if (watchingSystem) return;
  watchingSystem = true;
  window.matchMedia('(prefers-color-scheme: dark)')
    .addEventListener('change', () => { if (getTheme() === 'system') paintBrowserChrome(); });
}

export function setTheme(mode) {
  const next = MODES.includes(mode) ? mode : 'system';
  if (next === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = next;
  try {
    if (next === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch { /* see getTheme — a preference we cannot store is still applied */ }
  paintBrowserChrome();
  /* Anything that drew itself from the theme — a chart that picked its own
   * colours in JS, a canvas — listens for this rather than polling. */
  window.dispatchEvent(new CustomEvent('themechange', { detail: { mode: next } }));
  return next;
}


const LABEL = { light: 'Light', system: 'Match my system', dark: 'Dark' };
const MARK = { light: 'sun', system: 'monitor', dark: 'moon' };

/*
 * A RADIO GROUP, NOT A SWITCH. Three mutually exclusive states with one
 * chosen is the definition of a radio group, and spelling it that way is
 * what makes the arrow keys work and what makes a screen reader say
 * "Light, radio button, 1 of 3" instead of reading three unrelated buttons.
 *
 * The icons are not the label. Each segment carries its word for a screen
 * reader and a tooltip for everybody else, because a sun and a monitor are
 * only obvious once you already know what the control does.
 */
export function themeControl() {
  const current = getTheme();
  const buttons = MODES.map((mode) => {
    const b = el('button.themeseg', {
      type: 'button',
      role: 'radio',
      'aria-checked': String(mode === current),
      'aria-label': LABEL[mode],
      title: LABEL[mode],
      tabindex: mode === current ? '0' : '-1',
    }, [icon(MARK[mode], { size: 14 })]);
    b.dataset.mode = mode;
    return b;
  });

  const group = el('div.themeseg-group', {
    role: 'radiogroup',
    'aria-label': 'Colour theme',
  }, buttons);

  function choose(mode, focus) {
    setTheme(mode);
    buttons.forEach((b) => {
      const on = b.dataset.mode === mode;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
  }

  buttons.forEach((b) => { b.onclick = () => choose(b.dataset.mode, false); });

  /* Left/right moves AND selects, which is what a radio group does — the
   * alternative, moving focus without selecting, needs a second keystroke
   * nobody expects to have to make. */
  group.onkeydown = (e) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const at = MODES.indexOf(getTheme());
    choose(MODES[(at + step + MODES.length) % MODES.length], true);
  };

  return group;
}
