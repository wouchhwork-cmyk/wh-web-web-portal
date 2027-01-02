/**
 * DOM helpers. Not a framework and not on the way to becoming one.
 *
 * v1 built its screens with template strings and innerHTML, which worked until
 * a customer's display name contained a '<'. Everything here sets `textContent`,
 * so page data can never become page markup — the one correctness property
 * worth having in a prototype, because the data it will eventually render is
 * written by members of the public.
 */
import { chipMeaning } from './chip-meanings.js';


/**
 * el('tr.clickable', { onclick }, [ el('td', 'text') ])
 *
 * The tag string carries classes so call sites read like the markup they make.
 */
import { CONFIG } from './config.js';
import { icon } from './icons.js';

export function el(spec, attrs, children) {
  const [tag, ...classes] = String(spec).split('.');
  const node = document.createElement(tag || 'div');
  if (classes.length) node.className = classes.join(' ');

  /*
   * el('td', 'text'), el('td', [kids]) and el('table', tbody) are all common
   * enough to allow. The Node case is not a nicety: without it a single child
   * node lands where the attributes belong, Object.entries finds nothing on it
   * and the child is DROPPED — a whole block vanishing with no error anywhere.
   */
  if (typeof attrs === 'string' || typeof attrs === 'number') {
    node.textContent = String(attrs);
    attrs = undefined;
  } else if (Array.isArray(attrs) || attrs instanceof Node) {
    children = attrs;
    attrs = undefined;
  }

  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'text') node.textContent = String(value);
    else if (key === 'html') node.innerHTML = value; // only for literals we wrote
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2), value);
    } else if (key === 'class') node.className = [node.className, value].filter(Boolean).join(' ');
    else node.setAttribute(key, value === true ? '' : String(value));
  }

  for (const child of [].concat(children || [])) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/*
 * THE LAST THING THAT HELD THE KEYBOARD, whether or not it still exists.
 *
 * `document.activeElement` answers "what has focus now", and by the time a
 * redraw asks, the honest answer is often `<body>` — the node it wants to
 * know about was detached a moment earlier while the new tree was being
 * built. This remembers it. Capture phase, because `focusin` from inside a
 * shadow or a dialog should still count.
 */
let lastFocus = null;
/* Guarded because `tools/check.mjs` imports every module in Node to resolve
 * what they export, and a bare `document` at module scope stops the whole
 * static suite with a ReferenceError before it checks anything. */
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', (event) => { lastFocus = event.target; }, true);
}

export function mount(target, ...nodes) {
  const host = typeof target === 'string' ? document.querySelector(target) : target;

  /*
   * ──────────────────────────────────────────────────────────────────
   * THE FLOOR UNDER EVERY REDRAW: THE KEYBOARD DOES NOT FALL TO <body>.
   *
   * This product redraws by replacing subtrees, and the control somebody
   * just pressed is usually INSIDE the subtree being replaced. The browser
   * then resets focus to `<body>`, silently: the click has already fired,
   * nothing throws, nothing looks wrong, and a person working by keyboard
   * is returned to the top of the document. Pressed a filter chip, now Tab
   * from the top. Pressed Refresh, same. Forty-four controls across ten
   * screens did this, and every one of them passed every probe we had,
   * because a synthetic `.click()` never asks where the keyboard went.
   *
   * Fixing forty-four handlers one at a time would fix forty-four handlers.
   * `mount()` is the one place they all go through, so the floor goes here.
   *
   * TWO LANDINGS, IN ORDER OF HOW MUCH THEY KNOW:
   *
   *   1. The control named itself with `data-keep`, and the redraw drew it
   *      again. That is the same control, so it takes the keyboard back and
   *      nobody can tell anything happened. This is the one worth having.
   *
   *      NOT `data-focus`, which is taken. The Inbox writes a COLUMN INDEX
   *      into that attribute for its roving tab stop, so every row in the
   *      grid carries `data-focus="3"` — a global lookup on it would send
   *      somebody pressing the star on row twelve to row one. `data-keep`
   *      means one thing only: this control is the same control after a
   *      redraw, and here is what to call it.
   *
   *   2. It did not. Then the keyboard goes to the region that replaced it,
   *      which keeps a screen reader where the person was instead of at the
   *      top of the page. `tabindex="-1"` makes it a landing place without
   *      making it a stop on the way through.
   *
   * ONLY WHEN THE BROWSER ACTUALLY DROPPED IT. If anything else has claimed
   * the keyboard by now, it had a reason to; this does not argue. And only
   * when the lost control was inside THIS host — a panel redrawing in the
   * background must never pull focus out of what somebody is typing in.
   *
   * Deliberate focus management still wins, because all of it runs after
   * the mount it follows: `focusAfterRemoval`, `landOn`, `openedFrom`, the
   * activity log's restore-by-name. This is the floor, not the ceiling.
   */
  const live = document.activeElement;
  const standing = live && live !== document.body ? live : null;
  const usable = host !== document.body && host !== document.documentElement;

  /*
   * THREE WAYS THE KEYBOARD GETS HERE, AND THEY NEED DIFFERENT CARE.
   *
   * The plain one: focus is still on a control inside `host`, and this
   * call is about to replace it.
   *
   * The other one took three wrong guesses to find. Screens build their
   * new tree BEFORE mounting it, and building it moves nodes that already
   * exist — the Inbox's `shell()` puts the live bar into a fresh wrapper,
   * and appending an attached node to a detached parent takes it out of
   * the document. The browser drops focus THEN, at build time, with no
   * mount in sight; by the time this function runs, `activeElement` is
   * already `<body>` and there is nothing here to notice. That is why the
   * Refresh button kept losing the keyboard with the floor in place.
   *
   * So the last focused node is tracked continuously, and a node that has
   * since been detached is treated as the one that was standing. It only
   * gets the keyboard back if the replacement is NAMED and turns up inside
   * this host — no falling back to the region, because a node detached
   * somewhere else in the document is none of this mount's business.
   */
  const orphan = !standing && lastFocus && !lastFocus.isConnected ? lastFocus : null;
  /*
   * AND A THIRD WAY, which the two above do not catch between them.
   *
   * `heldDown` disables a button for as long as its own request is out, so
   * two fast presses cannot race. A DISABLED CONTROL CANNOT HOLD FOCUS, so
   * the browser drops the keyboard the moment that happens — while the
   * node is still sitting in the document, perfectly connected. `standing`
   * is `<body>` by then and `orphan` wants a DETACHED node, so both come
   * back null and this floor never ran at all.
   *
   * The two halves were each right and cancelled each other out: `heldDown`
   * restores focus when it releases, but a handler that redraws its own
   * screen does it inside the `try`, so the redraw lands first and finds
   * the node already gone. Pressing the star on Starred therefore unstarred
   * the item, took the tile away, and left the keyboard on `<body>` with
   * the next Tab starting at the top of the page.
   *
   * A stunned node is SAFER than an orphan, not riskier: it is still in the
   * document, so `host.contains` settles whose it was, and it gets the
   * region fallback the orphan is denied.
   */
  const stunned = !standing && !orphan && lastFocus && lastFocus.disabled
    && lastFocus.isConnected ? lastFocus : null;
  const had = standing ?? stunned ?? orphan;
  const ours = Boolean(had) && usable && (orphan ? true : host.contains(had));
  const key = ours ? had.dataset?.keep ?? null : null;

  host.replaceChildren(...nodes.flat().filter(Boolean));

  if (ours && document.activeElement === document.body) {
    const found = key ? host.querySelector(`[data-keep="${CSS.escape(key)}"]`) : null;
    /* A disabled control cannot hold focus, so handing it the keyboard is
     * the same as dropping the keyboard — fall through to the region. */
    const back = found && !found.disabled ? found : null;
    if (back) {
      back.focus();
      lastFocus = back;
    } else if ((standing || stunned) && host.isConnected) {
      if (!host.hasAttribute('tabindex')) host.setAttribute('tabindex', '-1');
      host.focus();
      lastFocus = host;
    }
  }
  return host;
}

/**
 * Put a top-level overlay on the body, and keep it there.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE BUG THIS EXISTS TO STOP, WHICH SHIPPED TWICE.
 *
 * `mount(document.body, …)` is `replaceChildren`, and the shell calls it
 * once, at the END of building itself. Anything that appended to the body
 * WHILE the shell was being built — the command bar's <dialog>, the mobile
 * drawer's scrim — was wiped by that call a few lines later. Both were
 * built, both were wired, both were unreachable: `showModal()` on a
 * detached <dialog> throws, and a scrim that is not in the document simply
 * never appears.
 *
 * Neither failure is visible from the source and neither one failed a
 * check. The command bar sat in the top bar of every screen, with its
 * keyboard hint, doing nothing at all.
 *
 * So an overlay asks for the body at the moment it is USED, not at the
 * moment it is made. `isConnected` is the whole fix.
 * ──────────────────────────────────────────────────────────────────────────
 */
export function attach(node) {
  if (!node.isConnected) document.body.append(node);
  return node;
}

/**
 * MAKE THE PAGE BEHIND AN OVERLAY ACTUALLY BE BEHIND IT.
 *
 * A `<dialog>` opened with `showModal` gets all of this from the browser:
 * the page behind stops taking the keyboard, stops being read out, and
 * stops scrolling. An overlay built out of a positioned `div` gets none of
 * it, and the difference is invisible to anyone using a mouse — which is
 * why it survived: the panel LOOKED modal, and for the three hundred
 * controls still sitting behind it, it was not. Tab walked straight out of
 * the panel and into a grid nobody could see.
 *
 * `inert` is the one property that does the whole job: untabbable AND
 * hidden from assistive technology, in one attribute the browser enforces,
 * rather than a hand-rolled focus trap that has to be right about every
 * focusable element there will ever be.
 *
 * TWO THINGS ARE LEFT ALONE, and both for the same reason — they are not
 * behind the overlay, they are over it. A question asked ON TOP of the
 * panel is a `<dialog>` appended to the body like everything else, and
 * marking it inert would make it unanswerable. And the live region that
 * carries toasts must keep being read: `inert` hides a node from assistive
 * technology, so an inert toast region means "That did not go through" is
 * announced to nobody, which is the one message that must always arrive.
 *
 * Returns the release. Call it exactly once, when the overlay goes.
 */
export function holdBehind(overlay) {
  const held = [];
  for (const node of [...document.body.children]) {
    if (node === overlay || node.tagName === 'DIALOG') continue;
    if (node.hasAttribute('aria-live')) continue;
    held.push([node, node.inert]);
    node.inert = true;
  }

  /*
   * AND THE PAGE BEHIND STOPS SCROLLING — without moving sideways while it
   * does. Hiding the document's overflow takes the scrollbar away with it,
   * and everything underneath the overlay jumps fifteen pixels to the
   * right at the moment the panel opens. Holding its width as padding is
   * the only fix that does not change how every other page is laid out.
   */
  const root = document.documentElement;
  const wasOverflow = root.style.overflow;
  const wasPad = root.style.paddingRight;
  const bar = window.innerWidth - root.clientWidth;
  root.style.overflow = 'hidden';
  if (bar > 0) root.style.paddingRight = `${bar}px`;

  return () => {
    for (const [node, was] of held) node.inert = was;
    root.style.overflow = wasOverflow;
    root.style.paddingRight = wasPad;
  };
}

/* --- formatting ---------------------------------------------------------- */

/*
 * Every timestamp the API returns is UTC. Rendering it in the browser's zone is
 * correct; rendering it without saying which zone is how a support call goes
 * wrong, so the full value stays in the title attribute.
 */
export function when(value) {
  if (!value) return '—';
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return String(value);
  const minutes = Math.round((Date.now() - at.getTime()) / 60000);

  /*
   * THE FUTURE USED TO READ "just now".
   *
   * Every branch below tested a signed difference against an ascending
   * ladder, so anything still to come produced a negative number, fell
   * through `minutes < 1`, and printed "just now" — a rate-limit bucket that
   * resets in twenty minutes, an invitation that expires in six days, a
   * reply window with hours left on it, all rendered as though they had just
   * happened. Silently, and most wrongly on the screens where the whole
   * point of the timestamp is that it has NOT happened yet.
   *
   * The ladder is the same in both directions, so it is walked once on the
   * magnitude and worded at the end.
   */
  const ahead = minutes < 0;
  const size = Math.abs(minutes);
  const say = (text) => (ahead ? `in ${text}` : `${text} ago`);

  if (size < 1) return 'just now';
  if (size < 60) return say(`${size}m`);
  if (size < 60 * 24) return say(`${Math.round(size / 60)}h`);
  if (size < 60 * 24 * 7) return say(`${Math.round(size / 1440)}d`);
  /*
   * NAMED MONTH, NEVER 04/12/2026.
   *
   * `toLocaleDateString()` reads day-first or month-first depending on the
   * browser's locale, and the two are indistinguishable for the first twelve
   * days of any month. This product prints dates on an append-only activity
   * log and against published posts — the two places where being wrong about
   * which day something happened is the whole cost — and it printed them in
   * the one format that cannot be read without knowing where the reader is
   * sitting. Four digits of year, because a log outlives its decade.
   */
  return at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * The exact moment, written so anybody can read it.
 *
 * `toLocaleString()` with no options printed "17/12/2026, 02:34:18" — the
 * same ambiguous day-first-or-month-first format `dayLabel` above exists to
 * avoid, with seconds nothing in this product is decided by. It is the
 * hover on every relative time AND the printed value in the audit log and
 * across the staff console, so it was the one format a reader could not
 * check against their own clock.
 */
export function stamp(value) {
  if (!value) return '—';
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return String(value);
  return at.toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/**
 * THE EXACT TIME, AND THE ZONE IT IS IN.
 *
 * `when()` prints "2h ago", which is the right thing on a row and is never
 * enough on its own: the question under it is always WHICH two hours, and
 * the answer has to name a zone or it starts the support call it was meant
 * to end. `stamp()` prints neither zone nor the fact that it is the
 * reader's own — two people in two countries reading the same row saw two
 * different times, each believing it was the other's.
 */
export function stampFull(value) {
  if (!value) return '\u2014';
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return String(value);
  return at.toLocaleString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
  }) + ', your own time';
}

/**
 * EVERY RELATIVE TIME IN THIS PRODUCT ANSWERS WHEN ASKED.
 *
 * This set `title`, which meant the exact time existed and was shown to
 * nobody — the browser's tooltip wants a second of stillness, gives nothing
 * at all on a touch screen, and is the single most common thing in this
 * product somebody would want to check. It goes through the same panel as
 * the chips, which is also the point: one explanation mechanism, so hovering
 * anything that can say more says more.
 */
export function time(value) {
  const node = el('span', { text: when(value) });
  return value ? explain(node, stampFull(value)) : node;
}

/** 'needs_human' -> 'Needs human'. The API speaks snake_case; people do not. */
export function label(value) {
  if (value === null || value === undefined || value === '') return '—';
  const words = String(value).replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function count(n) {
  return typeof n === 'number' ? n.toLocaleString() : '—';
}

/*
 * A COUNT AND THE WORD IT COUNTS, AGREEING.
 *
 * "1 complaints" is a small thing that does a large amount of damage: it is
 * the product saying, in passing, that nobody looked. There are thirty
 * hand-written `=== 1 ?` ternaries in this codebase already, so the rule was
 * never in doubt — what was missing was somewhere to put it.
 *
 * Grepping for the rule finds the thirty that have it, never the eight that
 * do not, because an absence has no syntax. The shapes are not even alike:
 * `${n} complaints` in a sentence and `el('strong', n), el('span', label)`
 * in a tally strip read the same on the screen and share no characters at
 * all. That is why this comes in two pieces.
 *
 * `plural` picks the word, for when the number is set in its own element
 * and only the noun beside it is in question.
 * `counted` sets the pair, for when it is one run of prose.
 *
 * Both take the plural as `${one}s` by default and let the caller say
 * otherwise, because the irregular ones here are irregular in both
 * directions — enquiry/questions is a different word, not a different
 * ending, and praise and abuse do not change at all.
 */
export function plural(n, one, more = `${one}s`) {
  return n === 1 ? one : more;
}

export function counted(n, one, more) {
  return `${count(n)} ${plural(n, one, more)}`;
}

/* --- primitives ---------------------------------------------------------- */

/* --- paging ---------------------------------------------------------------- */

/*
 * ════════════════════════════════════════════════════════════════════════
 * ONE PAGER, BECAUSE THE BUG WAS IDENTICAL IN TWO PLACES.
 *
 * The Activity log got a real pager and an honest count. The Inbox, written
 * the same way by the same hand, kept the half-version: it asked for a page,
 * printed "showing 20" in a fragment beside a different number, and offered
 * nothing that could reach page two. The Everything lane holds 26 and six of
 * them could not be got to from the screen at all.
 *
 * That is what a copied pattern does when it is copied rather than shared —
 * the fix lands on one of them. So the pager is a component, and so is the
 * sentence that goes with it: a list that pages has to say so in words, or
 * the page length gets read as the finding.
 * ════════════════════════════════════════════════════════════════════════
 */

/** Forward-only cursor, plus the stack that makes "Newer" possible. */
/*
 * ══════════════════════════════════════════════════════════════════════════
 * A SEARCH BOX THAT SURVIVES ITS OWN REDRAW.
 *
 * Every list on this product rebuilds its controls when the result comes
 * back. A search box built inline by that rebuild is thrown away mid-word:
 * the fourth character lands nowhere, the caret jumps to the end, and the
 * term stops at three letters. It narrows correctly and the words you typed
 * are not in the box — a fault that is invisible to a DOM probe, which
 * reads the value it just set, and maddening to use.
 *
 * The old box is still mounted and still focused at the moment this runs
 * (the redraw is what mounts the replacement, afterwards), so the caret can
 * be read off it here and put back once the new one is on screen.
 *
 * NOT SUBMITTED, and not a button. A box with a button beside it gets
 * pressed once and then abandoned; what people actually do is type half a
 * handle and watch the list shorten. `wait` is the pause before that costs
 * a round trip.
 * ══════════════════════════════════════════════════════════════════════════
 */
export function searchBox({
  value = '', placeholder = 'Search\u2026', label: name = null, onChange, wait = 250,
  className = 'searchbox',
} = {}) {
  const previous = document.activeElement;
  const hadFocus = Boolean(previous?.classList?.contains(className));
  const caret = hadFocus ? previous.selectionStart : null;

  const node = el(`input.${className}.sm`, {
    type: 'search',
    value: value || '',
    placeholder,
    'aria-label': name || placeholder,
  });
  let timer = null;
  node.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => onChange(node.value.trim() || null), wait);
  };
  if (hadFocus) {
    queueMicrotask(() => {
      if (!node.isConnected) return;
      node.focus();
      const at = Math.min(caret ?? node.value.length, node.value.length);
      node.setSelectionRange(at, at);
    });
  }
  return node;
}

export function pageState() {
  return { cursor: null, back: [] };
}

/**
 * THREE NUMBERS A SHORT LIST LETS YOU CONFLATE: what is on screen, what
 * matched, and what the collection holds. They are equal only while the
 * list is short, which is exactly when nobody is checking.
 *
 * `unit` is the noun being counted — entries, conversations — and `whole`
 * names the place the hidden ones are still in.
 */
export function showingLine({
  shown, start = 0, matched, total, unit = 'entries', order = null,
  whole = 'in the list', hiddenBy = 'the filters above',
}) {
  if (!shown) return '';
  const from = count(start + 1);
  const to = count(start + shown);
  const span = shown === 1 ? from : `${from}\u2013${to}`;
  const tail = order ? `, ${order}.` : '.';
  if (matched >= total) return `Showing ${span} of ${count(total)} ${unit}${tail}`;
  return `Showing ${span} of the ${count(matched)} that match${tail} `
    + `${count(total - matched)} more ${whole} are hidden by ${hiddenBy}.`;
}

/**
 * PAGE AT A TIME, NOT AN APPENDING "SHOW MORE".
 *
 * Appending is the wrong shape for a list somebody is working through: "the
 * third page of what Jo did" is a thing people say out loud, and an infinite
 * scroll has no third page to point at. It also grows memory with how long
 * you look, which fails worst on the accounts that need it most.
 *
 * NOT RENDERED AT ALL ON A SINGLE PAGE — a pager under fifteen rows teaches
 * somebody the list is longer than it is. A verb with nowhere to go is
 * disabled rather than absent, so the row keeps its shape between page one
 * and page two and does not move under the pointer.
 */
export function pager(pagination, state, go) {
  const { start, matched, limit, hasMore, nextCursor } = pagination;
  if (!start && !hasMore) return null;

  const pageNow = state.back.length + 1;
  const pages = Math.max(1, Math.ceil(matched / limit));

  /*
   * THE PAGE TURNS UNDER THE BUTTON THAT TURNED IT.
   *
   * `go()` redraws the list, which destroys this very button, so focus falls
   * to `<body>`: somebody reading a fourteen-page audit with the keyboard had
   * to Tab from the top of the screen again for every page. Nothing throws
   * and nothing looks wrong, which is why it survived every screen that uses
   * this control.
   *
   * The verb names itself and the new button of the same name takes focus
   * once the redraw settles — so `go()` has to RETURN its promise. A bare
   * `void draw()` resolves before the list is back and the lookup finds the
   * old pager, or none at all.
   *
   * Only when nothing else has claimed the keyboard: the Inbox deliberately
   * moves focus to the first row of the new page, and a pager that insisted
   * on its own button would undo that.
   */
  const turn = (name, move) => async () => {
    move();
    await go();
    const live = document.activeElement;
    if (live && live !== document.body) return;
    const back = document.querySelector(`.pager [data-keep="${name}"]`);
    const takeable = back && !back.disabled
      ? back
      : document.querySelector('.pager button:not([disabled])');
    takeable?.focus();
  };

  const newer = button('\u2190 Newer', turn('pager-newer', () => {
    state.cursor = state.back.pop() ?? null;
  }), 'quiet');
  const older = button('Older \u2192', turn('pager-older', () => {
    state.back.push(state.cursor);
    state.cursor = nextCursor;
  }), 'quiet');
  newer.dataset.keep = 'pager-newer';
  older.dataset.keep = 'pager-older';
  newer.disabled = state.back.length === 0;
  older.disabled = !hasMore;

  return el('div.pager', [
    newer,
    el('span.pager-at', `Page ${count(pageNow)} of ${count(pages)}`),
    older,
  ]);
}

/* --- the panel a chip opens ---------------------------------------------- */

/*
 * ──────────────────────────────────────────────────────────────────────────
 * THE EXPLANATION HAS TO BE SOMETHING SOMEBODY CAN SEE.
 *
 * This was the `title` attribute, which is the correct mechanism for the
 * wrong reasons: it is one line of code, it is read by screen readers, and
 * it costs nothing. What it is not is a thing that appears. The browser
 * decides when — roughly a second of holding still — decides where, decides
 * how it looks, shows nothing at all on a touch screen, and on a word two
 * centimetres long inside a dense row of other words, "hold still for a
 * second" is a thing almost nobody does by accident. The cursor changed to a
 * question mark and that was the entire visible result, which is a product
 * promising an answer and then not giving one.
 *
 * ONE PANEL FOR THE WHOLE PAGE, not one per chip. A screen here draws
 * upwards of sixty chips; sixty popovers and three hundred listeners is a
 * cost for a thing that is, by definition, shown once at a time.
 *
 * THE CHIP'S SHAPE DOES NOT CHANGE. The panel lives on `document.body`, so
 * `badge()` still returns one span with one word in it. A wrapper would have
 * changed the layout of every row in the product and the text content of
 * every assertion that reads one.
 *
 * `title` IS STILL SET, and taken off while ours is open. It is what a
 * screen reader announces and what a browser without a top layer falls back
 * to; leaving it on would show the native tooltip over ours a second later,
 * which is two tooltips on one word.
 *
 * AND THE WORD STILL HAS TO STAND ON ITS OWN. This is the second layer under
 * a label that already works, never the first layer under one that does not.
 * ──────────────────────────────────────────────────────────────────────────
 */

const TIP = { panel: null, on: null, held: null, timer: null };

/** Attach the explanation. Returns the node, so it wraps a call site. */
export function explain(node, text) {
  if (!node || !text) return node;
  node.setAttribute('data-tip', text);
  node.setAttribute('title', text);
  return node;
}

function tipPanel() {
  if (TIP.panel && TIP.panel.isConnected) return TIP.panel;
  TIP.panel = el('div.chiptip', { popover: 'manual', role: 'tooltip' });
  document.body.append(TIP.panel);
  return TIP.panel;
}

/*
 * Measured after it is shown, because a closed popover has no size. Above the
 * chip where there is room and below where there is not — a chip in the first
 * row of a card is near the top of the window, and a panel clamped to y=8
 * would cover the word it is explaining.
 */
function placeTip(target, panel) {
  const at = target.getBoundingClientRect();
  const wide = panel.offsetWidth;
  const tall = panel.offsetHeight;
  const left = Math.min(Math.max(8, at.left + at.width / 2 - wide / 2), window.innerWidth - wide - 8);
  const above = at.top - tall - 8;
  panel.classList.toggle('below', above < 8);
  panel.style.left = `${Math.round(left)}px`;
  panel.style.top = `${Math.round(above < 8 ? at.bottom + 8 : above)}px`;
}

function hideTip() {
  clearTimeout(TIP.timer);
  if (TIP.on) {
    /* Put back what we took, so the fallback and the screen reader still
     * have it the moment the pointer leaves. */
    if (TIP.held !== null) TIP.on.setAttribute('title', TIP.held);
    TIP.on = null;
    TIP.held = null;
  }
  const panel = TIP.panel;
  if (panel && panel.isConnected && panel.matches(':popover-open')) panel.hidePopover();
}

function showTip(target) {
  const text = target.getAttribute('data-tip');
  if (!text) return;
  if (TIP.on === target) return;
  hideTip();
  const panel = tipPanel();
  /* No top layer in this browser: the native tooltip is the fallback and it
   * is already on the element. Nothing else to do. */
  if (typeof panel.showPopover !== 'function') return;
  panel.textContent = text;
  TIP.on = target;
  TIP.held = target.getAttribute('title');
  target.removeAttribute('title');
  panel.showPopover();
  placeTip(target, panel);
}

/*
 * ONE SET OF LISTENERS FOR THE DOCUMENT, so a chip costs nothing to draw and
 * a chip drawn after this ran still works — which matters on every screen
 * here, where a filter redraws the list under you.
 */
if (typeof document !== 'undefined') {
  const chipAt = (event) => (event.target instanceof Element
    ? event.target.closest('[data-tip]')
    : null);

  /* A short delay, not the browser's second: long enough that dragging the
   * pointer across a row of chips does not flash six panels, short enough
   * that stopping on one is not a wait. */
  document.addEventListener('pointerover', (event) => {
    const chip = chipAt(event);
    clearTimeout(TIP.timer);
    if (!chip) { if (TIP.on) hideTip(); return; }
    if (TIP.on === chip) return;
    TIP.timer = setTimeout(() => showTip(chip), 140);
  });
  document.addEventListener('pointerout', (event) => {
    const chip = chipAt(event);
    if (chip && chip === TIP.on && event.relatedTarget instanceof Node && chip.contains(event.relatedTarget)) return;
    clearTimeout(TIP.timer);
    if (chip) hideTip();
  });

  /* TAP. The whole reason this is not a `title`: on a touch screen there is
   * no hover, and a chip somebody taps should answer rather than do nothing.
   * A second tap, or a tap anywhere else, closes it. */
  document.addEventListener('click', (event) => {
    const chip = chipAt(event);
    if (!chip) { hideTip(); return; }
    if (TIP.on === chip) hideTip();
    else showTip(chip);
  });

  /* KEYBOARD. Chips are not focusable — making sixty spans per screen into
   * tab stops is a worse keyboard experience, not a better one — so this is
   * for a chip that is inside something focusable, and for Escape. */
  document.addEventListener('focusin', (event) => {
    const chip = chipAt(event);
    if (chip) showTip(chip);
    else if (TIP.on) hideTip();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && TIP.on) hideTip();
  });

  /*
   * SCROLLING CLOSES IT. The top layer does not scroll with the page, so a
   * panel left open floats over a row it no longer belongs to — which is
   * worse than no panel, because it reads as that row's explanation.
   */
  window.addEventListener('scroll', () => { if (TIP.on) hideTip(); }, true);
  window.addEventListener('resize', () => { if (TIP.on) hideTip(); });
}

/*
 * One place that decides what a status looks like. Scattering this is how
 * 'active' ends up green on one screen and grey on the next.
 */
const TONES = {
  good: ['active', 'connected', 'done', 'resolved', 'sent', 'live', 'enabled', 'healthy', 'ok'],
  warn: ['pending', 'queued', 'in_progress', 'processing', 'paused', 'draft', 'needs_human'],
  bad: ['failed', 'error', 'disabled', 'revoked', 'suspended', 'disconnected', 'expired'],
};

/**
 * A CHIP SAYS WHAT IT MEANS WHEN YOU ASK IT.
 *
 * This product encodes a lot in single words \u2014 Champion, Escalating,
 * Reopened, As the brand \u2014 each obvious to whoever wrote it and a guess to
 * whoever reads it on their second day. The guess is the problem: "Critic"
 * looks like an insult and describes a pattern, "Escalating" looks like a
 * verb somebody pressed and is a reading of how a conversation is going.
 *
 * Applied here rather than at the call sites, so a chip is explained
 * wherever it is drawn and nobody has to remember \u2014 and so the same word is
 * never explained two ways on two screens. See `chip-meanings.js`.
 *
 * THE WORD STILL HAS TO STAND ON ITS OWN. A title is not readable on a
 * touch screen, not in a screenshot and not reliably read aloud. It is the
 * second layer under a word that already works, never the first layer under
 * one that does not.
 */
export function badge(value, tone) {
  const key = String(value ?? '').toLowerCase();
  const resolved =
    tone || Object.keys(TONES).find((name) => TONES[name].includes(key)) || '';
  const says = chipMeaning(value);
  return explain(el(`span.badge${resolved ? '.' + resolved : ''}`, {}, label(value)), says);
}

/**
 * columns: [{ head, cell(row), class }]
 * A column's `cell` may return a string or a node; both are appended safely.
 *
 * EVERY TABLE COMES BACK IN ITS OWN SCROLLER.
 *
 * `.table-wrap` existed in `css/display.css` with a paragraph explaining why
 * a table on a phone scrolls sideways instead of reflowing into label/value
 * pairs — and nothing in the product ever used it. Measured at 420px wide,
 * the Team table ran 286px past the right edge of the window and took the
 * whole page with it: the account menu left the screen, every card was cut
 * off mid-sentence, and the body scrolled sideways. Rather than ask forty
 * call sites to remember a wrapper, the one function that builds every table
 * returns one. See `.table-wrap`, which only becomes a scroller at the width
 * where it is needed, so the sticky header survives everywhere else.
 */
/* Does the event's target answer for its own activation? A row must stay
   out of the way of anything inside it that is already a control. */
function interactive(node, stopAt) {
  for (let n = node; n && n !== stopAt; n = n.parentElement) {
    if (n.matches('a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')) return true;
  }
  return false;
}

export function table(columns, rows, options = {}) {
  const head = el('thead', [
    el(
      'tr',
      columns.map((c) => el(`th${c.class ? '.' + c.class : ''}`, c.head)),
    ),
  ]);

  if (!rows.length) {
    return el('div', [
      el('div.table-wrap', el('table', [head])),
      el('div.empty', options.empty || 'Nothing here yet.'),
    ]);
  }

  const body = el(
    'tbody',
    rows.map((row) => {
      const tr = el(`tr${options.onRow ? '.clickable' : ''}`, options.onRow ? {
        /*
         * A CLICKABLE ROW THE KEYBOARD COULD NOT REACH.
         *
         * `tr.clickable:focus-visible { outline-offset: -2px }` has sat in
         * css/display.css since the day the row style was written, for a
         * focus state no row could ever enter: nothing made one focusable.
         * Fifteen tables in the product open something when you click a
         * row, and not one of them could be opened without a mouse. The
         * rule looked like the job was done, which is why it survived a
         * review — a focus style is the last place anybody looks for a
         * missing tabindex.
         *
         * TARGET, NOT currentTarget, on both handlers. A row holds its own
         * controls — a star, a menu, a link to the person — and a click on
         * one of those bubbles to the row, so pressing "unstar" also opened
         * the conversation. Anything that is itself interactive answers for
         * its own activation and the row stays out of it.
         *
         * SPACE IS PREVENTED. Its default on a focused non-control is to
         * page the window, so without this the row opens AND the page
         * jumps a screen underneath it.
         *
         * WHAT THIS IS NOT: a published pattern. A <tr tabindex="0"> with a
         * click handler is reachable and operable, which is SC 2.1.1, but a
         * screen reader announces it as a row and not as something that can
         * be activated. The published answer is F13's role="grid" with a
         * roving tabindex, which the inbox is getting; for the other
         * fourteen tables this is the honest intermediate step, and the
         * verification is in the testing backlog rather than claimed here.
         */
        tabindex: '0',
        onclick: (e) => { if (!interactive(e.target, tr)) options.onRow(row); },
        onkeydown: (e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          if (interactive(e.target, tr)) return;
          e.preventDefault();
          options.onRow(row);
        },
      } : {});
      for (const c of columns) {
        const value = c.cell(row);
        /*
         * THE COLUMN'S NAME TRAVELS WITH THE CELL.
         *
         * A table head is a promise that every cell under it can be read by
         * looking up. On a phone that promise is void: the head scrolls out
         * of the port with the column, and Workload's ten columns put 1,173
         * of 1,419px past the right-hand edge of a 246px card — one column
         * readable, nine reachable only by swiping away the one thing that
         * said what they were.
         *
         * A cell cannot be stacked under its own label unless it is carrying
         * the label, and CSS can only read one off an attribute. So every
         * cell gets `data-head`, and the narrow layout is a stylesheet
         * problem from there. This is inert on its own — no table changes
         * shape because of this line.
         *
         * Only a column that HAS a name: the action column's head is the
         * empty string, and `::before` with nothing in it still draws a box.
         */
        const cell = el(`td${c.class ? '.' + c.class : ''}`, value instanceof Node ? [value] : String(value ?? '—'));
        if (typeof c.head === 'string' && c.head.trim()) cell.setAttribute('data-head', c.head);
        tr.append(cell);
      }
      return tr;
    }),
  );
  return el('div.table-wrap', el('table', [head, body]));
}

export function card(title, hint, body) {
  return el('section.card', [
    title ? el('h2', title) : null,
    hint ? el('p.hint', hint) : null,
    ...[].concat(body || []),
  ]);
}

export function stat(key, value) {
  return el('div.stat', [el('div.n', count(value)), el('div.k', key)]);
}

/**
 * ═══ A FIGURE ═══
 *
 * A number, what it is, and — where it helps — what it means. The three go
 * in the order they are read: the figure is why the eye came, so it is
 * first and it is large; the name tells you what you are looking at; the
 * detail is for the person who wants it and invisible to the person who
 * does not.
 *
 * NOT A TILE. There is no box, no border and no fill. A figure sits on the
 * page, and the ranking between figures is carried by `figures()` below
 * rather than by each one claiming the same amount of space.
 *
 * @param {object} o
 * @param {string|number} o.n  the figure itself, already formatted
 * @param {string} o.k         what it is, sentence case, no full stop
 * @param {string} [o.d]       a sentence of detail
 * @param {Node}   [o.delta]   a change indicator, from delta()
 * @param {Node}   [o.extra]   anything else — a sparkline, a link
 */
export function fig({ n, k, d, delta: change, extra, href, tone }) {
  /* A FIGURE THAT GOES SOMEWHERE IS A LINK, NOT A DIV WITH AN onclick. It
   * gets the focus order, the context menu and the middle-click for free,
   * and the only cost is remembering that the underline has to be turned
   * off — a 62px underlined serif numeral is not a thing anyone wants. */
  const node = el(`${href ? 'a' : 'div'}.fig${tone ? '.' + tone : ''}`,
    href ? { href } : null, [
      el('span.fig-n', String(n)),
      el('span.fig-k', k),
      change ? el('div.fig-delta', change) : null,
      d ? el('span.fig-d', d) : null,
      extra || null,
    ].filter(Boolean));
  return node;
}

/**
 * ═══ A SET OF FIGURES, RANKED ═══
 *
 * THE FIRST ONE IS THE BIGGEST, AND THAT IS THE WHOLE COMPONENT.
 *
 * Four figures of equal size in a row is a screen that has not decided what
 * it is about, and it is the single most recognisable tell of a dashboard
 * nobody edited — the reader is handed four numbers and has to rank them
 * itself, every time it loads. Passing an ordered list here states the
 * ranking once, in the layout, where it costs nothing to read.
 *
 * Callers therefore have to put the most important figure first. That is a
 * real constraint and it is the point: a screen that cannot say which of
 * its numbers matters most has a content problem that no layout fixes.
 *
 * @param {Array<Node>} items  from fig(), most important first
 */
export function figures(items) {
  const list = [].concat(items).filter(Boolean);
  if (!list.length) return el('div');
  /* ONE FLAT ROW, NOT A LEAD PLUS A COLUMN.
   *
   * The first version set the lead figure beside a stack of the others,
   * which ranked them correctly and left the lead marooned in four hundred
   * pixels of nothing — three stacked figures are reliably twice the
   * height of one. A divided row is what a dashboard that gets looked at
   * every morning actually wants: everything on one line, read left to
   * right, no scrolling to compare two numbers. The ranking survives in
   * the lead's width and size. */
  list[0].classList.add('lead');
  return el('div.figures', list);
}

/**
 * ═══ A PANEL ═══
 *
 * A section of a page that is NOT a discrete object: a heading, a hairline
 * and space. Use it for everything that is simply the page continuing, and
 * keep `card()` for things a person would think of as one item — a
 * notification, a person, a post.
 *
 * @param {string} title
 * @param {object} [o]
 * @param {string} [o.hint]    a sentence under the heading
 * @param {string} [o.note]    a count or window, set at the right of the rule
 * @param {Node}   [o.action]  a control that belongs to this section
 * @param {Node|Array} body
 */
export function panel(title, o, body) {
  /* THE SAME SHAPE AS card(), ON PURPOSE. Most of the screens that became
   * panels were cards first, and a conversion that is a rename cannot
   * quietly drop an argument on the way. A string second argument is the
   * hint, which is what `card` meant by it. */
  const opts = typeof o === 'string' ? { hint: o } : (o || {});
  /* A PANEL WITH NO TITLE HAS NO HEADER. Several screens pass `null` for a
   * title because the section is the whole page and the masthead already
   * named it; drawing the header anyway leaves a rule with nothing above
   * it, which reads as a heading that failed to load. */
  /*
   * ONE SPACER, AND ONLY WHEN THERE IS SOMETHING FOR IT TO PUSH.
   *
   * This drew two: one standing in for a missing title and one after it,
   * unconditionally. A panel with a title and nothing on the right — which
   * is most panels in the product — got an empty flex child it had no use
   * for, on every section of every screen. And a panel with no title but a
   * note got both of them, one behind the other.
   *
   * Nothing moved because of it: `.spacer` is `flex: 1` and absorbs what it
   * is given, so two of them split the gap the same way one does. It was
   * dead markup rather than a layout fault — which is why it survived, and
   * why it is worth taking out rather than explaining.
   */
  const tail = [
    opts.note ? el('span.panel-note', opts.note) : null,
    opts.action || null,
  ].filter(Boolean);
  const head = title || tail.length
    ? el('div.panel-h', [
        title ? el('h2', title) : null,
        /* Leading when there is no title, trailing when there is: either
         * way it is the one thing holding the right-hand side apart. */
        tail.length ? el('div.spacer') : null,
        ...tail,
      ].filter(Boolean))
    : null;
  return el('section.panel', [
    head,
    opts.hint ? el('p.hint', opts.hint) : null,
    ...[].concat(body || []),
  ].filter(Boolean));
}

/**
 * ═══ A WELL ═══
 *
 * Pressed into the page rather than raised off it, for the aside that
 * belongs to the content above it: where a number came from, what it does
 * not include, why two figures disagree. A card would promote it to a
 * sibling of the thing it is explaining.
 */
export function well(children) {
  return el('div.well', [].concat(children).filter(Boolean));
}


/**
 * ═══ A LEDE ═══
 *
 * The sentence somebody is meant to stop on, set in the display face at
 * reading size. Pass nodes, not a string, so the figures inside it can be
 * marked with <strong> and come out in tabular numerals.
 */
export function lede(children) {
  return el('p.lede', [].concat(children).filter(Boolean));
}


export function note(tone, text) {
  return el(`div.note.${tone}`, text);
}

/**
 * The empty state proper — a mark, a sentence, and the way out.
 *
 * NOT THE SAME THING AS A NOTE. A note is an aside beside content that
 * exists; this is what stands in for content that does not. The difference
 * matters on the two screens you can land on with nothing at all — a person
 * or a moment opened without a reference — where a yellow strip at the top
 * of an otherwise blank page reads as a page that broke rather than a page
 * waiting for a choice you have not made yet.
 *
 * AN EMPTY STATE WITH NO EXIT IS A DEAD END. `action` is optional because
 * some genuinely have none, but where the product can name the next screen
 * it should put the door in the room rather than describe where the door is.
 *
 * @param {object}  o
 * @param {string}  o.mark   icon name for the round mark
 * @param {string}  o.title  one line, sentence case, no full stop
 * @param {string} [o.body]  one or two sentences
 * @param {Node}   [o.action] a button or link
 */
export function emptyState({ mark, title, body, action }) {
  return el('div.empty', [
    mark ? el('div.empty-mark', icon(mark, { size: 26 })) : null,
    el('div.empty-t', title),
    body ? el('p', body) : null,
    action || null,
  ].filter(Boolean));
}

export function field(labelText, control, help) {
  const id = control.id || `f${Math.random().toString(36).slice(2, 8)}`;
  control.id = id;
  return el('div.field', [
    /* No label element at all when there is no label. `field('', …)` — which
     * is how Help asks its one question, the card heading having asked it
     * already — was rendering an empty block with a bottom margin, so the
     * control sat under a gap with nothing above it. An empty <label for> is
     * also a label a screen reader announces as nothing. */
    labelText ? el('label', { for: id, text: labelText }) : null,
    control,
    help ? el('div.help', help) : null,
  ].filter(Boolean));
}

export function input(name, attrs = {}) {
  return el('input', { name, ...attrs });
}

export function select(name, options, value) {
  const node = el('select', { name });
  for (const option of options) {
    const { value: v, text } = typeof option === 'string' ? { value: option, text: label(option) } : option;
    node.append(el('option', { value: v, text, selected: v === value }));
  }
  if (value !== undefined) node.value = value;
  return node;
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * A BUTTON WHOSE REQUEST FAILS MUST NOT SIT THERE LOOKING FINE.
 *
 * `form()` was fixed for exactly this and buttons were left: a handler that
 * returns a promise had it dropped on the floor, so anything that threw
 * inside one with no `catch` of its own was an unhandled rejection. The
 * press did nothing, said nothing, and left somebody pressing it again —
 * which is the worst available outcome, because the next press might be
 * the one that works and sends the thing twice.
 *
 * "History" on a card is the plainest case. It fetches the trail and opens
 * a dialog; if the fetch fails, the button is simply dead. Nobody reports
 * that as a bug, because it looks like a button they misunderstood.
 *
 * SO THE CONTROL OWNS IT, not the sixty handlers. Three things, all of them
 * the same three `form()` does:
 *
 *   the press is heard — disabled and `aria-busy` while the work is out,
 *   which is also the only thing on screen saying anything is happening;
 *
 *   it cannot be pressed twice into the same request;
 *
 *   and a failure nobody caught lands on the screen rather than only in
 *   the console. This is a LAST RESORT and not the place to handle it:
 *   most handlers here catch and say something specific, and this is for
 *   the one that does not.
 *
 * A HANDLER THAT RETURNS NOTHING IS UNTOUCHED, which is nearly all of them.
 * No await, no disable, no change in timing — so a synchronous press still
 * happens inside the same tick and nothing that depends on that moves.
 * ──────────────────────────────────────────────────────────────────────────
 */
export function button(text, onclick, variant) {
  let running = false;
  const node = el(`button${variant ? '.' + variant : ''}`, {
    type: 'button',
    text,
    onclick: typeof onclick === 'function'
      ? (event) => {
          if (running) return undefined;
          const result = onclick(event);
          /* Only a thenable gets the treatment. Everything else has already
           * finished by the time we are back here. */
          if (!result || typeof result.then !== 'function') return result;
          running = true;
          /*
           * ─────────────────────────────────────────────────────────
           * `aria-disabled`, NOT `disabled` — BECAUSE `disabled` BLURS.
           *
           * Setting `disabled` on the button somebody is standing on takes
           * the keyboard off it then and there, and the browser puts it on
           * `<body>`. Re-enabling does not undo that. So every async press
           * in the product threw the keyboard away for the length of the
           * call and then left it there, and it happened BEFORE any redraw,
           * which is why the floor in `mount()` could not catch it either:
           * by the time the screen was replaced, focus was already gone.
           *
           * Nothing was holding the second press off anyway — `running`
           * above already returns on it, and it does so before the handler
           * is reached. `disabled` was belt on top of braces, and the belt
           * was the thing doing the damage.
           *
           * `aria-disabled` says the same to a screen reader without
           * touching focus, and `.inactive` is the class the house already
           * styles for exactly this — see `blockWhen`.
           */
          node.setAttribute('aria-disabled', 'true');
          node.setAttribute('aria-busy', 'true');
          node.classList.add('inactive');
          return result
            .catch((error) => {
              toast(error?.message || 'That did not go through.', 'bad');
              console.error(error);
            })
            .finally(() => {
              running = false;
              /* A press that redraws the screen leaves no button to put
               * back; restoring one would be guesswork. */
              if (!node.isConnected) return;
              node.removeAttribute('aria-disabled');
              node.removeAttribute('aria-busy');
              node.classList.remove('inactive');
            });
        }
      : onclick,
  });
  return node;
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * WHERE THE FOCUS GOES WHEN THE ROW UNDER IT IS DELETED.
 *
 * Nothing throws when you get this wrong. The row leaves, focus falls to
 * <body>, and every subsequent keystroke goes nowhere — so a colleague
 * resolving a conversation ejects every keyboard operator in the queue, at
 * once, silently. It is the failure that makes a list unusable rather than
 * merely non-compliant, and it is invisible to every test that asks whether
 * the right row was removed.
 *
 * The W3C authoring practices put it plainly: if such events "are not
 * managed to set focus on the button that triggered the dialog or on the
 * list item following the deleted item, browsers move focus to the body
 * element, effectively causing a loss of focus."
 *
 * THE ORDER IS NOT NEGOTIABLE: announce, remove, re-index, focus. Announcing
 * after the removal describes a row that is no longer there; focusing before
 * re-indexing focuses a row whose position attributes are a lie.
 *
 * THE TARGET, in order, from three sources that independently agree:
 *   1. the control that triggered it, if it survived — Atlassian: "focus
 *      should move to the original trigger element whenever possible";
 *   2. otherwise the row that now sits at the removed index, which is the
 *      NEXT row, in the same column;
 *   3. otherwise the row before it — Primer: "if there is no other comment,
 *      use the previous comment";
 *   4. otherwise the thing that names the list, which must be able to take
 *      focus programmatically and must not join the tab order.
 *
 * @param {object} o
 * @param {Element} o.list      The container the rows live in.
 * @param {string}  o.rowSel    Selector matching a row, e.g. '[role=row]'.
 * @param {number}  o.index     The index the removed row HAD.
 * @param {Element} [o.trigger] The control that was pressed, if any.
 * @param {string}  [o.colSel]  Selector for the cell/control to land on
 *                              within the row. Omit to focus the row itself.
 * @param {Element} [o.fallback] What names the list — a heading, usually.
 * @returns {Element|null} What actually took focus, for a test to assert on.
 */
export function focusAfterRemoval({ list, rowSel, index, trigger, colSel, fallback }) {
  const canTake = (node) => {
    if (!node || !node.isConnected) return false;
    /* offsetParent is null for display:none and for position:fixed, so the
     * rect is the honest test of "is this actually on the screen". */
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  if (canTake(trigger)) { trigger.focus(); return trigger; }

  const rows = list ? [...list.querySelectorAll(rowSel)] : [];
  const pick = rows[index] ?? rows[index - 1] ?? null;
  if (pick) {
    const target = colSel ? pick.querySelector(colSel) ?? pick : pick;
    /* A row is only focusable if something made it so. Rather than refuse,
     * make it focusable without putting it in the tab order — a roving
     * tabindex list is about to set this anyway, and a list that has not
     * adopted one still gets a landing place instead of <body>. */
    if (!target.hasAttribute('tabindex') && !FOCUSABLE.test(target.tagName)) {
      target.setAttribute('tabindex', '-1');
    }
    target.focus();
    return target;
  }

  if (canTake(fallback)) {
    if (!fallback.hasAttribute('tabindex')) fallback.setAttribute('tabindex', '-1');
    fallback.focus();
    return fallback;
  }
  return null;
}

const FOCUSABLE = /^(A|BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/;

/**
 * ──────────────────────────────────────────────────────────────────
 * WHERE THE KEYBOARD GOES WHEN A FORM BECOMES ITS OWN RECEIPT.
 *
 * Six forms replace themselves with a card saying what happened, and the
 * button that was pressed goes with them. Focus fell to `<body>`: a screen
 * reader announced nothing at all, and somebody working by keyboard was
 * returned to the top of the document with no word that it had sent.
 *
 * The receipt's heading is the sentence worth hearing, so that is what takes
 * focus. `tabindex="-1"` makes it a landing place without making it a new
 * stop on the way through the page.
 *
 * @param {Element} host  what the receipt was mounted into
 * @returns {Element|null} what took focus, for a probe to assert on
 */
/**
 * ──────────────────────────────────────────────────────────────────
 * THE CONTROL A DIALOG WAS OPENED FROM, SO IT CAN BE HANDED BACK TO.
 *
 * A `<dialog>` closed with `close()` normally returns focus by itself — but
 * only while it is still in the document, and the two modals here are
 * REMOVED in the same breath, so the browser has nothing to hand back to and
 * the keyboard lands on `<body>`.
 *
 * Call this before `showModal()`; call what it returns on every way out.
 * The opener names itself with `data-keep` where it has one, because a
 * modal that writes something redraws the screen behind it and the button
 * is a new node by the time the dialog shuts. Where it does not, the
 * original node is used if it survived — and where neither holds, focus is
 * left alone rather than thrown somewhere arbitrary.
 *
 * @returns {Function} call on close to put the keyboard back
 */
/**
 * ──────────────────────────────────────────────────────────────────
 * HOLD A CONTROL DOWN FOR THE LENGTH OF A CALL, WITHOUT LOSING THE PERSON.
 *
 * `node.disabled = true` is the obvious way to stop a second press, and it
 * takes the keyboard off the control then and there — a disabled element
 * cannot hold focus, so the browser moves to `<body>`. Re-enabling does
 * not undo that. Every verb in the product that went dead for a round trip
 * and then came back did this: the star, the handshake, the stage picker,
 * Send. The press worked, the screen was right, and the keyboard was gone.
 *
 * It is invisible to a pointer and total for a keyboard, which is why it
 * survived every probe: a synthetic `.click()` has no focus to lose.
 *
 *     const release = heldDown(send);
 *     try { await … } finally { release(); }
 *
 * Gives it back only if nothing else has claimed it, so a handler that
 * moves focus somewhere deliberate still wins.
 *
 * @param {HTMLElement} node the control to hold down
 * @returns {Function} call to let it go
 */
export function heldDown(node) {
  const hadIt = document.activeElement === node;
  node.disabled = true;
  return () => {
    if (!node || !node.isConnected) return;
    node.disabled = false;
    if (hadIt && document.activeElement === document.body) node.focus();
  };
}

export function openedFrom() {
  const from = document.activeElement;
  const key = from?.dataset?.keep ?? null;
  return () => {
    const back = (key ? document.querySelector(`[data-keep="${CSS.escape(key)}"]`) : null)
      ?? (from?.isConnected ? from : null);
    if (back && typeof back.focus === 'function' && back !== document.body) back.focus();
  };
}

export function landOn(host) {
  const head = host?.querySelector?.('h1, h2, h3') ?? host;
  if (!head || typeof head.focus !== 'function') return null;
  if (!head.hasAttribute('tabindex')) head.setAttribute('tabindex', '-1');
  head.focus();
  return head;
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * A BUTTON THAT CANNOT BE PRESSED YET, AND SAYS WHY WHEN YOU PRESS IT.
 *
 * `disabled` is the obvious way to write this and it is the wrong one. A
 * disabled button cannot be focused, cannot be hovered, and carries no
 * tooltip, so the one question it provokes — "why not?" — is the one
 * question it is incapable of answering. The person is left comparing a
 * grey button against a form, guessing which field it is waiting on.
 *
 * So: `aria-disabled` instead. The button keeps its place in the tab order
 * and keeps its hover, a screen reader still announces it and now announces
 * it as unavailable, and pressing it does not run the handler — it says the
 * reason out loud instead.
 *
 * THIS IS NOT FOR THE IN-FLIGHT CASE, and that distinction is measured
 * rather than assumed. A button disabled for 300ms while its own request is
 * out is a loading state, not a blocker; it has nothing to explain, and the
 * thing that would have justified changing it — focus falling to <body>
 * when the element is disabled — does not happen: `tools/busy.probe.html`
 * focuses a button, presses it, and finds `document.activeElement` still on
 * the button while it is disabled and still there afterwards. `button()`
 * and `form()` keep using `disabled` for that, on purpose.
 *
 *     blockWhen(save, dirty ? null : 'Nothing has changed yet.');
 *
 * Pass null to free it again. Safe to call on every redraw.
 * ──────────────────────────────────────────────────────────────────────────
 */
export function blockWhen(node, reason) {
  if (!node) return node;

  if (!reason) {
    node.removeAttribute('aria-disabled');
    node.classList.remove('inactive');
    node.removeAttribute('data-blocked');
    return node;
  }

  node.setAttribute('aria-disabled', 'true');
  node.classList.add('inactive');
  node.dataset.blocked = reason;

  /*
   * ONE LISTENER, IN THE CAPTURE PHASE, ADDED ONCE.
   *
   * Capture, because it has to stop the press before the button's own
   * handler sees it — `button()` attaches its handler in the bubble phase.
   * Once, because this is called on every redraw and a listener per redraw
   * is a toast per redraw by the end of an afternoon; the flag is on the
   * node rather than in a WeakSet so it survives being read in a debugger.
   */
  if (!node.dataset.blockWired) {
    node.dataset.blockWired = '1';
    node.addEventListener('click', (event) => {
      if (node.getAttribute('aria-disabled') !== 'true') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      toast(node.dataset.blocked || 'Not available yet.', 'warn');
    }, true);
    /* Enter and Space on a focused button fire a click, so the listener
     * above covers the keyboard too — except that a <button> inside a form
     * also submits on Enter without one. preventDefault on the click stops
     * that, which is why this is preventDefault and not only a return. */
  }
  return node;
}

/**
 * A form whose submit handler gets a plain object of its named fields.
 *
 * Trimmed on the way out. The API trims too — this is so the screen agrees
 * with it about whether a field is empty before it asks.
 */
/**
 * ──────────────────────────────────────────────────────────────────────────
 * THIRTY-EIGHT FIELDS YOU MUST FILL IN, AND NOTHING THAT SAID SO.
 *
 * Every form in the product marks its required controls with the `required`
 * attribute, which the browser enforces — and until this function, that was
 * the ONLY place the fact existed. Nobody learned which fields they had to
 * fill in by looking at the form; they learned it by submitting and being
 * stopped. That is a native bubble on one field at a time, on the field the
 * browser happens to reach first, after the press. WCAG 3.3.2 asks for the
 * instruction to be there before the press, and the plainer argument is
 * that a form should be readable before it is submitted.
 *
 * IT MARKS THE OPTIONAL ONES, NOT THE REQUIRED ONES, BECAUSE THAT IS THE
 * SHORTER LIST. Our forms are mostly-required: four of five on Careers and
 * Billing, three of four on Sign up, Contact and Help, three of three on
 * Accept invite, two of two on Replies. Asterisking the required fields
 * would put a mark on nearly every row of nearly every form — decoration
 * that says almost nothing, because the exception is what carries the
 * information. One word on the one field somebody can skip says more.
 *
 * AND IT IS A WORD. `controls.css` carried a `.req` rule — a red asterisk —
 * that nothing had ever written. It is deleted along with this change, and
 * it should be: a coloured glyph is the one thing the house rule about
 * redundant signals is aimed at. "(optional)" is in the accessible name
 * too, so it is announced with the label rather than left to a symbol a
 * screen reader reads as "star".
 *
 * A FORM WITH NOTHING REQUIRED IS LEFT ALONE. There is no distinction to
 * draw there, and marking all five fields optional is the same noise as
 * asterisking all five.
 * ──────────────────────────────────────────────────────────────────────────
 */
function markOptionalFields(node) {
  const controls = [...node.querySelectorAll('.field > :is(input, select, textarea)')]
    .filter((c) => c.type !== 'hidden');
  if (!controls.some((c) => c.required)) return;
  for (const control of controls) {
    if (control.required) continue;
    /*
     * A SELECT IS NOT SKIPPABLE UNLESS IT CAN BE LEFT AT NOTHING.
     *
     * This rule reads "optional" out of the absence of `required`, and on a
     * dropdown that is the wrong reading: a select with no empty option
     * always submits something, so there is nothing to skip. Left to infer,
     * it put "Sign in with (optional)" on the control that chooses between
     * an email address and a mobile number — which is not optional, is not
     * even skippable, and was the first thing on the page.
     */
    if (control.tagName === 'SELECT'
        && ![...control.options].some((o) => o.value === '')) continue;
    /* A mark nobody can see is a mark that goes stale unwatched: a field
       hidden at build time may be shown later under different rules. */
    if (control.closest('[hidden]')) continue;
    /*
     * ONCE, NOT TWICE. Six fields across the public forms already open
     * their help line with the word — "Optional. It tells us what you sell
     * before we call." — and a label mark on top of that reads as a stutter
     * on the one field of the form anybody was going to pause over. The
     * help line says it better anyway, because it says WHY in the same
     * breath. So the rule is that a skippable field states the fact once,
     * and the label is where it goes only if nothing else said it.
     *
     * Checked by reading the rendered help line rather than by keeping a
     * list of which fields have one: those sentences live in five page
     * files that are being rewritten on another branch, and a list would
     * be wrong the moment one of them changes.
     */
    const help = control.parentElement.querySelector(':scope > .help');
    if (help && /\boptional\b/i.test(help.textContent)) continue;
    /* `field()` is the only thing that makes this shape, and it writes at
       most one label. A field asked without one (Help's single question,
       where the card heading asked it already) has nothing to append to. */
    const label = control.parentElement.querySelector(':scope > label');
    if (!label || label.querySelector('.opt')) continue;
    label.append(' ', el('span.opt', { text: '(optional)' }));
  }
}

export function form(children, onSubmit) {
  /*
   * ONE SUBMISSION PER PRESS.
   *
   * The handler was called and its promise dropped on the floor, so a
   * double-click sent the form twice — two invitations to the same
   * colleague, two keys added, two of whatever the form makes — and
   * anything that threw inside it with no `catch` of its own was an
   * unhandled rejection: a button that did nothing, said nothing, and left
   * somebody pressing it again.
   *
   * The button is disabled while the request is out and marked busy, which
   * is also the only thing on the screen that says the press was heard at
   * all. If the screen redraws on success the button is gone by then, and
   * putting it back is skipped rather than guessed at.
   */
  let sending = false;
  const node = el('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      if (sending) return;
      sending = true;
      const submit = node.querySelector('button[type=submit], input[type=submit]');
      /* Same trap as `button()` above: disabling the focused control blurs
       * it to <body>, and on the failure path the form is still there to
       * come back to. */
      const hadIt = submit && document.activeElement === submit;
      if (submit) { submit.disabled = true; submit.setAttribute('aria-busy', 'true'); }
      try {
        await onSubmit(read(node), node);
      } catch (error) {
        /* A LAST RESORT, NOT THE PLACE TO HANDLE IT. Most of these handlers
         * catch and say something specific; this is for the one that does
         * not, so the failure is on screen rather than only in the console. */
        toast(error?.message || 'That did not go through.', 'bad');
        console.error(error);
      } finally {
        sending = false;
        if (submit && submit.isConnected) {
          submit.disabled = false;
          submit.removeAttribute('aria-busy');
          if (hadIt && document.activeElement === document.body) submit.focus();
        }
      }
    },
  }, children);
  markOptionalFields(node);
  return node;
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * WHERE THE CARET WAS, REMEMBERED RATHER THAN READ BACK.
 *
 * Every control that puts something INTO a box somebody is typing in needs
 * this, and asking the box at click time looks equivalent and is not: a
 * textarea that has never been focused reports a caret at 0, so the first
 * thing anybody does \u2014 click a variable, or an emoji, without clicking into
 * the words first \u2014 lands it in front of their first word instead of after
 * their last. Tracked here, and left null until a caret has genuinely been
 * put somewhere, because null is the only state that can honestly mean
 * \u201cthe end\u201d.
 *
 * One copy, because three screens each doing it slightly differently is how
 * one of them eventually drops somebody's draft.
 * ──────────────────────────────────────────────────────────────────────────
 */
export function caretTracker(box) {
  let caret = null;
  const remember = () => { caret = [box.selectionStart, box.selectionEnd]; };
  for (const event of ['focus', 'click', 'keyup', 'select']) {
    box.addEventListener(event, remember);
  }
  return {
    /** Replaces the selection, or inserts at the caret. Returns where it ends. */
    insert(text) {
      const length = box.value.length;
      const [at, to] = caret ?? [length, length];
      const from = Math.min(at, length);
      const until = Math.min(Math.max(to, from), length);
      box.value = box.value.slice(0, from) + text + box.value.slice(until);
      const after = from + text.length;
      caret = [after, after];
      box.focus();
      box.setSelectionRange(after, after);
      return after;
    },
    /** For a caller that replaced the whole value behind our back. */
    reset() { caret = null; },
  };
}

export function read(formNode) {
  const out = {};
  for (const control of formNode.querySelectorAll('[name]')) {
    out[control.name] =
      control.type === 'checkbox'
        ? control.checked
        : typeof control.value === 'string'
          ? control.value.trim()
          : control.value;
  }
  return out;
}

/* --- feedback ------------------------------------------------------------ */

/*
 * THE LIVE REGION IS CREATED ONCE AND NEVER REMOVED.
 *
 * A screen reader watches `aria-live` nodes that were in the document before
 * the change; a node inserted together with its own text is, in most of
 * them, announced unreliably or not at all. The previous toast appended a
 * fresh div to the body each time, so every confirmation this product gives
 * — "Closed.", "Handed to Jo Mara." — was silent for anybody not looking at
 * the screen, which is precisely the audience a confirmation exists for.
 */
let region = null;

function toastRegion() {
  if (region?.isConnected) return region;
  region = el('div.toast-region', {
    /*
     * `polite` waits for a gap in speech, which is right: these report
     * something the person just did and nothing is waiting on them. The one
     * exception is handled per-toast — see `role` below.
     */
    'aria-live': 'polite',
    'aria-atomic': 'false',
  });
  document.body.append(region);
  return region;
}

const TOAST_MARK = { good: 'check', warn: 'triangle-alert', bad: 'circle-alert' };

/*
 * THREE AT A TIME, OLDEST OUT FIRST.
 *
 * A bulk action over forty conversations can fire forty of these. Unbounded,
 * they fill the window bottom to top and the page disappears behind its own
 * confirmations; the fortieth is also the only one anybody could act on, and
 * it is the one off the top of the screen.
 */
const MAX = 3;
const LIFE = 4000;

/*
 * TWO KINDS OF TOAST STAY UNTIL THEY ARE DISMISSED, AND IT IS NOT A STYLE
 * CHOICE EITHER TIME.
 *
 *   A FAILURE. House rule: errors and warnings never auto-dismiss. A message
 *   saying the thing you asked for did not happen is the one message nobody
 *   can afford to have scroll past them while they were looking at the row
 *   it was about.
 *
 *   ANYTHING CARRYING AN ACTION. WCAG 2.2.1 Timing Adjustable: a time limit
 *   on an interaction is only allowed if it can be turned off, adjusted or
 *   extended. An undo that expires in nine seconds is a time limit on a
 *   decision, and "hover to pause" does not satisfy it — a pointer user who
 *   is reading rather than hovering still loses the offer, and a keyboard
 *   user has no hover at all.
 *
 * Both get a real close button instead, which is also the only way a
 * keyboard user could ever dismiss one: the whole-surface click this used to
 * rely on is not reachable from a keyboard.
 */
const PERSISTENT = (tone, action) => tone === 'bad' || tone === 'warn' || !!action;

/**
 * @param {object} [options]
 * @param {{ text: string, onclick: Function }} [options.action]
 *   ONE WAY BACK, OFFERED WHERE THE THING HAPPENED.
 *
 *   A confirmation that something changed and a way to change it back are the
 *   same thought, and splitting them is what makes an undo useless: by the
 *   time somebody has found the control that reverses it, they have already
 *   had to work out what "it" was. This is for actions a person can take by
 *   accident — a card dropped in the wrong lane — and not for every write.
 *
 *   It DOES NOT EXPIRE when it carries one. Four seconds is the right life
 *   for a message to read and no life at all is the right one for a decision
 *   to make — see PERSISTENT above for why that is WCAG 2.2.1 and not
 *   generosity. Pass an explicit `life` to override, and have a reason.
 * @param {number} [options.life] Milliseconds before it leaves by itself.
 */
export function toast(text, tone = 'good', { action = null, life = null } = {}) {
  const host = toastRegion();
  while (host.children.length >= MAX) host.firstElementChild.remove();

  const node = el(`div.toast.${tone}`, {
    /*
     * A FAILURE INTERRUPTS; A SUCCESS WAITS ITS TURN. `alert` is assertive
     * and cuts across whatever is being read — justified when the thing the
     * person asked for did not happen, and rude for "Noted."
     */
    role: tone === 'bad' ? 'alert' : 'status',
  }, [
    icon(TOAST_MARK[tone] || 'info', { size: 15 }),
    el('span.toast-t', text),
  ]);

  let gone = false;
  /*
   * WHERE THE KEYBOARD CAME FROM, IF IT CAME INTO THE TOAST AT ALL.
   *
   * A toast with no clock has a close button, and somebody reaching it by
   * keyboard has tabbed out of whatever they were doing. Dismissing it then
   * removed the node from under their focus and left them on `<body>`, at
   * the top of the document.
   *
   * `relatedTarget` on `focusin` is the element focus is LEAVING, which is
   * exactly the place to go back to — and it is only recorded when focus
   * arrives from outside the toast, so tabbing within it does not overwrite
   * the way home.
   */
  let cameFrom = null;
  node.addEventListener('focusin', (event) => {
    if (!node.contains(event.relatedTarget)) cameFrom = event.relatedTarget;
  });

  const dismiss = () => {
    if (gone) return;
    gone = true;
    const hadIt = node.contains(document.activeElement);
    node.classList.add('going');
    /* Only when the toast actually held the keyboard. A toast that times
     * out while somebody is typing must not move their cursor. */
    if (hadIt && cameFrom?.isConnected) cameFrom.focus();
    /* Driven by the animation rather than a second timer, so the node leaves
     * when the exit actually finishes — and immediately under reduced
     * motion, where the animation is turned off and never fires. */
    const done = () => node.remove();
    node.addEventListener('animationend', done, { once: true });
    setTimeout(done, 400);
  };

  /*
   * CLICK TO DISMISS, AND THE POINTER PAUSES THE CLOCK. Four seconds is
   * enough to read six words and not enough to read a sentence somebody
   * stopped to read, and a message that disappears while being read is worse
   * than no message.
   */
  node.onclick = dismiss;
  /* The undo is INSIDE a thing whose whole surface dismisses, so the press
   * that takes the offer must not also be the press that throws it away. */
  if (action) {
    const act = el('button.toast-do', {
      type: 'button',
      text: action.text,
      onclick: (event) => { event.stopPropagation(); dismiss(); action.onclick(); },
    });
    node.append(act);
  }
  if (life != null || !PERSISTENT(tone, action)) {
    let timer = setTimeout(dismiss, life ?? LIFE);
    /*
     * THE POINTER PAUSES THE CLOCK, AND LEAVING RESTARTS IT IN FULL. The
     * first version restarted it at 1200ms, which meant stopping to read
     * gave you LESS time than not stopping — the opposite of what pausing
     * on hover is for.
     */
    node.onmouseenter = () => clearTimeout(timer);
    node.onmouseleave = () => { timer = setTimeout(dismiss, life ?? LIFE); };
  } else {
    /* No clock, so it needs a way out that is not "click anywhere on it":
     * that gesture is invisible and unreachable without a pointer. */
    const close = el('button.toast-x', {
      type: 'button',
      'aria-label': `Dismiss: ${text}`,
      onclick: (event) => { event.stopPropagation(); dismiss(); },
    }, icon('x', { size: 14 }));
    node.append(close);
  }

  host.append(node);
  return dismiss;
}

/**
 * Ask before doing something that cannot be taken back.
 *
 * A REAL DIALOG, NOT `confirm()`. The native one is a grey browser chrome bar
 * that cannot hold a sentence worth reading, renders differently on every
 * platform, and — the part that matters — blocks the whole tab, so nothing
 * behind it can finish rendering while it is open. `<dialog>` gives the two
 * things that made `confirm()` worth using anyway, focus trapping and Escape,
 * without any of that.
 *
 * Resolves true only on the confirm button. Escape, the backdrop and Cancel
 * all resolve false, because every route out of a dialog that is not the
 * button must mean no.
 */
export function confirmDialog({
  title, body, confirmText = 'Confirm', cancelText = 'Cancel', tone = 'danger',
  /*
   * 460px IS A WIDTH FOR A QUESTION, not for a table.
   *
   * Every dialog here asks something in two lines and offers two
   * buttons, and 460px is right for that. One of them now carries a
   * four-column list of accounts, and at 460px the follower column and
   * the post count start fighting over the same 80px. A second dialog
   * component for one extra measurement would be worse: same furniture,
   * same focus handling, same three ways out, maintained twice.
   */
  wide = false,
}) {
  return new Promise((resolve) => {
    const lines = [].concat(body || []);
    const confirmButton = el(`button${tone ? '.' + tone : ''}`, { type: 'button', text: confirmText });
    /*
     * NO CANCEL BUTTON WHEN THERE IS NOTHING TO CANCEL. Passing an empty
     * cancelText used to render a blank one — a button with no label, which
     * is unreachable by anybody reading it out and a mystery to everybody
     * else. A dialog that only reports something needs one way out, not two.
     */
    const cancelButton = cancelText
      ? el('button.quiet', { type: 'button', text: cancelText })
      : null;

    const dialog = el(`dialog.modal${wide ? '.modal-wide' : ''}`, [
      el('h2', title),
      ...lines.map((line) => (line instanceof Node ? line : el('p', line))),
      el('div.row.modal-actions', [confirmButton, cancelButton].filter(Boolean)),
    ]);

    /*
     * EVERY WAY OUT GOES THROUGH ONE FUNCTION, and none of them waits on the
     * `close` event. Hanging the promise off `close` alone looked tidier and
     * silently never resolved under a headless Chrome — leaving the caller
     * awaiting forever and the dialog stuck on screen. A promise that may
     * never settle is a worse bug than a line of repetition, so the paths
     * resolve themselves and `close` is only a backstop for a route out that
     * is not one of them.
     */
    const handBack = openedFrom();
    let settled = false;
    const finish = (answer) => {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      handBack();
      resolve(answer);
    };

    confirmButton.onclick = () => finish(true);
    if (cancelButton) cancelButton.onclick = () => finish(false);
    /* Clicking the backdrop lands on the dialog element itself, never on its
     * children — so this is a backdrop click and not a stray one inside. */
    dialog.onclick = (event) => { if (event.target === dialog) finish(false); };
    /* Escape. Cancelled so the browser does not also close it from under the
     * handler, which would run `finish` twice on two different paths. */
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); finish(false); });
    dialog.addEventListener('close', () => finish(false));

    document.body.append(dialog);
    dialog.showModal();
    /* The safe button, not the dangerous one, holds the focus a stray Enter
     * would land on. With no cancel there is nothing dangerous to land on. */
    /*
     * AND FOCUSING IT MUST NOT SCROLL THE DIALOG TO ITS OWN FOOTER.
     *
     * A plain `.focus()` brings the focused element into view, and the
     * safe button is the LAST thing in the dialog. On a laptop the whole
     * dialog fits and nothing moves. On a phone it does not fit, so the
     * browser scrolled the dialog to the bottom before the person had
     * seen any of it.
     *
     * Measured on "Hand over from …" at 320×568: 920px of content in a
     * 532px box, opening at scrollTop 388 of 388 — the floor. The title,
     * the sentence saying where the work goes, and THE PICKER THAT SAYS
     * WHO GETS IT were all above the top edge, at y=-274, with nothing on
     * screen to suggest they existed. The dialog opened on its own
     * footer, on the one screen in the product whose entire question is
     * "who".
     *
     * `preventScroll` keeps the focus decision and drops the side effect;
     * the explicit reset covers a dialog that something else has already
     * moved. Every long dialog on a phone gets this, not just this one.
     */
    (cancelButton || confirmButton).focus({ preventScroll: true });
    dialog.scrollTop = 0;
  });
}

/**
 * A stack of grey lines the width of real text, for holding a space open.
 *
 * NOT ANNOUNCED. `aria-busy` on the region is the whole message for a screen
 * reader; reading out six grey rectangles is worse than silence. The widths
 * vary because a column of identical bars reads as a loading GRAPHIC, and
 * the thing it is standing in for is prose.
 */
function skelLines(n) {
  const widths = ['', '.w-80', '.w-60'];
  return el('div', { 'aria-busy': 'true', 'aria-label': 'Loading' },
    Array.from({ length: Math.max(1, n) },
      (_, i) => el(`div.skel.skel-line${widths[i % widths.length]}`)));
}

/**
 * Renders a loader, awaits the promise, then renders the result — or the error.
 *
 * Failure is a first-class state here because of what this prototype is for:
 * when the fixtures are swapped for the API, most of what we will be looking at
 * IS the failure, and a screen that renders a blank div on a 403 teaches us
 * nothing.
 *
 * A SKELETON, NOT THE WORD "LOADING". This used to mount `div.empty` holding
 * the text "Loading…", which is two problems in one element. It is an EMPTY
 * STATE — the element the product uses to say "there is nothing here" — doing
 * duty for "there is something here and it is on its way", so for a moment
 * every section claims to be empty. And a word gives the layout no height, so
 * the section is one line tall until the data lands and then jumps to twenty.
 * The skeleton machinery for this already existed in `css/display.css` and in
 * `page.js`; this function was the one path that did not use it.
 *
 * @param {object} [o]
 * @param {number|Node} [o.skeleton] How many lines to hold the space with, or
 *   a node shaped like what is coming. Pass the real shape where the shape is
 *   known — the point of a skeleton is that the layout does not move when the
 *   content arrives, and a generic three lines standing in for a table still
 *   moves it, only less.
 */
export async function loading(host, work, render, { skeleton = 3 } = {}) {
  mount(host, skeleton instanceof Node ? skeleton : skelLines(skeleton));
  try {
    render(await work());
  } catch (err) {
    /*
     * MARKED AS A FAILURE, not merely coloured red.
     *
     * A screen that crashed and a screen calmly reporting bad news were
     * rendering as the same element, which makes them indistinguishable to
     * somebody skimming and to anything checking the page automatically. One
     * of them needs an engineer and the other does not.
     */
    const failure = note('bad', err?.message || 'Something went wrong.');
    failure.classList.add('failed');
    failure.setAttribute('role', 'alert');
    /*
     * AND A WAY OUT OF IT.
     *
     * The failure was a dead end: a red paragraph, and the only move left
     * was to reload the whole page — which somebody has to think of, and
     * which costs them the lane, the search and the scroll position they
     * were in. Most of what goes wrong here is one request that did not
     * arrive, and the answer to that is to ask again. Thirty-two screens
     * fetch through this function, so the button belongs here and not in
     * any of them.
     */
    mount(host, el('div.retry', [
      failure,
      button('Try again', () => void loading(host, work, render), 'quiet.sm'),
    ]));
    console.error(err);
  }
}

/* --- proportion meter ----------------------------------------------------- */

/**
 * A part-to-whole bar: one row of segments, one row of named counts.
 *
 * COLOUR IS NEVER THE ONLY ENCODING. Every segment is named and counted in the
 * legend beneath it, so the bar is a shape you can scan and the legend is the
 * answer. That matters here beyond principle: the two colours that carry the
 * most weight are the good green and the bad red, and under deuteranopia they
 * separate by ΔE 6.2 — legible only because the labels, the 2px gaps and the
 * texture on `unclear` are doing the work alongside the hue.
 *
 * `tone` is a STATUS, not a series index: good / bad / warn / flat / unknown /
 * accent. Status colours are reserved and never recycled as "the fourth
 * colour", which is why this takes a tone name rather than a palette slot.
 *
 * Zero-count segments are dropped from the bar and kept in the legend. A
 * sliver one pixel wide is a lie about a category that has nothing in it, but
 * "unhappy 0" is worth reading.
 */
export function meter(segments) {
  const total = segments.reduce((sum, s) => sum + s.count, 0);

  return el('div.meter', [
    el('div.meter-bar', { role: 'img', 'aria-label': segments.map((s) => `${s.label} ${s.count}`).join(', ') },
      total === 0
        ? [el('div.meter-seg.flat', { style: 'flex:1' })]
        : segments.filter((s) => s.count > 0).map((s) =>
            /* Through the same panel as everything else, for the same
             * reason: a `title` here was an explanation shown to nobody. */
            explain(el(`div.meter-seg.${s.tone || 'flat'}`, { style: `flex:${s.count}` }),
              `${s.label}: ${s.count} of ${total}`))),

    el('ul.meter-key', segments.map((s) =>
      el('li', [
        el(`span.meter-dot.${s.tone || 'flat'}`, { 'aria-hidden': 'true' }),
        el('span.meter-label', s.label),
        el('span.meter-count', String(s.count)),
      ]))),
  ]);
}

/* --- numbers people quote ------------------------------------------------- */

/**
 * 2_100_000 -> "2.1M". For reach, which is the number this product argues
 * with and therefore the number that has to be readable at a glance.
 *
 * NOT `toLocaleString` with `notation: 'compact'`: that gives "2.1M" in
 * en-GB and "210万" in ja-JP, and the follower count beside a handle is read
 * as a magnitude rather than as a quantity in words. One format, so a column
 * of them lines up and can be compared down the page.
 */
export function compact(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  const value = Number(n);
  if (Math.abs(value) >= 1_000_000) return `${trim(value / 1_000_000)}M`;
  if (Math.abs(value) >= 1_000) return `${trim(value / 1_000)}k`;
  return String(Math.round(value));
}

/* One decimal, and not a trailing ".0" — "2.1M" and "3M", never "3.0M". */
const trim = (value) => String(Math.round(value * 10) / 10);

/**
 * A change against a baseline, as a signed percentage with a word.
 *
 * NEVER AN ARROW ALONE. Up is good for praise and bad for complaints, so the
 * caller says which way to read it; the glyph only says which way it moved.
 */
export function delta(count, previous, { goodWhen = 'up' } = {}) {
  if (previous === null || previous === undefined || count === null || count === undefined) {
    return el('span.delta.new', 'new');
  }
  if (previous === 0) return el('span.delta.up', 'new this week');
  const change = Math.round(((count - previous) / previous) * 100);
  if (change === 0) return el('span.delta.flat', 'level');
  const up = change > 0;
  /*
   * A MOVEMENT WITH NO VERDICT IS PRINTED WITHOUT ONE.
   *
   * This had two answers, good and bad, so a caller with nothing to claim
   * had to pick one anyway — and on Signals the fallback was `down`, which
   * painted a rise in the alarm red. "Oat milk, up 16%" was drawn in the
   * colour of a fire, two centimetres from its own bar, which was grey
   * because no mood dominates it. One row saying both things at once.
   *
   * `goodWhen: null` is the caller saying up and down carry no verdict here.
   * The number still moves and still says which way; it just stops claiming
   * that the direction is good news or bad.
   */
  const tone = goodWhen === null || goodWhen === 'neither'
    ? 'plain'
    : up === (goodWhen === 'up') ? 'good' : 'bad';
  return el(`span.delta.${tone}`, [
    el('span', { 'aria-hidden': 'true' }, up ? '▲' : '▼'),
    `${up ? '+' : ''}${change}%`,
  ]);
}

/* --- charts --------------------------------------------------------------- */

/**
 * One series over time, as columns.
 *
 * A SINGLE SERIES NEEDS NO LEGEND — the card's title names it, and a legend
 * box for one thing is furniture. Every column carries its day and value in
 * a tooltip, and the peak is labelled directly, because labelling all seven
 * is noise and labelling none makes the shape unreadable.
 *
 * The y-axis starts at zero. It is the only honest floor for a count, and
 * the trick of starting it elsewhere is how a 6% rise is drawn as a cliff.
 */
export function columns(values, {
  days = [], tone = 'accent', unit = '', axis = true,
  /*
   * A WEEK ON A CARD AND A WEEK ON A PAGE ARE NOT THE SAME CHART.
   *
   * Left off, this draws the sparkline it was written for: 90px tall,
   * capped at 520px, the thing that sits in the corner of a row. Turned
   * on, it draws the page's own chart — 170px, the full width of the
   * column up to 840px, columns capped so seven of them across a wide
   * panel stay columns rather than spreading into a wall.
   *
   * Both moment.html and word.html were drawing the card version in a
   * page-width panel: seven bars bunched into the left 520px of a 1136px
   * column with the range control at the far right of the same rule, and
   * on the word page 230px of void under them where `.wlchart`'s
   * line-chart floor was. One flag, because the difference between the
   * two is entirely a matter of where the chart is and not of what it
   * says.
   */
  tall = false,
} = {}) {
  /*
   * A NULL IS NOT A ZERO HERE EITHER, and this chart is where it matters
   * most: these seven bars sit on a card whose headline number is a count,
   * so a day nobody was listening on drawn as a day nobody spoke on is a
   * flat bar making a claim. A watched word added on Thursday has no
   * Monday. The slot is kept — the week has to stay seven columns wide or
   * the rows below it stop lining up — and the bar inside it is not drawn,
   * and the hover says which of the two it is.
   */
  const real = (v) => v !== null && v !== undefined && Number.isFinite(v);
  const peak = Math.max(...values.filter(real), 1);
  const peakAt = values.indexOf(peak);

  return el(`div.chart${tall ? '.tall' : ''}`, [
    el('div.chart-cols', values.map((value, i) => {
      const height = real(value) ? Math.max((value / peak) * 100, value > 0 ? 3 : 0) : 0;
      const column = real(value) && value > 0
        ? el(`div.chart-col.${tone}`, { style: `height:${height}%` })
        : null;
      /*
       * THE HOVER IS ON THE SLOT, NOT THE BAR, AND IT IS OURS.
       *
       * Two faults, and this chart is where they cost the most: a sparkline
       * carries no axis and no numbers but the peak, so the hover is the
       * ONLY way to read a day. It was a `title`, which wants a second of
       * stillness and gives nothing at all on a touch screen — and it was on
       * the BAR, which on a quiet day is three pixels tall. The reading for
       * the quietest day was the hardest one in the week to point at.
       */
      const when = days[i] ? dayLabel(days[i]) : `Day ${i + 1}`;
      return explain(el('div.chart-slot', [
        real(value) && i === peakAt ? el('span.chart-peak', String(value)) : null,
        column,
      ].filter(Boolean)), real(value)
        ? `${when}: ${value}${unit ? ` ${unit}` : ''}`
        : `${when}: not being counted`);
    })),
    /*
     * A STACK OF SPARKLINES SHARES ONE AXIS, PRINTED ONCE.
     *
     * Seven rows covering the same seven days printed the same three dates
     * seven times — twenty-one labels for three facts — and at sparkline
     * width each of them wrapped onto two lines, so a third of every row was
     * spent restating the week. Where the caller says the range in words,
     * the per-row axis is turned off and the days survive in the hover.
     */
    axis && days.length
      ? el('div.chart-axis', days.map((day, i) =>
          /*
           * FIRST, MIDDLE AND LAST — A FIXED AXIS, NOT THE PEAK.
           *
           * This used to label the peak column, which made every sparkline
           * in a stack of them carry a different middle date: seven rows
           * covering the same seven days, labelled 4 Dec, 3 Dec and 2 Dec.
           * The rows are there to be compared with each other, and an axis
           * that moves per row is an axis that has to be re-read per row.
           * The peak already announces itself — it is the tall one, and it
           * carries its own value above it.
           */
          el('span', i === 0 || i === days.length - 1 || i === Math.floor((days.length - 1) / 2)
            ? dayLabel(day)
            : '')))
      : null,
  ].filter(Boolean));
}

/**
 * Several series over time, stacked.
 *
 * A LEGEND IS ALWAYS PRESENT HERE, because identity is carried by colour and
 * colour alone is never an encoding this codebase ships. Segments keep a 2px
 * gap so adjacent fills do not read as one, and `unclear` is hatched as well
 * as grey — it survives a reader who sees no colour at all.
 */
export function stacked(rows, series, {
  unit = '', axis = true, peak: showPeak = true,
  /*
   * OFF ONLY WHERE SOMETHING BETTER IS ALREADY THERE. A legend for two or
   * more series is not optional — identity carried by colour alone is not
   * an encoding this codebase ships — so the flag does not mean "no key",
   * it means the caller is drawing one. The finding pages put a `meter()`
   * under this chart, which is the same four labels WITH their totals on
   * them; generating a second, numberless copy directly above it would be
   * the same row of words twice.
   */
  legend = true,
} = {}) {
  /*
   * A BUCKET NOBODY WAS COUNTING IN IS NOT A BUCKET OF ZEROES, and this
   * chart is read beside a count, so the difference is load-bearing: a
   * word added on Thursday has no Monday, and drawing Monday as a flat
   * empty column says nobody said it. The slot is kept — the window has
   * to stay the same number of columns wide or the axis stops lining up
   * — and nothing is drawn in it, and the hover says which of the two it
   * is. Same rule, same words, as `columns` above.
   */
  const live = (row) => row !== null && row !== undefined;
  const sum = (row) => series.reduce((n, s) => n + (row[s.key] ?? 0), 0);
  const totals = rows.map((row) => (live(row) ? sum(row) : null));
  const top = Math.max(...totals.filter((n) => n !== null), 1);
  const topAt = totals.indexOf(top);

  /* Taller and narrower than a sparkline. At sparkline height a four-part
   * stack is four stripes, and the shape of the week — the thing the chart
   * exists to show — is lost in them. */
  return el('div.chart.tall', [
    el('div.chart-cols', rows.map((row, i) => {
      const at = live(row) ? row.day : null;
      const when = at ? dayLabel(at) : `Point ${i + 1}`;
      if (!live(row)) {
        return explain(el('div.chart-slot'), `${when}: not being counted`);
      }
      const total = totals[i];
      const stack = total > 0
        ? el('div.chart-stack', { style: `height:${Math.max((total / top) * 100, 3)}%` },
            series.map((s) => {
              const value = row[s.key] ?? 0;
              if (value === 0) return null;
              return el(`div.chart-seg.${s.tone}`, { style: `flex:${value}` });
            }).filter(Boolean))
        : null;
      /*
       * ONE ANSWER PER BUCKET, NOT ONE PER SEGMENT.
       *
       * Per-segment was the wrong unit twice over. Nothing on this chart
       * prints a number — not the axis, not the columns — so the bucket's
       * TOTAL was the one fact it never gave anybody, and the way to ask for
       * a slice was to hit a two-pixel sliver with a pointer. The slot is the
       * full height of the column and the breakdown comes with it.
       */
      const breakdown = series
        .map((s) => ({ s, value: row[s.key] ?? 0 }))
        .filter((part) => part.value > 0)
        .map((part) => `${part.s.label} ${part.value}`)
        .join(', ');
      return explain(el('div.chart-slot', [
        /* THE TALLEST BUCKET SAYS WHAT IT IS, the way the plain column
           chart does. A stack carries no number anywhere else, and the
           peak is the one figure somebody reads off a chart without
           pointing at it. */
        showPeak && i === topAt && total > 0 ? el('span.chart-peak', String(total)) : null,
        stack,
      ].filter(Boolean)),
      `${when} · ${total}${unit ? ` ${unit}` : ''}${breakdown ? ` — ${breakdown}` : ''}`);
    })),
    /*
     * FIRST, MIDDLE AND LAST, the same three as `columns`. It printed only
     * the ends, which on a year of weeks left fifty columns between two
     * dates and no way to tell where March was. A null bucket still has a
     * day — the window knows its own shape even where nothing was counted
     * in it — so the axis is built from the days the caller passes on the
     * rows, falling back to blank where a bucket is missing entirely.
     */
    axis && rows.length
      ? el('div.chart-axis', rows.map((row, i) =>
          el('span', (i === 0 || i === rows.length - 1 || i === Math.floor((rows.length - 1) / 2))
            && live(row) ? dayLabel(row.day) : '')))
      : null,
    legend
      ? el('ul.meter-key', series.map((s) =>
          el('li', [el(`span.meter-dot.${s.tone}`), el('span.meter-label', s.label)])))
      : null,
  ].filter(Boolean));
}

/** "12 Mar". Short, because it sits under a column 30px wide. */
/**
 * ══════════════════════════════════════════════════════════════════════════
 *  TWO MONTHS, SIDE BY SIDE, AND ONE RANGE DRAWN ACROSS THEM.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * A pair of `<input type="date">` boxes is the cheap way to ask for a range
 * and it asks the wrong question. Somebody wanting "the last six weeks" has
 * to know today's date, count backwards, and type two strings in a format
 * the box did not show them — and the two boxes never say which days are
 * actually between the answers. Every booking site in the world settled this
 * the same way: show the days, let the range be drawn on them.
 *
 * TWO MONTHS BECAUSE ONE CANNOT SHOW A RANGE THAT CROSSES A MONTH, which
 * most interesting ranges do. The second month is not decoration; it is the
 * other half of the sentence.
 *
 * LOCAL DAYS ALL THE WAY DOWN. Everything here is built from `new Date(y, m,
 * d)` and formatted from the local getters — never `toISOString`, which is
 * UTC and silently hands back yesterday to anybody east of Greenwich. The
 * chart this feeds is local-day too; one clock, end to end.
 *
 *   from, to   `YYYY-MM-DD`, or null
 *   max        the last day that can be picked, `YYYY-MM-DD` (default today)
 *   onPick     called with (from, to) once BOTH ends are chosen
 */
const DAY_HEADS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function ymd(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function fromYmd(value) {
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
}

export function calendarRange({ from = null, to = null, max = null, onPick = null } = {}) {
  const today = new Date();
  const last = fromYmd(max) ?? new Date(today.getFullYear(), today.getMonth(), today.getDate());
  /* The anchor is the half-made range: one end chosen, waiting for the
     other. It is separate from `from`/`to` so that abandoning a half-made
     pick leaves the old range exactly as it was. */
  let anchor = null;
  let hover = null;
  let focused = fromYmd(from) ?? last;
  /* The left-hand month. Opened on the month the range STARTS in, because
     that is the end somebody is most likely to be changing; the right-hand
     month is always the one after it. */
  let shown = new Date(focused.getFullYear(), focused.getMonth(), 1);

  const grids = el('div.calmonths');
  const node = el('div.cal', grids);

  const ends = () => {
    if (anchor && hover) return [anchor, hover].sort((a, b) => a - b);
    if (anchor) return [anchor, anchor];
    const a = fromYmd(from);
    const b = fromYmd(to);
    return a && b ? [a, b] : a ? [a, a] : null;
  };

  const sameDay = (a, b) => a && b && a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  function choose(day) {
    if (!anchor) { anchor = day; hover = null; paint(); return; }
    const [a, b] = [anchor, day].sort((x, y) => x - y);
    anchor = null;
    hover = null;
    from = ymd(a);
    to = ymd(b);
    paint();
    onPick?.(from, to);
  }

  function step(days) {
    const next = new Date(focused.getFullYear(), focused.getMonth(), focused.getDate() + days);
    if (next > last) return;
    focused = next;
    /* FOLLOW THE FOCUS ACROSS THE FOLD. Arrowing off the end of the right
       month used to move a focus ring onto a day that was not drawn. */
    const left = new Date(shown);
    const right = new Date(shown.getFullYear(), shown.getMonth() + 1, 1);
    const month = new Date(focused.getFullYear(), focused.getMonth(), 1);
    if (month < left) { shown = month; draw(); }
    else if (month > right) {
      shown = new Date(month.getFullYear(), month.getMonth() - 1, 1);
      draw();
    } else paint();
    node.querySelector('.calday[tabindex="0"]')?.focus();
  }

  function monthBlock(first, side) {
    const year = first.getFullYear();
    const month = first.getMonth();
    const canBack = side === 'left';
    /* The right month is always `left + 1`, so moving forward past the last
       pickable month is the only move that has to be refused. */
    const canOn = side === 'right'
      && new Date(year, month + 1, 1) <= new Date(last.getFullYear(), last.getMonth(), 1);

    /*
     * THE ARROW REBUILDS THE THING IT IS STANDING ON.
     *
     * Paging the months is the one move here that genuinely has to replace
     * every cell — and the arrow is one of them, so pressing it destroys
     * the button under the cursor. The press itself completes (`click` has
     * already fired by then), but the keyboard was left on `<body>`:
     * somebody tabbing to "earlier months" and pressing Enter got one
     * month back and then found themselves at the top of the document.
     *
     * `data-nav` is how the replacement is found again. It cannot be the
     * class, because both arrows are `.calnav` and the two of them page in
     * opposite directions.
     */
    const page = (to, which) => {
      shown = to;
      draw();
      grids.querySelector(`.calnav[data-nav="${which}"]`)?.focus();
    };
    const head = el('div.calhead', [
      canBack
        ? el('button.calnav', {
            type: 'button', 'aria-label': 'Earlier months', text: '\u2039', 'data-nav': 'back',
            onclick: () => page(new Date(year, month - 1, 1), 'back'),
          })
        : el('span.calnav-gap'),
      el('strong', first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })),
      canOn
        ? el('button.calnav', {
            type: 'button', 'aria-label': 'Later months', text: '\u203a', 'data-nav': 'on',
            onclick: () => page(new Date(shown.getFullYear(), shown.getMonth() + 1, 1), 'on'),
          })
        : el('span.calnav-gap'),
    ]);

    /* Monday-first, which is what every date in this product is written for.
       `getDay()` is Sunday-first, hence the shift. */
    const lead = (first.getDay() + 6) % 7;
    const days = new Date(year, month + 1, 0).getDate();
    const span = ends();
    const cells = [];
    for (let i = 0; i < lead; i += 1) cells.push(el('span.calday.calday-gap'));
    for (let d = 1; d <= days; d += 1) {
      const day = new Date(year, month, d);
      const off = day > last;
      const cell = el('button.calday', {
        type: 'button',
        text: String(d),
        disabled: off ? '' : null,
        /* The day it is, on the node, so `paint` can find it again without
           rebuilding anything. */
        'data-day': ymd(day),
        'aria-label': day.toLocaleDateString(undefined,
          { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      });
      if (!off) {
        cell.onclick = () => { focused = day; choose(day); };
        cell.onpointerenter = () => {
          /* SAME DAY, NOTHING TO DO. Repainting on every pointerenter would
             be harmless now and was not always — see `paint`. */
          if (!anchor || sameDay(hover, day)) return;
          hover = day;
          paint();
        };
      }
      cells.push(cell);
    }

    return el('div.calmonth', [
      head,
      el('div.calgrid', [
        ...DAY_HEADS.map((w) => el('span.calwk', { 'aria-hidden': 'true' }, w.slice(0, 2))),
        ...cells,
      ]),
    ]);
  }

  /*
   * ══════════════════════════════════════════════════════════════════════
   *  CLASSES CHANGE IN PLACE. THE CELLS ARE NOT REBUILT.
   * ══════════════════════════════════════════════════════════════════════
   *
   * THE SECOND DATE COULD NOT BE PICKED, AND THIS IS WHY.
   *
   * Choosing a day and hovering a day both used to call `draw()`, which
   * re-mounts both months — so the cell under the cursor was DESTROYED and
   * replaced. A browser only fires `click` when mousedown and mouseup land
   * on the SAME element, and that element was gone between the two. So the
   * first press worked (nothing had been drawn over it yet) and the second
   * press did nothing at all, with no error anywhere: the range simply
   * never finished.
   *
   * It was also a loop. Replacing the node under the pointer makes the
   * browser fire `pointerenter` on its replacement, which drew again,
   * which replaced it again.
   *
   * A SYNTHETIC `.click()` NEEDS NONE OF THAT — it fires the click event
   * directly — which is exactly why the probe passed on a control nobody
   * could use. `tools/calbug.probe.html` presses the way a pointer does.
   */
  function paint() {
    const span = ends();
    for (const cell of grids.querySelectorAll('.calday[data-day]')) {
      const day = fromYmd(cell.dataset.day);
      const isEnd = span && (sameDay(day, span[0]) || sameDay(day, span[1]));
      const within = span && day > span[0] && day < span[1];
      cell.classList.toggle('on', !!isEnd);
      cell.classList.toggle('in', !!within);
      cell.setAttribute('aria-pressed', isEnd ? 'true' : 'false');
      cell.setAttribute('tabindex', sameDay(day, focused) ? '0' : '-1');
    }
  }

  /* The expensive one: new months, new cells. Only the two arrows and an
     arrow-key walk off the fold have any business calling it. */
  function draw() {
    mount(grids, [
      monthBlock(new Date(shown), 'left'),
      monthBlock(new Date(shown.getFullYear(), shown.getMonth() + 1, 1), 'right'),
    ]);
    paint();
  }

  node.onkeydown = (event) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (by === undefined) return;
    event.preventDefault();
    step(by);
  };
  /* Leaving the grid abandons a half-drawn range rather than leaving a
     preview standing on days nobody chose. */
  node.onpointerleave = () => { if (hover) { hover = null; paint(); } };

  draw();
  return node;
}

/**
 * ════════════════════════════════════════════════════════════════════════
 *  HOW FAR BACK A CHART GOES — the control, once.
 * ════════════════════════════════════════════════════════════════════════
 *
 * Week, month, year, and two dates somebody picked. Custom is last because
 * it is the one that asks a question back.
 *
 * THIS LIVED INSIDE `signals.js` AND THREE SCREENS WANTED IT. A chart whose
 * window you cannot change is a chart that has decided for you what the
 * interesting stretch was, and the answer is almost never "the last seven
 * days" — a moment is opened days after it started, and a watched word is
 * opened to find out what it has been doing for a year. Copying two hundred
 * lines of calendar into each of them would have given the product three
 * range controls that drift apart; the first thing to drift would have been
 * the keyboard handling, which is the half nobody re-tests.
 *
 * `view` IS THE CALLER'S AND IS MUTATED IN PLACE, deliberately. It is the
 * same object the caller passes to its own loader, so there is exactly one
 * statement of "which window are we showing" per screen rather than one in
 * here and a copy out there that has to be kept in step.
 */
export const RANGES = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
  { key: 'custom', label: 'Custom' },
];

/**
 * A LOCAL DAY, NOT A UTC ONE.
 *
 * `toISOString()` converts to UTC first, so west of Greenwich the last day
 * of a range comes out as the day before and the "last 30 days" somebody
 * then asks for is 31. The charts are built on local days — see the note
 * over `startOfDay` in the fixtures — so this has to be too.
 */
export function isoDay(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * THE END OF A RANGE IS A DATE, NOT "15h AGO".
 *
 * `time()` is right on a row, where the question is how fresh something is,
 * and it turns the far end of a date range into nonsense: "counted between
 * 29 Dec 2025 and 15h ago" is one sentence with two clocks in it. A bare
 * `YYYY-MM-DD` carries no zone, so it is parsed and printed as UTC —
 * nothing may invent one for it.
 */
export function rangeDay(value) {
  const [year, month, date] = String(value).slice(0, 10).split('-').map(Number);
  if (!year || !month || !date) return String(value);
  return new Date(Date.UTC(year, month - 1, date))
    .toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/**
 * The stretch a panel covers, said once: "29 Nov – 28 Dec 2026". The year is
 * printed once when both ends share one and twice when they do not, which is
 * the only time anybody needs it said twice.
 */
export function windowLabel(from, to) {
  const a = String(from).slice(0, 4);
  const b = String(to).slice(0, 4);
  const short = (value) => rangeDay(value).replace(/ \d{4}$/, '');
  return a === b
    ? `${short(from)} \u2013 ${rangeDay(to)}`
    : `${rangeDay(from)} \u2013 ${rangeDay(to)}`;
}

/**
 * @param {object} opts
 * @param {{range: string, from: ?string, to: ?string}} opts.view  mutated in place
 * @param {() => void} opts.onChange  called after `view` has been updated
 * @param {string} [opts.label]  the group's accessible name
 * @returns {{node: Node, redraw: () => void}}
 */
export function rangeControl({ view, onChange, label = 'How far back the chart goes' }) {
  const ranges = el('div.periods', { role: 'group', 'aria-label': label });
  /* Declared with the group it hangs off rather than beside the functions
     that fill it: it is mounted into `ranges` below, and a `const` after
     that point is a reference to a variable that does not exist yet —
     which is a blank screen reading "Cannot access 'pop' before
     initialization", not a warning. */
  const pop = el('div.rangepop', { hidden: true });
  let offClick = null;
  let offKey = null;

  const customButton = () => buttons[RANGES.findIndex((r) => r.key === 'custom')];

  function pick(key) {
    if (key !== 'custom') shut();
    /*
     * PRESSING CUSTOM AGAIN SHUTS THE CALENDAR. Every other range answers
     * the question by being pressed; this one asks a second one, so the
     * press that opens it has to be the press that closes it.
     */
    if (key === 'custom' && view.range === 'custom' && !pop.hidden) return;
    view.range = key;
    /* Custom lands on something rather than nothing: a range control that
       answers nothing until it has been filled in twice is a form wearing
       a button's clothes. */
    if (key === 'custom' && !view.from) {
      const today = new Date();
      view.to = isoDay(today);
      view.from = isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29));
    }
    redraw();
    if (key === 'custom') open();
    onChange();
  }

  const buttons = RANGES.map(({ key, label: text }) => el('button', {
    type: 'button', text, onclick: () => pick(key),
  }));
  mount(ranges, buttons);

  /*
   * THE CALENDAR HANGS BESIDE THE GROUP, NOT INSIDE IT.
   *
   * It was a child of `.periods`, which styles every `button` under it — so
   * sixty day cells became segmented tabs, and `.periods button.on` (0,2,1)
   * quietly beat `.calday.on` (0,2,0): the two chosen ends of the range were
   * drawn in the selected-tab style instead of the range style, which is
   * white on white. A wrapper that owns the positioning and nothing else
   * ends it.
   */
  const node = el('div.rangeset', [ranges, pop]);

  /*
   * MARKED, NOT REBUILT. The first cut re-rendered the whole group on every
   * press, which threw away the very button somebody had just pressed — so
   * a keyboard user chose Month and landed back at the top of the document.
   */
  function redraw() {
    buttons.forEach((b, i) => {
      const on = RANGES[i].key === view.range;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /*
   * ANCHORED, NOT MODAL. A scrim over the page to pick a date would put the
   * chart the date is for behind a grey sheet. It hangs off the right-hand
   * end of the group, closes on Escape and on a press outside it, and gives
   * the keyboard back to the button that opened it — the same contract the
   * overflow menus have.
   */
  function shut({ focusBack = false } = {}) {
    if (pop.hidden) return;
    pop.hidden = true;
    mount(pop);
    document.removeEventListener('click', offClick, true);
    document.removeEventListener('keydown', offKey, true);
    customButton().setAttribute('aria-expanded', 'false');
    if (focusBack) customButton().focus();
  }

  function open() {
    mount(pop, [
      calendarRange({
        from: view.from,
        to: view.to,
        onPick: (a, b) => {
          view.from = a;
          view.to = b;
          shut({ focusBack: true });
          onChange();
        },
      }),
      el('p.hint.rangepop-hint', 'Press a day to start, and another to finish.'),
    ]);
    pop.hidden = false;
    customButton().setAttribute('aria-expanded', 'true');
    offClick = (event) => { if (!node.contains(event.target)) shut(); };
    /* Capture, so Escape is answered HERE and does not carry on to whatever
       else on the page closes on it. */
    offKey = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      shut({ focusBack: true });
    };
    document.addEventListener('click', offClick, true);
    document.addEventListener('keydown', offKey, true);
    pop.querySelector('.calday[tabindex="0"]')?.focus();
  }

  customButton().setAttribute('aria-expanded', 'false');
  redraw();
  return { node, redraw };
}


export function dayLabel(value) {
  if (!value) return '';
  const [year, month, date] = String(value).slice(0, 10).split('-').map(Number);
  if (!year || !month || !date) return String(value);
  return new Date(Date.UTC(year, month - 1, date))
    .toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/**
 * The circle with initials that stands in for an avatar.
 *
 * NOT A FETCHED PICTURE. Platform avatar URLs are signed and expire, and a
 * grid of broken images is worse than no images. The handle is the identity
 * that matters here anyway — it is what you would search for.
 */
export function avatar(handle, displayName) {
  const source = (displayName || handle || '?').replace(/^@/, '');
  const initials = source
    .split(/[\s._-]+/)
    /*
     * A WORD HAS TO HAVE A LETTER IN IT.
     *
     * `Boolean` alone keeps any non-empty token, and "Brew & Bloom" splits
     * into three — so our own account's mark came out "B&". An ampersand,
     * a plus, a pipe, a bullet: all of them are words to a split on
     * whitespace, and none of them is an initial. Every avatar in the
     * product is made here, so this was waiting for the first display name
     * with a conjunction in it.
     */
    .filter((word) => /[\p{L}\p{N}]/u.test(word))
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('') || '?';
  return el('span.avatar', { 'aria-hidden': 'true' }, initials);
}

/**
 * Money, formatted from config rather than a hardcoded symbol.
 *
 * `null` is "we do not know what this is worth", which is a real and common
 * answer on a partnerships pipeline — press coverage has no number — and is
 * printed as words rather than as £0, because zero is a different claim.
 */
export function money(amount, currency = CONFIG.currency, { unknown = 'Not valued', exact = false } = {}) {
  if (amount === null || amount === undefined) return unknown;
  const n = Number(amount);
  if (!Number.isFinite(n)) return unknown;
  /*
   * `exact` IS FOR WHERE THE FIGURE IS THE SUBJECT, NOT A STAT.
   *
   * "£48k" is right on a card in a column of cards. It is wrong beside the
   * box you edit it in, where the box says 48000 and the line above it says
   * something else, and wrong where somebody is deciding whether to agree
   * to it: £48k is anything from £47,500 to £48,499.
   */
  if (!exact && Math.abs(n) >= 1000) return `${currency.symbol}${compact(n)}`;
  return `${currency.symbol}${n.toLocaleString(currency.locale)}`;
}

/** A share, as a whole number of per cent. Never "0.8200000001%". */
export function pct(value, { digits = 0 } = {}) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return `${(Number(value) * 100).toFixed(digits)}%`;
}

/** Hours, said the way a person would say them. */
export function hours(n) {
  if (n === null || n === undefined) return '—';
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) < 1) return `${Math.max(1, Math.round(Math.abs(v) * 60))} min`;
  if (Math.abs(v) < 48) return `${Math.round(Math.abs(v))}h`;
  return `${Math.round(Math.abs(v) / 24)} days`;
}

/**
 * The reply window, as a chip.
 *
 * SAYS THE CONSEQUENCE, NOT THE STATE. "closed" is jargon for a thing with a
 * real meaning — the send button will not work — and a chip that only carries
 * a colour leaves somebody to find that out by trying. Each state also says
 * what you can still do, because the answer is never "nothing".
 */
export function windowChip(w) {
  if (!w || !w.applies) return null;
  /*
   * "Not from here", NOT "cannot reply". The 24-hour limit is on what the API
   * will accept from us; the account can still answer in the Instagram app.
   * Saying otherwise is a claim the first person to test it would disprove.
   */
  if (w.state === 'closed') {
    return explain(el('span.wchip.bad', [el('span.wdot'), 'Not from here']), w.fallback);
  }
  if (w.state === 'closing') {
    return explain(el('span.wchip.warn', [el('span.wdot'), `${hours(w.hoursLeft)} to send from here`]),
      `We can send from here for about ${hours(w.hoursLeft)} more. After that the account `
      + 'can still reply in the Instagram app.');
  }
  return explain(el('span.wchip.flat', [el('span.wdot'), `${hours(w.hoursLeft)} left`]),
    `About ${hours(w.hoursLeft)} left to send this from here. The 24 hours run from their last `
    + 'message, not from your last reply.');
}

/**
 * A line chart, for the one comparison that matters on the Dashboard:
 * what arrived against what was answered.
 *
 * Two series, so a legend is not optional — identity by colour alone is
 * identity some readers do not get. The axis starts at zero because the whole
 * point is the SIZE of the gap, and a cropped axis flatters it. Drawn as SVG
 * rather than divs because a line is a line.
 */
export function lineChart(series, {
  days = [], unit = '', gap = null, onPick = null,
  /*
   * THE BOX IS DRAWN AT THE SIZE IT WILL BE SHOWN AT, AND THAT IS WHY THIS
   * IS AN OPTION RATHER THAN A STYLESHEET RULE.
   *
   * Everything inside an SVG viewBox is in viewBox units, type included. A
   * chart authored at 840 and shown at 1,100 is not a bigger chart — it is
   * the same chart magnified 1.31×, with its 11px axis labels arriving at
   * 14.4px and its 2px strokes at 2.6px, running a type scale of its own a
   * step and a third above the token it was written with. The dashboard
   * capped the rendered width at 840 to stop that, which fixed the type and
   * left 285px of empty column beside the one thing on that page anybody
   * came to look at.
   *
   * Passing the width through instead means the viewBox IS the rendered
   * box, so one unit is one pixel whatever the caller asks for and the type
   * never moves.
   */
  width = 840,
} = {}) {
  const W = width;
  /*
   * THE BOX IS 3.4:1, NOT 4.8:1. The plot used to be 784x162 — wide enough
   * that a real day-to-day swing arrived at the eye as a nearly flat line,
   * and the only way to see the shape was to read the numbers, which is the
   * chart admitting it is decoration. Slope is the whole message of a trend,
   * and slope is a function of the box: the flatter the box, the smaller
   * every angle in it. 232 gives the same data a readable gradient without
   * tipping into the other failure, a tall box that makes noise look like
   * news.
   *
   * Everything else here is derived from H and PAD, so this is the only
   * number that moves.
   */
  /* DERIVED FROM THE WIDTH, because the note above is about the RATIO and
     not about 270. A wider box at a fixed height is a flatter box, and a
     flatter box is the failure that note describes: the same day-to-day
     swing arriving at the eye as a nearly straight line. 3.11:1 is the
     shape that was measured; it is what travels, not the pixel count. */
  const H = Math.round(W / 3.11);
  const PAD = { top: 12, right: 12, bottom: 26, left: 44 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const n = Math.max(...series.map((s) => s.values.length), 1);
  /*
   * A NULL IS NOT A ZERO, AND THE DIFFERENCE IS THE WHOLE POINT.
   *
   * A watched word that was not being counted on a Tuesday has no value for
   * Tuesday. Drawing 0 would say "nobody said this" when the truth is
   * "nobody was listening" — the two look identical on a chart and mean
   * opposite things. So a null breaks the line, is left out of the ceiling,
   * and does not appear in the readout.
   */
  const real = (v) => v !== null && v !== undefined && Number.isFinite(v);
  const max = Math.max(1, ...series.flatMap((s) => s.values.filter(real)));
  /*
   * A ROUND CEILING, AND A ROUND ONE HALFWAY UP TOO.
   *
   * Rounding to the next whole power of ten overshoots hardest just above a
   * decade: a peak of 11 was given a ceiling of 20 and spent 45% of the plot
   * on empty air, which reads as "nothing is happening" on a chart whose
   * subject is that something is. And since the gridlines are drawn at 0,
   * half and full, a ceiling has to HALVE to a whole number as well —
   * a peak of 7 took a ceiling of 7, and the middle line said "4" while
   * sitting at 3.5.
   *
   * So the ceiling is the smallest of these steps that covers the peak and
   * is still even. They are the numbers a person says out loud.
   */
  const decade = Math.pow(10, Math.floor(Math.log10(max)));
  const NICE = [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 7, 8, 9, 10];
  const sayable = (v) => Number.isInteger(v / 2);
  const top = Math.max(2, decade * (NICE.find((m) => decade * m >= max && sayable(decade * m)) ?? 10));

  const x = (i) => PAD.left + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v) => PAD.top + plotH - (v / top) * plotH;

  const svg = (tag, attrs, kids = []) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, String(v));
    for (const kid of kids) node.appendChild(kid);
    return node;
  };

  const root = svg('svg', {
    viewBox: `0 0 ${W} ${H}`, class: 'linechart', role: 'img',
    'aria-label': `${series.map((s) => s.label).join(' against ')}${unit ? `, in ${unit}` : ''}`,
  });

  /* Gridlines and the zero line, recessive on purpose. */
  for (const frac of [0, 0.5, 1]) {
    const yy = PAD.top + plotH * frac;
    root.appendChild(svg('line', { x1: PAD.left, x2: W - PAD.right, y1: yy, y2: yy, class: 'lc-grid' }));
    root.appendChild(svg('text', { x: PAD.left - 8, y: yy + 4, class: 'lc-ylab', 'text-anchor': 'end' }));
    root.lastChild.textContent = compact(Math.round(top * (1 - frac)));
  }

  /*
   * THE GAP IS THE SUBJECT, SO THE GAP IS WHAT GETS FILLED.
   *
   * Both series used to be filled down to zero. On a chart whose own
   * subtitle says "the gap is the thing this product exists to close", that
   * drew a solid grey slab from the Arrived line to the floor — the eye read
   * the mass of what arrived, which is the number already printed in a tile
   * above, and the distance to the Answered line was left as the one thing
   * on the chart with no ink on it. On the second chart the filled series
   * was the upper one, so its wash sat ON TOP of the Industry line it was
   * being compared against and hid it.
   *
   * Filling between the two lines puts the ink where the meaning is, and it
   * leaves both lines legible because nothing is painted over them.
   */
  if (gap && series.length >= 2) {
    const [a, b] = series;
    const span = Math.min(a.values.length, b.values.length);
    const out = a.values.slice(0, span).map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    const back = b.values.slice(0, span).map((v, i) => [x(i), y(v)]).reverse()
      .map(([px, py]) => `L${px.toFixed(1)},${py.toFixed(1)}`);
    root.appendChild(svg('path', { d: `${out.join(' ')} ${back.join(' ')} Z`, class: `lc-gap ${gap.tone || 'flat'}` }));

    /*
     * Named inside the band, not left to be inferred — and the label is
     * computed AT THE POINT IT SITS ON. Printing the last day's figure in
     * the middle of the chart would be a number pointing at the wrong place
     * on a band whose width changes across the week.
     */
    if (gap.label) {
      const at = Math.floor((span - 1) / 2);
      const ya = y(a.values[at]);
      const yb = y(b.values[at]);
      /* Inside the band when there is room, above it when there is not. A
       * narrow band puts the label across the very line it is measuring
       * from, which is where a reference line goes to die. */
      const room = Math.abs(ya - yb) >= 22;
      const at_y = room ? (ya + yb) / 2 + 4 : Math.max(Math.min(ya, yb) - 8, PAD.top + 10);
      const node = svg('text', { x: x(at), y: at_y, class: 'lc-gaplab', 'text-anchor': 'middle' });
      node.textContent = typeof gap.label === 'function'
        ? gap.label(a.values[at], b.values[at], at)
        : gap.label;
      root.appendChild(node);
    }
  }

  /* A run of consecutive real points. A gap starts a new `M`, so the line
     stops where the counting stopped instead of leaping the hole. */
  const runsOf = (values) => values
    .map((v, i) => (real(v) ? [i, v] : null))
    .reduce((runs, point) => {
      if (!point) { runs.push([]); return runs; }
      runs[runs.length - 1].push(point);
      return runs;
    }, [[]])
    .filter((run) => run.length);

  const traceRun = (run) => run
    .map(([i, v], k) => `${k === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(' ');

  const pathFor = (values) => runsOf(values).map(traceRun).join(' ');

  /*
   * ONE SHAPE PER RUN, EACH CLOSED ON ITS OWN FEET.
   *
   * The area used to close to index 0 and `values.length - 1` whatever the
   * line did, which is the same thing as assuming the line spans the whole
   * axis. A term taken off the list in July drew its last point in July and
   * then a solid wedge of fill sliding to the floor at the right-hand edge
   * — five months of shaded area under a line that was not there, which is
   * the one thing a filled chart must never do.
   */
  const areaFor = (values) => {
    const floor = (PAD.top + plotH).toFixed(1);
    return runsOf(values)
      .map((run) => `${traceRun(run)} L${x(run.at(-1)[0]).toFixed(1)},${floor}`
        + ` L${x(run[0][0]).toFixed(1)},${floor} Z`)
      .join(' ');
  };

  /* The lines go in their own group so a hover can dim the rest of them
     without reaching across the gridlines and the labels. */
  const lines = svg('g', { class: 'lc-lines' });
  root.appendChild(lines);

  for (const s of series) {
    const d = pathFor(s.values);
    if (!d) continue;
    /* An area under ONE series is honest — it is the magnitude of the thing
     * being drawn. Two translucent areas over each other are not, which is
     * why `fill` is ignored the moment there is more than one line. */
    if (s.fill && series.length === 1) {
      lines.appendChild(svg('path', {
        d: areaFor(s.values),
        class: `lc-area ${s.tone}`,
      }));
    }
    /*
     * `dash` IS A CHANNEL, NOT A STYLE. It is what a chart reaches for when
     * it has run out of hues that can honestly be told apart — so it rides
     * WITH a hue rather than instead of one, and the legend swatch wears
     * the same dash, or the key stops being a key.
     */
    const line = svg('path', { d, class: `lc-line ${s.tone}${s.dash ? ' dash' : ''}`, fill: 'none' });
    if (s.key) line.setAttribute('data-key', s.key);
    lines.appendChild(line);
    /* One marker, at the LAST REAL POINT, rather than a dot on every point:
       forty dots is texture, not information — and a dot at `values.length
       - 1` lands on nothing at all for a word that stopped halfway. */
    const last = s.values.reduce((at, v, i) => (real(v) ? i : at), -1);
    if (last >= 0) {
      const end = svg('circle', {
        cx: x(last), cy: y(s.values[last]), r: 5,
        class: `lc-dot ${s.tone}${s.dash ? ' dash' : ''}`,
      });
      if (s.key) end.setAttribute('data-key', s.key);
      lines.appendChild(end);
    }

    /*
     * ═══ AND A WAY TO PRESS ONE LINE ═══
     *
     * A 2px stroke is not a target, so the target is a transparent 16px
     * stroke lying along the same path. Hovering it lifts that line and
     * drops the others back; pressing it opens what the line is about.
     *
     * IT IS A `<path>` AND NOT A BUTTON, so the keyboard does not reach it
     * — which is why the legend under every one of these charts carries the
     * same press. The pointer gets the line because that is what a pointer
     * is good at; the keyboard gets a list of names, which is better.
     */
    if (onPick && s.key) {
      const grab = svg('path', { d, class: 'lc-grab', fill: 'none', 'data-key': s.key });
      grab.addEventListener('pointerenter', () => lift(s.key));
      grab.addEventListener('pointerleave', () => lift(null));
      grab.addEventListener('click', (event) => { event.stopPropagation(); onPick(s); });
      lines.appendChild(grab);
    }
  }

  /*
   * ONE LINE UP, THE REST BACK — not "the rest hidden".
   *
   * Dimming rather than removing keeps every line where it was, so the one
   * being read is still read AGAINST the others, which is the only reason
   * they are on the same axes. `data-lit` on the group does it in CSS, so
   * nothing has to be walked and put back on the way out.
   */
  let lit = null;
  function lift(key) {
    if ((key || null) === lit) return;
    lit = key || null;
    /*
     * CSS CANNOT COMPARE TWO ATTRIBUTES, which is what the first cut of
     * this assumed: `data-lit` on the group named the key, every line
     * carried its own `data-key`, and no selector can ask whether they
     * match. So the group attribute says only THAT something is lifted —
     * it does the dimming — and a class says WHICH, on the line, its end
     * marker and its legend entry alike, all three of which are just
     * `[data-key]` nodes under the same root.
     */
    for (const node of wrap.querySelectorAll('[data-key]')) {
      node.classList.toggle('lit', !!lit && node.dataset.key === lit);
    }
    if (lit) lines.setAttribute('data-lit', '');
    else lines.removeAttribute('data-lit');
  }

  if (days.length) {
    for (const i of [0, Math.floor((n - 1) / 2), n - 1]) {
      const node = svg('text', { x: x(i), y: H - 6, class: 'lc-xlab', 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' });
      node.textContent = dayLabel(days[i]);
      root.appendChild(node);
    }
  }

  /*
   * ══════════════════════════════════════════════════════════════════════
   *  AND A WAY TO READ ONE DAY OFF IT.
   * ══════════════════════════════════════════════════════════════════════
   *
   * The chart printed three y labels, three x labels, two totals and one
   * figure inside the band — and the question somebody actually brings to
   * it is "what happened on Tuesday". That was unanswerable: the shape was
   * all there was, and the shape is the part you can already see from
   * across the room.
   *
   * ONE READOUT FOR BOTH HANDS. The same index drives the pointer and the
   * arrow keys, so there is one piece of state and one thing drawn — a
   * hover implementation and a separate keyboard implementation are two
   * features that disagree the first time either is changed.
   *
   * AND THE GAP IS IN IT. The band is the subject of this chart; a readout
   * that gave the two lines and left the distance between them to mental
   * arithmetic would answer the easy half of the question.
   */
  const tip = el('div.chart-tip', { role: 'status', 'aria-live': 'polite' });
  const cross = svg('line', { class: 'lc-cross', y1: PAD.top, y2: PAD.top + plotH, x1: 0, x2: 0 });
  const marks = svg('g', { class: 'lc-marks' });
  const layer = svg('g', { class: 'lc-read' }, [cross, marks]);
  layer.setAttribute('aria-hidden', 'true');
  root.appendChild(layer);

  let showing = null;

  const clear = () => {
    showing = null;
    layer.classList.remove('on');
    tip.classList.remove('on');
    tip.replaceChildren();
  };

  const showAt = (i) => {
    const at = Math.max(0, Math.min(n - 1, i));
    if (at === showing) return;
    showing = at;

    cross.setAttribute('x1', x(at));
    cross.setAttribute('x2', x(at));
    marks.replaceChildren(...series
      .filter((srs) => real(srs.values[at]))
      .map((srs) => svg('circle', {
        cx: x(at), cy: y(srs.values[at]), r: 4.5,
        class: `lc-dot ${srs.tone}${srs.dash ? ' dash' : ''}`,
      })));
    layer.classList.add('on');

    /*
     * A GAP IN THE DATA IS NOT A ZERO, AND IT IS NOT A ROW EITHER.
     *
     * A term that was added on the 14th has no reading for the 13th — it
     * was not being counted. Printing "0" would be a measurement nobody
     * took, and printing the name with a blank beside it would be a row
     * that says nothing. The term is simply absent from that day's
     * readout, which is the truth about that day.
     */
    const rows = series
      .filter((srs) => real(srs.values[at]))
      .map((srs) => el('div.chart-tip-row', [
        el(`span.legend-swatch.${srs.tone}${srs.dash ? '.dash' : ''}`),
        el('span.chart-tip-l', srs.label),
        el('strong', count(srs.values[at])),
      ]));
    if (gap && gap.label && series.length >= 2
        && real(series[0].values[at]) && real(series[1].values[at])) {
      rows.push(el('div.chart-tip-gap', typeof gap.label === 'function'
        ? gap.label(series[0].values[at], series[1].values[at], at)
        : gap.label));
    }
    tip.replaceChildren(el('div.chart-tip-d', days[at] ? dayLabel(days[at]) : `Point ${at + 1}`), ...rows);
    tip.classList.add('on');

    /*
     * POSITIONED IN PIXELS, FROM THE RENDERED BOX. The plot is a viewBox
     * that scales to whatever width the card gives it, so the SVG's own
     * coordinates are not pixels and a tooltip placed with them lands in
     * the wrong place at every width but one.
     */
    const box = root.getBoundingClientRect();
    if (box.width) {
      const px = (x(at) / W) * box.width;
      tip.style.left = `${px}px`;
      /*
       * BESIDE THE CROSSHAIR, NEVER ACROSS IT.
       *
       * Centred on the line it was reading, the readout covered the very
       * points it was describing — and dropping it to the floor only
       * swapped which of the two lines it hid, because between them they
       * use the whole height. Moving it off the crosshair's own column
       * leaves that column clear whatever the values do.
       */
      tip.classList.toggle('flip', px + tip.offsetWidth + 24 > box.width);

      /*
       * AND IT STILL DROPS OVER A PEAK, for the days it does cover: it
       * stands beside one day and over the three or four after it. The
       * axis starts at zero and the ceiling is rounded up, so the floor of
       * the plot is empty in exactly the charts whose top is not.
       */
      const peak = Math.max(...series.map((srs) => srs.values[at] ?? 0)) / top;
      const floor = ((PAD.top + plotH) / H) * box.height;
      tip.style.top = peak > 0.55 ? `${Math.max(0, floor - tip.offsetHeight)}px` : '0px';
    }
  };

  /*
   * ONE TRANSPARENT RECT OVER THE PLOT. Hit-testing the lines themselves
   * would mean aiming at a 2px stroke, which is not a target — anywhere
   * above a day is a press on that day.
   *
   * IT GOES UNDER THE LINES, NOT OVER THEM, AND THAT IS THE WHOLE BUG.
   *
   * This was appended last, so it covered every `.lc-grab` on the chart. A
   * transparent FILL still takes pointer events (unlike `fill: none`), so
   * the 16px grab stroke lying along each line never received a single one:
   * its `pointerenter` never lifted a line and its `click` never opened
   * one. The block above it promises "hovering it lifts that line and drops
   * the others back; pressing it opens what the line is about", and the
   * panel's own hint promises "press either to see what it has done" — the
   * legend half worked and the line half had never worked at all.
   *
   * Putting it under the lines costs the readout nothing, because the
   * readout is not driven from this rect. `pointermove` is bound to `root`
   * below and catches the event bubbling up from whatever is actually
   * under the pointer — the rect over empty plot, a grab over a line. The
   * rect is still what gives the plot its crosshair cursor and still makes
   * every column pressable where no line is in the way.
   */
  const hit = svg('rect', {
    class: 'lc-hit', x: PAD.left, y: PAD.top, width: plotW, height: plotH, fill: 'transparent',
  });
  root.insertBefore(hit, lines);

  const indexAt = (clientX) => {
    const box = root.getBoundingClientRect();
    if (!box.width) return 0;
    const svgX = ((clientX - box.left) / box.width) * W;
    return Math.round(((svgX - PAD.left) / (plotW || 1)) * (n - 1));
  };

  root.addEventListener('pointermove', (event) => showAt(indexAt(event.clientX)));
  root.addEventListener('pointerleave', clear);

  /*
   * THE KEYBOARD GETS THE SAME READOUT, and this is the only way the figures
   * are reachable without a pointer at all: the readout is a live region, so
   * moving along the week is spoken rather than merely drawn.
   */
  const wrap = el('div.chartwrap', {
    tabindex: '0',
    role: 'group',
    /*
     * "a against b" IS A SENTENCE UNTIL THERE ARE EIGHT OF THEM. Two or
     * three series name each other; eight read out as a list nobody waits
     * through before the chart has said what it is. Past three the label
     * says how many and leaves the names to the legend, which is where a
     * screen reader reaches them one at a time anyway.
     */
    'aria-label': `${series.length > 3
      ? `${count(series.length)} lines`
      : series.map((srs) => srs.label).join(' against ')}`
      + `${unit ? `, in ${unit}` : ''}. Use the left and right arrow keys to read a day.`,
  }, [
    tip,
    root,
    /*
     * The legend totals are EXACT, not compacted. They sit directly under a
     * tile printing the same figure in full, and "3.2k" beside "3,184" reads
     * as two different numbers to anybody glancing. Compacting is for axes,
     * where space is genuinely short and nothing else states the figure.
     *
     * `summary` EXISTS BECAUSE SUMMING A STOCK IS NONSENSE, and it shipped a
     * follower chart whose legend read "14,237,400" on a 487k account — the
     * thirty daily readings added together. A series is a FLOW (messages
     * arrived; a day's total means something and so does the sum) or a STOCK
     * (followers; only the latest reading means anything). Flow is the
     * default because every chart that existed when this was written was one.
     */
    el('div.legend', series.map((s) => {
      const total = count(s.summary === 'last'
        ? s.values.filter(real).at(-1) ?? 0
        : s.values.reduce((a, b) => a + (real(b) ? b : 0), 0));
      const face = [
        el(`span.legend-swatch.${s.tone}${s.dash ? '.dash' : ''}`),
        s.label,
        el('strong', total),
      ];
      /*
       * THE LEGEND IS THE LINE'S OTHER BODY.
       *
       * On a chart with two series the legend is a key. On a chart with
       * eight it is the only place identity lives at all, because eight
       * hues this palette can tell apart do not exist (three clear the
       * dataviz target in both themes, four clear the floor — measured,
       * not guessed). So the legend entry is the SAME CONTROL as the line:
       * pointing at either lifts that line, pressing either opens what it
       * is about. A pointer gets the line because aiming at a curve is
       * what a pointer is for; everything else gets the list.
       */
      if (!onPick || !s.key) return el('span.legend-item', face);
      const item = el('button.legend-item.legend-pick', {
        type: 'button', 'data-key': s.key,
      }, face);
      item.onclick = () => onPick(s);
      item.onpointerenter = () => lift(s.key);
      item.onpointerleave = () => lift(null);
      item.onfocus = () => lift(s.key);
      item.onblur = () => lift(null);
      return item;
    })),
  ]);

  wrap.onkeydown = (event) => {
    const from = showing === null ? n - 1 : showing;
    if (event.key === 'ArrowRight') { event.preventDefault(); showAt(from + 1); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); showAt(from - 1); }
    else if (event.key === 'Home') { event.preventDefault(); showAt(0); }
    else if (event.key === 'End') { event.preventDefault(); showAt(n - 1); }
    else if (event.key === 'Escape') { clear(); }
  };
  /* Leaving the chart puts it back the way it is first seen. A crosshair
   * left standing on a screen nobody is reading is a mark that looks like
   * data. */
  wrap.onblur = clear;
  /* The caller is handed the wrapper, so the wrapper is what carries the
     lift — a page that lists the same signals beside the chart can light
     the matching line from its own row. */
  wrap.lift = lift;

  return wrap;
}

/*
 * ══════════════════════════════════════════════════════════════════════════
 * A CAP HAS NO FLOOR, AND THE PHONE IS UNDER IT.
 *
 * `lineChart` draws its viewBox at the width it is given, so one unit is one
 * pixel and an 11px label arrives at 11px. That fixed the wide case: a chart
 * authored at 840 and shown at 1,100 used to magnify its own type to 14.4px,
 * and the dashboard caps the rendered box to stop it.
 *
 * A cap only works downward. Nothing ever asked what happens when the column
 * is NARROWER than the number passed in, and on a phone it always is. The
 * dashboard's measured answer, at a 320px viewport:
 *
 *   viewBox 1100 rendered into 277px  →  scale 0.252
 *   11px axis labels            →  2.8px      ("27 Dec" was 9.3px wide)
 *   12px annotations            →  3.0px      (4px tall, both charts)
 *   2px strokes                 →  0.5px
 *
 * Four pixels tall. Not small — gone. And the other three callers pass no
 * width at all, so they sat at the 840 default and scaled to 0.33.
 *
 * THE BOX HAS TO BE MEASURED, BECAUSE ONLY THE LAYOUT KNOWS. The column is
 * not a number anybody can write down here: it is a grid track inside a
 * shell with a drawer, at whatever width the window happens to be. So this
 * draws once the box has a size, and again whenever that size changes.
 *
 * `max` is still the design cap and it now lives on the BOX, not on the
 * drawn node. That is the half of it that would otherwise be silently lost:
 * leave the box uncapped and a 1,400px column renders a 1,100-unit viewBox
 * across 1,400 pixels — the magnification the cap existed to prevent, back
 * again by another route.
 * ══════════════════════════════════════════════════════════════════════════
 */
export function fitChart(draw, { max = 840, min = 200 } = {}) {
  const box = el('div.chartfit');
  /* The cap is the BOX's, so the drawn width and the rendered width are the
     same number and the scale is exactly 1. See the note above. */
  box.style.maxWidth = `${max}px`;

  let drawn = 0;

  const paint = () => {
    const room = Math.round(box.clientWidth);
    /* Not laid out yet, or in a collapsed section. Drawing into a zero-width
       box would pick a width off a box that has not been given one; the
       observer fires again when it gets one. */
    if (!room) return;
    const w = Math.max(min, Math.min(max, room));
    if (w === drawn) return;
    drawn = w;
    const node = draw(w);
    box.replaceChildren(node);
    /* `lineChart` hands back a `lift(key)` so a list beside the chart can
       light the matching line. Wrapping the chart would have put that out
       of reach without anybody being told — and a handle kept on the old
       node goes stale at the next resize anyway, so the box forwards to
       whichever chart is currently drawn. Nothing calls it today; it is
       part of the returned node's surface and does not get to quietly
       disappear because the node gained a parent. */
    box.lift = typeof node.lift === 'function' ? (key) => node.lift(key) : null;
  };

  /*
   * TWO TRIGGERS, AND THE REASON THERE ARE TWO.
   *
   * The observer is for resizes. It cannot be relied on for the FIRST draw:
   * this node is not in the document when it is built — the caller mounts it
   * afterwards — and an observer's delivery rides the rendering lifecycle,
   * which a frame that is not being painted does not run. Measured: in a
   * headless iframe parked offscreen the box laid out correctly at 277px and
   * the chart never drew at all, because the `requestAnimationFrame` the
   * first cut of this used to coalesce redraws was never called. A real tab
   * in the background is the same situation, and "the chart is blank until
   * you look at it" is not a thing to ship on the strength of an assumption.
   *
   * So a timeout does the first draw — it is a task, not a frame, and it
   * runs whether or not anybody is painting — and the observer does every
   * draw after it. Both are idempotent: the width guard above turns the
   * second of any pair into a no-op.
   *
   * THE REDRAW IS DEFERRED OUT OF THE OBSERVER CALLBACK FOR THE SAME REASON
   * IT IS NOT A FRAME. Drawing changes the box's HEIGHT, so the observer is
   * notified again; done synchronously inside the callback, Chrome sees the
   * observed size change during delivery and raises "ResizeObserver loop
   * completed with undelivered notifications" as a window error. That is
   * mostly harmless in a browser and is not harmless here — two probes
   * watch for thrown errors on the dashboard, and both failed on it. A
   * timeout moves the mutation into the next task, where the notification
   * has already been delivered and there is no loop to detect.
   *
   * The width guard is still what makes the second pass cheap: a
   * height-only change redraws nothing.
   *
   * This product redraws by replacing subtrees, so a chart is discarded
   * without anybody being told. An observer on a node no longer in the
   * document would hold it alive: the first firing after removal takes
   * itself off instead.
   */
  let queued = false;
  const soon = () => {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; paint(); }, 0);
  };

  soon();
  const ro = new ResizeObserver(() => {
    if (!box.isConnected) { ro.disconnect(); return; }
    soon();
  });
  ro.observe(box);
  return box;
}
