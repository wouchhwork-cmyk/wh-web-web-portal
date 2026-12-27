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
import { data } from './data/index.js';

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
    /*
     * `needs_you`, NOT `needs-you`. The lane keys are underscored
     * everywhere they are declared, read and compared, and this one row
     * spelled its destination with a hyphen: the inbox read a lane it
     * has never heard of, filtered its list down to nothing, and lit no
     * tab. The palette's most-used row opened an empty screen.
     */
    { href: 'app/inbox.html?lane=needs_you', text: 'Needs you', icon: 'inbox', group: 'Jump to' },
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

/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  AND THE TWO THINGS IN THIS PRODUCT THAT ARE NOT SCREENS.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * The note at the top says twenty-four of the twenty-six places somebody
 * wants to get to are screens. These are the other two, and leaving them out
 * was a fair decision that stopped being one the moment the lists learned to
 * be searched.
 *
 * Somebody is on the phone with a customer who gives their handle. Five
 * surfaces can now be narrowed to that handle — and to use any of them you
 * must first pick which screen it would be on, go there, and type it into
 * that screen's box. The one control already under their hands could not
 * answer, and it is the only one that is always there.
 *
 * ONLY TWO KINDS, AND ON PURPOSE. A person and a conversation. Not mentions,
 * not posts, not saved replies: a palette that lists every record in the
 * product is a search results page in a dialog, and the reason this one is
 * worth pressing is that the answer is on screen without scrolling.
 *
 * THE SCREENS STILL ANSWER ON THE KEYSTROKE. Screens are a filter over an
 * array that is already in memory; records are a fetch. Making the list wait
 * for the fetch would put the network between every keystroke and the row
 * somebody is already reading — so the screens draw immediately, the records
 * append underneath when they land, and nothing above them moves.
 */

/* Below two characters a lookup is not a search, it is a download: one
 * letter matches most of an audience and all of it would be thrown away. */
const FIND_FROM = 2;
/* Four of each kind. Twelve screens and eight records is already the height
 * of the list; past that the palette stops being faster than the screen. */
const FIND_KEPT = 4;
/* Typing is faster than the network. Looking up on every keystroke sends six
 * requests to answer the sixth one, and the first five land out of order. */
const FIND_WAIT = 160;

const FINDERS = [
  {
    group: 'People',
    /*
     * THE GATE IS THE SCREENS THAT DRAW HANDLES, not the person page.
     *
     * `person.html` is in nobody's nav — it is reached by clicking a handle
     * on a card — so there is no nav row to test. Somebody who can reach
     * none of the four screens that draw those cards has never been shown a
     * handle and must not be handed one here. It is still decided against
     * the nav the shell already filtered, so this is not a second copy of
     * the access rules; it is the same list, read differently.
     */
    needs: ['app/inbox.html', 'app/mentions.html', 'app/story-mentions.html', 'app/posts.html'],
    async rows(query) {
      const result = await data.people.list({ query, sort: 'reach' });
      return (result.items || []).slice(0, FIND_KEPT).map((row) => ({
        href: `app/person.html?h=${encodeURIComponent(row.handle)}`,
        text: row.handle,
        sub: row.displayName || '',
        icon: 'user',
        group: 'People',
      }));
    },
  },
  {
    group: 'Conversations',
    needs: ['app/inbox.html'],
    async rows(query) {
      const result = await data.inbox.list({ lane: 'all', term: query });
      return (result.items || []).slice(0, FIND_KEPT).map((row) => ({
        /*
         * `lane=all` AND the ref, together. A conversation found by its
         * words is very often not in the lane the inbox opens on, and a row
         * that names a conversation and lands on a list it is not in reads
         * as a broken link rather than a filtered one.
         */
        href: `app/inbox.html?lane=all&c=${encodeURIComponent(row.refId)}`,
        text: row.customer?.handle || row.subject || row.refId,
        sub: row.subject || row.topic?.subject || '',
        icon: 'message-circle',
        group: 'Conversations',
      }));
    },
  },
];

/** The finders whose destinations this person can already reach. */
function findersFor(items) {
  const reachable = new Set(items.map((item) => item.href.split('?')[0]));
  return FINDERS.filter((finder) => finder.needs.some((href) => reachable.has(href)));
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
  const screens = destinations(portal, navItems);
  const finders = findersFor(screens);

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
  /* What the last lookup returned, and whether one is out. */
  let records = [];
  let looking = false;
  let timer = null;
  /*
   * THE NEWEST KEYSTROKE OWNS THE LIST.
   *
   * Two lookups in flight come back in whatever order the network gives
   * them, and the slow answer to "dan" landing after the fast answer to
   * "danielle" puts four people nobody asked for under the cursor, with
   * nothing on screen to say it happened. Every keystroke retires the one
   * before it by number, and a result that is not the current number is
   * dropped rather than rendered.
   */
  let run = 0;

  function draw({ keepAt = false } = {}) {
    const query = input.value.trim();
    const ranked = screens
      .map((item) => ({ item, s: score(item.text, query) }))
      .filter((r) => r.s !== null)
      .sort((a, b) => a.s - b.s)
      .slice(0, 12)
      .map((r) => r.item);
    /*
     * ONE HEADING PER GROUP, AND THE BEST ANSWER IS STILL THE FIRST ROW.
     *
     * Ranked purely by score the two groups interleave, and the list draws
     * "Go to … Jump to … Go to … Jump to" down four headings for twelve
     * rows — which reads as a broken list rather than a ranked one.
     *
     * Sorting by group instead would throw the ranking away. So the ROWS
     * keep their rank and the GROUPS are ordered by their best row: the
     * group holding the top match comes first, and the top match is first
     * inside it, so row one is the same row it was and no heading repeats.
     */
    const order = [];
    const bucket = new Map();
    for (const item of ranked) {
      if (!bucket.has(item.group)) { bucket.set(item.group, []); order.push(item.group); }
      bucket.get(item.group).push(item);
    }
    const hits = order.flatMap((group) => bucket.get(group));
    /*
     * SCREENS FIRST, ALWAYS, AND RECORDS ONLY EVER APPEND.
     *
     * Records arrive after the keystroke that asked for them. If they could
     * land above the screens, or reorder them, the row under somebody's
     * cursor would change identity a fifth of a second after they put the
     * cursor on it — and Enter would open something they never chose. The
     * cursor is kept where it was for the same reason.
     */
    shown = [...hits, ...records];
    if (!keepAt) at = 0;
    else if (at >= shown.length) at = Math.max(0, shown.length - 1);

    if (!shown.length) {
      /*
       * THE EMPTY STATE NAMES WHAT WAS TYPED. "No matches" leaves somebody
       * wondering whether the bar is broken or their spelling is; quoting it
       * back answers that without a sentence.
       *
       * AND IT DOES NOT SAY "NOTHING" WHILE A LOOKUP IS OUT. Announcing that
       * there is no answer and producing one a fifth of a second later
       * teaches somebody that the empty state cannot be believed, which
       * costs far more than the wait it was trying to paper over.
       */
      mount(results, el('p.cmd-none', looking
        ? 'Looking for people and conversations…'
        : finders.length
          ? `Nothing here matches “${query}” — no screen, no person, no conversation.`
          : `Nothing here matches “${query}”.`));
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
        /* A handle alone does not tell you which @dani this is, and a
         * conversation's handle does not tell you which of their four. */
        item.sub ? el('span.cmd-sub', item.sub) : null,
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

  /*
   * ONE LOOKUP PER PAUSE, NOT ONE PER KEYSTROKE.
   *
   * `looking` is set the moment the keystroke lands and not when the request
   * leaves, because from where somebody is sitting the lookup is already
   * happening — the wait they can feel starts at the key, not at the wire.
   */
  function look() {
    clearTimeout(timer);
    const query = input.value.trim();
    const mine = ++run;
    records = [];
    if (!finders.length || query.length < FIND_FROM) {
      looking = false;
      return;
    }
    looking = true;
    timer = setTimeout(async () => {
      const found = await Promise.all(finders.map(async (finder) => {
        try {
          return await finder.rows(query);
        } catch (error) {
          /*
           * A LOOKUP THAT FAILS TAKES NOTHING WITH IT. The palette's first
           * job is to reach a screen, and that job needs no network at all;
           * a 500 on the people lookup must not turn ⌘K into a dead dialog.
           */
          console.warn('the command bar could not look that up', error);
          return [];
        }
      }));
      /* A newer keystroke owns the list now. Drop this one on the floor. */
      if (mine !== run) return;
      records = found.flat();
      looking = false;
      draw({ keepAt: true });
    }, FIND_WAIT);
  }

  function open() {
    attach(dialog);
    if (dialog.open) return;
    input.value = '';
    /* Opening is a fresh question: retire anything still in the air from
     * the last one, so last week's four people cannot appear under an empty
     * box. */
    run += 1;
    clearTimeout(timer);
    records = [];
    looking = false;
    draw();
    dialog.showModal();
    input.focus();
  }

  function close() {
    /* Closing cancels. A result landing into a dialog nobody is looking at
     * is harmless; one landing after `go` has started a navigation is not. */
    run += 1;
    clearTimeout(timer);
    looking = false;
    if (dialog.open) dialog.close();
  }

  input.oninput = () => { look(); draw(); };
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
