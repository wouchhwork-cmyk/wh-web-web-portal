/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  THE COMMAND BAR — ⌘K, and the only control in the product that is faster
 *  than knowing where things are.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * WHY THIS AND NOT A SEARCH FIELD.
 *
 * A search field in the top bar answers one question: "find me the thing
 * with these words in it." Twenty-four of the twenty-six places somebody
 * wants to get to in this product are SCREENS, not records, and a search
 * field is a bad way to reach a screen — you have to know the name of the
 * thing you want before you can type it, and then it gives you a result page
 * you have to click through. ⌘K goes straight there on Enter.
 *
 * IT ONLY EVER OFFERS WHAT THE PERSON CAN ALREADY REACH, and it does not
 * decide that for itself. The shell has already filtered the nav down to
 * what this person's permissions and this business's features allow, and it
 * hands that same array in. Re-running the gate here would be a second
 * implementation of the access rules — and the second one is the one that
 * rots, quietly, the first time a permission is added. The palette cannot
 * become a laxer route into a screen because it has never been told that
 * the screen exists.
 *
 * THE MATCH IS A SUBSEQUENCE, NOT A SUBSTRING. "sm" finds "Story mentions"
 * and "cnacct" finds "Connected accounts" — the way people actually type
 * into one of these, which is first letters and then whatever they remember.
 * A substring match makes somebody type "mentions" in full to find a screen
 * they could have reached in two keys.
 */

import { el, mount, attach } from './ui.js';
import { icon } from './icons.js';

/*
 * The one shortcut, and it is not configurable. ⌘K on a Mac, Ctrl+K
 * everywhere else, which is what every product that has one of these uses —
 * a command bar on a key combination nobody expects is a command bar nobody
 * finds.
 */
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const CHORD = MAC ? '⌘K' : 'Ctrl K';

/**
 * Score a candidate against what has been typed.
 *
 * Returns null for no match, and otherwise a number where LOWER IS BETTER.
 * The two things that make the ordering feel right rather than merely
 * correct: a run of adjacent letters beats the same letters scattered, and a
 * match that starts at the beginning of a word beats one starting mid-word.
 * Without the second, typing "to" puts "Partnerships" (parTnership…) above
 * "Today", and the list looks broken even though every row does contain the
 * letters.
 */
export function score(text, query) {
  if (!query) return 0;
  const hay = text.toLowerCase();
  const needle = query.toLowerCase().replace(/\s+/g, '');
  let at = 0;
  let total = 0;
  let last = -2;
  for (const ch of needle) {
    const found = hay.indexOf(ch, at);
    if (found < 0) return null;
    const starts = found === 0 || /[\s\-/·]/.test(hay[found - 1]);
    total += found === last + 1 ? 0 : starts ? 1 : 3 + (found - at);
    last = found;
    at = found + 1;
  }
  /* A short label that matched is a better answer than a long one that
   * matched the same way — "Team" over "Assistant defaults" for "tea". */
  return total + hay.length / 100;
}

/*
 * Things that are not screens. Kept deliberately short: a command bar that
 * lists every action in the product is a menu with a text field on it, and
 * the reason this one is fast is that there are thirty things in it.
 */
function extras(portal) {
  return portal === 'staff' ? [] : [
    { href: 'app/inbox.html?lane=needs-you', text: 'Needs you', icon: 'inbox', group: 'Jump to' },
    { href: 'app/inbox.html?lane=complaints', text: 'Complaints', icon: 'inbox', group: 'Jump to' },
    { href: 'app/starred.html', text: 'What I starred', icon: 'star', group: 'Jump to' },
    { href: 'app/help.html', text: 'Help', icon: 'circle-help', group: 'Jump to' },
  ];
}

/*
 * An extra is offered only if the screen behind it is already in the nav —
 * "Complaints" is a lane of the inbox, and somebody who cannot see the inbox
 * must not be handed a link into one of its lanes. Help is the exception:
 * it is not a nav row in either portal and everybody can read it.
 */
function destinations(portal, navItems) {
  const nav = navItems.map((item) => ({ ...item, group: 'Go to' }));
  const reachable = new Set(nav.map((n) => n.href.split('?')[0]));
  return [
    ...nav,
    ...extras(portal).filter((item) => item.href.endsWith('help.html')
      || reachable.has(item.href.split('?')[0])),
  ];
}

/**
 * Build the bar once per page and return the opener.
 *
 * The dialog is created up front and kept in the document rather than built
 * on the first ⌘K: a palette that has to be constructed before it can be
 * shown has a frame of nothing in it, and that frame is the whole impression
 * somebody forms of how fast the product is.
 */
export function commandBar({ portal, navItems }) {
  const items = destinations(portal, navItems);

  const input = el('input.cmd-input', {
    type: 'text',
    placeholder: 'Where to?',
    'aria-label': 'Search screens and actions',
    'aria-controls': 'cmd-results',
    autocomplete: 'off',
    spellcheck: 'false',
  });

  const results = el('div.cmd-results', { id: 'cmd-results', role: 'listbox' });
  const dialog = el('dialog.cmd', [
    el('div.cmd-field', [icon('search', { size: 16, cls: 'cmd-mark' }), input]),
    results,
    el('div.cmd-foot', [
      el('span', [el('kbd', '↑'), el('kbd', '↓'), ' to move']),
      el('span', [el('kbd', '↵'), ' to open']),
      el('span', [el('kbd', 'esc'), ' to close']),
    ]),
  ]);
  /* NOT appended here — see `attach` in ui.js. The shell replaces the body's
   * children after this runs, so anything put there now is gone by the time
   * anybody presses ⌘K. */

  let shown = [];
  let at = 0;

  function draw() {
    const query = input.value.trim();
    shown = items
      .map((item) => ({ item, s: score(item.text, query) }))
      .filter((r) => r.s !== null)
      .sort((a, b) => a.s - b.s)
      .slice(0, 12)
      .map((r) => r.item);
    at = 0;

    if (!shown.length) {
      /*
       * THE EMPTY STATE NAMES WHAT WAS TYPED. "No matches" leaves somebody
       * wondering whether the bar is broken or their spelling is; quoting it
       * back answers that without a sentence.
       */
      mount(results, el('p.cmd-none', [`Nothing here matches “${query}”.`]));
      return;
    }

    let lastGroup = null;
    mount(results, shown.flatMap((item, i) => {
      const head = item.group !== lastGroup ? el('div.cmd-group', item.group) : null;
      lastGroup = item.group;
      const row = el('div.cmd-row', {
        role: 'option',
        'aria-selected': String(i === at),
        id: `cmd-row-${i}`,
      }, [
        item.icon ? icon(item.icon, { size: 15 }) : null,
        el('span.cmd-t', item.text),
      ].filter(Boolean));
      row.dataset.i = String(i);
      /*
       * `mousedown`, not `click`. The input holds focus; a click would blur
       * it first, and on a row that navigates away the blur handler and the
       * navigation race.
       */
      row.onmousedown = (e) => { e.preventDefault(); go(i); };
      row.onmouseenter = () => move(i - at);
      return [head, row].filter(Boolean);
    }));
    mark();
  }

  function mark() {
    const rows = [...results.querySelectorAll('.cmd-row')];
    rows.forEach((row, i) => row.setAttribute('aria-selected', String(i === at)));
    const row = rows[at];
    if (row) {
      /* `nearest`, so moving one row scrolls one row rather than centring
       * the list and throwing away the reader's sense of where they are. */
      row.scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', row.id);
    }
  }

  function move(by) {
    if (!shown.length) return;
    at = (at + by + shown.length) % shown.length;
    mark();
  }

  function go(i) {
    const item = shown[i];
    if (!item) return;
    close();
    location.href = `/${item.href}`;
  }

  function open() {
    attach(dialog);
    if (dialog.open) return;
    input.value = '';
    draw();
    dialog.showModal();
    input.focus();
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  input.oninput = draw;
  input.onkeydown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); go(at); }
    else if (e.key === 'Home') { e.preventDefault(); at = 0; mark(); }
    else if (e.key === 'End') { e.preventDefault(); at = shown.length - 1; mark(); }
  };
  /* Clicking the backdrop closes it. The dialog element itself covers only
   * the panel, so a click whose target IS the dialog landed outside it. */
  dialog.onmousedown = (e) => { if (e.target === dialog) close(); };

  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (dialog.open) close(); else open();
    }
  });

  return { open, close };
}

/**
 * The thing in the top bar that says the command bar exists.
 *
 * IT LOOKS LIKE A FIELD AND IS A BUTTON. Everybody who has used one of these
 * reaches for ⌘K and never touches it; everybody who has not needs to see
 * something that says "you can type here", and the only shape that says that
 * is a text field. Making it an actual input would mean two places to type
 * and a focus state that has to be handed from one to the other.
 */
export function commandTrigger(bar) {
  const node = el('button.cmd-open', {
    type: 'button',
    'aria-label': `Search screens and actions (${CHORD})`,
  }, [
    icon('search', { size: 15 }),
    el('span.cmd-open-t', 'Where to?'),
    el('kbd.cmd-open-k', CHORD),
  ]);
  node.onclick = () => bar.open();
  return node;
}
