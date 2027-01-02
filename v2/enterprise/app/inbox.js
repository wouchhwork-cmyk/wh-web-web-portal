/**
 * The inbox — the queue on the left, one conversation on the right.
 *
 * THIS IS THE BOTTOM OF THE PRODUCT, NOT THE TOP. You are meant to arrive
 * here from a finding on Today or a signal, already knowing why this thread
 * matters. The screen is built so that is possible: every lane, sort and
 * filter is in the URL, so a brief line can hand you a pre-made view rather
 * than a list and an instruction.
 *
 * THE LIST IS A SAMPLE AND THE HEADER SAYS SO. A lane holding 61 complaints
 * shows the ones worth looking at and prints 61. Pretending the sample is
 * the whole is how somebody closes a lane believing they have cleared it.
 *
 * SORTED BY REACH, NOT TIME, BY DEFAULT. Time is what you sort by when you
 * can read everything; when you can read a sample, time is the worst sort
 * available, because it buries the 2.1M account under forty people saying
 * good morning. Newest and longest-waiting are both one press away.
 *
 * Three things here are the server's decisions, honoured rather than
 * re-derived:
 *   - `canReply` and `replyBlockedReason` — whether the platform will accept
 *     a reply at all. A box that takes text and then answers 409 is worse
 *     than a blocked one that says why.
 *   - `canModerateComments` — hide and delete exist only on our own media.
 *   - the reading is per customer, not per thread.
 *
 * ══════════════════════════════════════════════════════════════════════════
 *  AND THE LIST IS AN ARIA LAYOUT GRID.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * `role="grid"` / `role="row"` / one `role="gridcell"` per control, with a
 * ROVING TABINDEX. Not a listbox: the authoring practices rule that out in
 * their own words, naming all three of this row's control types — a listbox
 * "does not provide an accessible way to present a list of interactive
 * elements, such as links, buttons, or checkboxes". Not a table (not a
 * widget, and twenty rows times four controls is eighty tab stops). Not a
 * feed (a structure, not a widget; no `aria-selected`, no settled keyboard
 * conventions). Not a plain list with a roving tabindex, which is grid
 * semantics rebuilt without the role that makes them mean anything.
 *
 * ROVING TABINDEX RATHER THAN `aria-activedescendant`, and the argument is
 * normative rather than folklore: `aria-activedescendant` is an IDREF, and
 * in a list that mutates the element it names gets deleted — by a resolve,
 * an assign-away, a thirty-row bulk action, a lane correction. The moment it
 * does, nothing throws. The attribute still holds a string,
 * `document.activeElement` is still the grid, and every "did we lose focus?"
 * assertion anybody writes passes while the widget is broken. With a roving
 * tabindex the same event leaves `activeElement === body`, which is loud,
 * assertable in one line, and recoverable in one handler. Prefer the loud
 * failure.
 *
 * FIVE RULES, in the order the study ranked them by how badly this screen
 * breaks without each, and where each one lives:
 *   1. move focus BEFORE the DOM mutates          `dropRows`
 *   2. exactly one throttled `role="status"`      `say`
 *   3. derive the row indices in ONE place        `reindex`
 *   4. >=24x24 on every in-row control            inbox.html + controls.css
 *   5. `aria-busy` around every multi-row swap    `dropRows`, `drawList`
 */
import { page, param } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, table, badge, time, label, button, note, toast, select,
  compact, count, avatar, confirmDialog, blockWhen, focusAfterRemoval,
  windowChip, hours, explain, pageState, pager, showingLine, searchBox,
} from '/shared/ui.js';
/* `replyBox`, `resolveAction` and `handAction` are one composer and one pair
   of verbs for the whole product — the person page mounts the same three.
   See the block at the foot of gallery.js for why they are shared. */
import { canSeeReading, readingPanels } from '/shared/reading.js';
import { hasDraft, onDraftChange } from '/shared/drafts.js';
import { liveSection } from '/shared/live.js';
import {
  chatThread, conversationWord, atBottom, noteBox, showThreadHistory,
  replyBox, resolveAction, handAction, priorityButton, priorityChip, starButton, waited, waitClock,
  partnerDialog, partnerControl, partnerTags, partnerBar, canPartner, hasAccount,
  menuButton, menuAction, correctReadingDialog,
} from '/shared/gallery.js';

const SORTS = [
  { value: 'reach', text: 'Furthest reach first' },
  /*
   * NOT THE SAME AS "waiting longest". Waiting-longest puts the already-lost
   * at the top; this puts the about-to-be-lost there, which is the only one
   * of the two anybody can still do something about.
   */
  { value: 'window', text: 'Closing soonest first' },
  { value: 'waiting', text: 'Waiting longest first' },
  { value: 'newest', text: 'Newest first' },
  /* Not the same as any of the four above it: those are all the machine's
     opinion of what matters — reach, the clock, arrival — and this is the
     only one that reads back a judgement a person made by hand. */
  { value: 'urgent', text: 'Most urgent first' },
];

/*
 * TWO VERBS, BECAUSE TWO IS WHAT WE CAN ACTUALLY DO.
 *
 * This list had Block and Report on it and neither was real. The Instagram
 * Graph API exposes no endpoint for either, and the outbound ledger carries
 * exactly five event types — comment_reply, mention_reply, direct_message,
 * comment_hide, comment_delete. A button we cannot honour is worse than a
 * missing one: somebody clicks Block, believes the account is dealt with, and
 * stops watching it.
 *
 * What is missing is named on the screen instead, because "you cannot block
 * from here, do it in the app" is a usable sentence and a silent gap is not.
 */
const MODERATION = [
  { key: 'hide', label: 'Hide', line: 'Hidden from everyone except the person who wrote it. They are not told, which is what stops it escalating.' },
  { key: 'delete', label: 'Delete', line: 'Removed completely. Ours to delete only because it sits on our own post.' },
];

const MOOD_LABEL = { happy: 'Happy', unhappy: 'Unhappy', neutral: 'Neutral', unclear: 'Could not tell' };

/* Lane copy, so the section header says what the tab's tooltip did. */
const LANE_COPY = {
  needs_you: { name: 'Needs you', line: 'Nobody has replied to these yet, and somebody should.' },
  opportunities: { name: 'Opportunities', line: 'Collaborations, press and anything that reads like money.' },
  complaints: { name: 'Complaints', line: 'Something went wrong for them. Grouped so you fix it once.' },
  abuse: { name: 'Abuse', line: 'Kept apart on purpose. Nothing here shows up in any other lane.' },
  praise: { name: 'Praise', line: 'People saying good things, in their own words.' },
  all: { name: 'Everything', line: 'Everything except abuse, which stays behind its own door.' },
};

/*
 * THE ORDER THE SECTIONS COME IN, AND IT IS NOT ALPHABETICAL.
 *
 * Lanes are an ordinal scale — what it costs to miss one, descending — so
 * the column position carries the ranking and nothing has to be coloured to
 * say it. In a single-lane view there is one section and this never
 * applies; in Everything, and behind a signal, it is the whole reason the
 * grouping does not bury the expensive rows under the cheap ones.
 */
const LANE_ORDER = ['needs_you', 'complaints', 'opportunities', 'praise', 'abuse'];

/*
 * ══════════════════════════════════════════════════════════════════════════
 *  SINGLE-KEY SHORTCUTS CAN BE TURNED OFF, AND THAT IS NOT A PREFERENCE.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * WCAG 2.1.4. A single-character shortcut must be switchable off, remappable
 * or active only on focus, and a product whose list answers to `j`, `k`,
 * `x`, `s`, `e` and `p` is exactly the case the criterion was written for:
 * somebody dictating into the reply box, or using a switch device that emits
 * characters, loses a conversation to a stray keystroke.
 *
 * Two of the three defences are here. They are off inside any text field,
 * always; and the whole set can be turned off from the shortcut sheet, which
 * is the one place somebody looking for them will be.
 */
const KEYS_OFF = 'wh.inbox.keysoff';
const singleKeysOn = () => {
  try { return localStorage.getItem(KEYS_OFF) !== '1'; } catch { return true; }
};
const setSingleKeys = (on) => {
  try {
    if (on) localStorage.removeItem(KEYS_OFF);
    else localStorage.setItem(KEYS_OFF, '1');
  } catch { /* a browser with no storage still gets the default, which is on */ }
};

/*
 * IS SOMEBODY TYPING? — AND A TICK BOX IS NOT TYPING.
 *
 * `tagName === 'INPUT'` was the whole test, and the keyboard column this
 * grid lands on first is a checkbox. So `/`, `f`, `?` and `u` were dead
 * from the one place somebody is most likely to press them: the row they
 * just arrived on. A checkbox swallows no letters. A select does — a
 * letter jumps it to an option — so it stays on the list.
 */
const NOT_TYPING = ['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'file', 'color', 'image'];
const typing = () => {
  const node = document.activeElement;
  if (!node) return false;
  if (node.isContentEditable) return true;
  if (node.tagName === 'TEXTAREA' || node.tagName === 'SELECT') return true;
  if (node.tagName !== 'INPUT') return false;
  return !NOT_TYPING.includes(node.type);
};

/*
 * THE PAUSE SWITCH IS BUILT BEFORE THE PAGE IS, because it belongs in the
 * masthead and `page()` takes the masthead's actions up front. It is wired
 * once the screen exists; pressing it before then is a press at a screen
 * that is still drawing, so it says so rather than doing nothing.
 */
let onPause = () => toast('The inbox is still loading.', 'warn');
const pauseToggle = button('Pause live updates', () => onPause(), 'quiet.sm');
pauseToggle.setAttribute('aria-pressed', 'false');
explain(pauseToggle,
  'Stops this screen checking for new conversations when you come back to the '
  + 'tab. Nothing moves until you press Refresh.');

page({
  portal: 'enterprise',
  title: 'Inbox',
  subtitle: 'Everything said to you, ordered by what it costs to miss.',
  actions: [pauseToggle],
},
  async ({ host, me }) => {
    const canAssign = me.permissions.includes('conversations.assign');
    const canPartnerHere = canPartner(me);

    /*
     * ═════════════════════════════════════════════════════════════════════
     *  THE GRID'S COLUMNS, DECLARED ONCE, IN THE ORDER `threadRow` BUILDS.
     * ═════════════════════════════════════════════════════════════════════
     *
     * Two of these columns are conditional, and the old code carried that
     * as arithmetic — `[canAssign ? column : column + 1]` against a literal
     * array — which was already one permission away from pointing at the
     * wrong control and could not survive a second. The roving tab stop,
     * `aria-colcount` and the selector used to restore focus after a row is
     * removed all have to agree with what was actually appended, so they
     * read it from here rather than each re-deriving it.
     *
     * A null `sel` is a real column that holds nothing focusable — the
     * accessories. That is NOT the same as a column that is absent, which
     * is why this is a list of slots rather than a list of selectors with
     * the falsy ones dropped.
     */
    /*
     * AND THE STYLESHEET IS THE READER THAT WAS MISSING.
     *
     * The track list lived in `styles.css` as five literal columns, written
     * when the row had five. Both conditional slots above are extra
     * columns, so an employee holding `conversations.assign` got six cells
     * into a five-column grid: the overflow menu wrapped onto an implicit
     * second line, 18px below a row whose height is held at 56px, and
     * landed in the NEXT row's tick column. It is `opacity: 0` until the
     * row is hovered, which is why it was never seen and why it mattered —
     * a transparent 24px button still takes the press, so the top of every
     * tick box belonged to the previous row's menu.
     *
     * Measured, not guessed: `tools/rowcols.probe.html` counts the cells a
     * row appends and the tracks the grid gives it, on every permission
     * shape, and fails if the two ever disagree again.
     *
     * The widths stay in the stylesheet — the accessories column keeps the
     * variable so `[data-reading]` can collapse it without this file
     * knowing anything about that.
     */
    const SLOTS = [
      { on: canAssign, sel: 'input[type="checkbox"]', track: 'auto' },
      { on: true, sel: '[data-open]', track: 'minmax(0, 1fr)' },
      { on: true, sel: null, track: 'var(--col-acc, 128px)' },
      { on: canPartnerHere, sel: 'button.partner', track: 'auto' },
      { on: true, sel: '.star', track: 'auto' },
      { on: true, sel: 'button.menu-open', track: 'auto' },
    ].filter((slot) => slot.on);
    const COLUMNS = SLOTS.map((slot) => slot.sel);
    const ROW_COLS = SLOTS.map((slot) => slot.track).join(' ');
    /*
     * OVERRULING THE ASSISTANT IS A WRITE, and gated the way it is on every
     * other surface: the reading routes the lanes and moves every count on
     * the account, so a reader granted `conversations.view` on the promise
     * that they change nothing must not be able to move it.
     */
    const canHandle = me.permissions.includes('conversations.reply')
      || me.permissions.includes('conversations.manage');
    /* Served, not hardcoded here, so the picker cannot offer a reading the
     * writer will refuse. */
    const readings = canHandle ? await data.inbox.readings() : null;

    /* Beside the view, not beside `drawList`: the first draw runs before
     * the function declarations below it are reached, and a `const` in
     * between is in its dead zone when that call lands. */
    const paging = pageState();
    /* Starred by this person, refreshed with the list. See the same note on
     * Mentions: one call for the page, asked by every row. */
    let starred = new Set();
    /* And which of these conversations are in the partnerships pipeline.
     * This is the surface the pipeline was built for — "who handles
     * partnerships" is the lowest-count, highest-reach question on the
     * unanswered list — and until now the only way in was to go and find
     * the board. */
    let tags = new Map();
    let lanes = [];
    /*
     * THE BANDS AND THEIR COUNTS. The list is SERVED — the same four values
     * that validate the write on the way in — so this screen cannot offer a
     * band the data layer refuses, and a fifth added next year appears here
     * without anybody remembering to come and add it.
     *
     * Empty until the first load lands, which is the only time the control
     * is not drawn; `axes()` runs inside `render()`, after the fetch.
     */
    let bands = [];
    let bandCounts = null;

    const view = {
      lane: param('lane') || 'needs_you',
      sort: param('sort') || 'reach',
      mood: param('mood') || null,
      unansweredOnly: param('unanswered') === 'true',
      assigned: param('assigned') || null,
      /*
       * HOW URGENT, AND IT IS NOT A REFINEMENT.
       *
       * It sits on the surface beside the lane rather than behind the
       * Refine disclosure, which the other four narrowings live in. The
       * test for the front row on this screen is how many times a day
       * something is pressed, not how interesting it is — and the sentence
       * this whole field exists for ("P0 first, then the others") is a
       * thing somebody does at the start of every shift.
       */
      priority: param('priority') || null,
      /*
       * THE COHORT BEHIND ONE SIGNAL. Signals and the Dashboard have both
       * carried "Read them →" links into this screen since they were
       * written, and this screen read every other parameter and not this
       * one — so both of them opened the default lane. A link that names
       * its destination and goes somewhere else spends the click and the
       * trust, and it did it from the two screens whose whole job is to
       * point at work.
       */
      signal: param('signal') || null,
      /*
       * THE WORDS SOMEBODY REMEMBERS. 282 conversations in a week and the
       * only way back to one of them was to page through the lane reading
       * handles — which is what everybody actually did, and the reason
       * people keep a separate note of the ones they care about.
       */
      term: param('q') || null,
    };
    let selected = param('c');
    /* Held across redraws so a tick survives a sort change — otherwise
     * choosing twelve conversations and then reordering them loses all
     * twelve. */
    const picked = new Set();
    /* The refinements are not on the surface; this says whether they are
     * showing, and it starts open when a link arrived carrying one, so
     * nothing is applied invisibly. */
    let refineOpen = Boolean(view.mood || view.unansweredOnly || view.assigned
      || view.sort !== 'reach');
    let paused = false;
    /* What was on screen at the last render, and where in the whole result
     * it sat. `reindex` is the only thing allowed to turn these into
     * attributes — see F13c. */
    let rowsDrawn = [];
    let pageStart = 0;
    let rowTotal = 0;
    let laneName = LANE_COPY.needs_you.name;
    /* The last bulk act and how to put it back, for ⌘Z. Null means there is
     * nothing to undo, which is a different answer from "it failed". */
    let lastBulk = null;

    /* ─────────────────────────────────────────────────────────────────────
     *  EXACTLY ONE LIVE REGION, OUTSIDE THE GRID, IN THE DOM AT LOAD.
     * ─────────────────────────────────────────────────────────────────────
     *
     * Never `aria-live` on the list itself. A screen reader watches regions
     * that were in the document before the change; a node inserted together
     * with its own text is announced unreliably or not at all, and a live
     * region wrapped around a list of 312 rows narrates every teardown.
     *
     * THROTTLED, because the alternative is a product that is too chatty to
     * use. The visible arrival counter is deliberately decoupled from this:
     * the bar's label may change as often as it likes, and this says "new
     * conversations have arrived" once, and not again for twenty seconds.
     * Otherwise 3 new → 4 new → 5 new announces three times.
     *
     * POLITE, NEVER ASSERTIVE. ARIA 1.2: "authors SHOULD NOT use the
     * assertive value unless the interruption is imperative." Nothing on a
     * triage list is imperative; the person is already looking at it.
     */
    const statusRegion = el('div.sr-only', {
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': 'true',
    });
    const saidAt = new Map();
    function say(text, { throttle = 0, key = text } = {}) {
      if (throttle) {
        const last = saidAt.get(key) || 0;
        if (Date.now() - last < throttle) return;
        saidAt.set(key, Date.now());
      }
      /* Cleared first: two identical messages in a row are one DOM change
       * to a screen reader, and the second is silent. The gap is a task,
       * not a frame — `requestAnimationFrame` does not run while the
       * document is not being painted, and an announcement that depends on
       * a repaint is one a hidden tab, a throttled frame or the moment
       * after a bulk removal can swallow. Measured: in a frame Chrome was
       * not painting, every announcement on this screen was lost. */
      statusRegion.textContent = '';
      setTimeout(() => { statusRegion.textContent = text; }, 0);
    }

    /* ─── the frame ─────────────────────────────────────────────────────── */

    const listHost = el('div', { 'data-list': '' });
    const threadHost = el('div', {
      'data-pane': '',
      /*
       * THE PANE IS A LABELLED REGION — not a dialog, not `complementary`.
       * A dialog would trap focus and make stepping to the next
       * conversation from inside it impossible, which is the whole point of
       * reading in place; `complementary` would claim this is an aside from
       * the list, and it is the subject.
       */
      role: 'region',
      'aria-label': 'Conversation',
    });
    const resizer = el('div', {
      role: 'separator',
      'aria-orientation': 'vertical',
      'aria-label': 'Width of the conversation list',
      'aria-valuemin': '25',
      'aria-valuemax': '70',
      'aria-valuenow': '46',
      tabindex: '0',
    });
    const grid3 = el('div.grid.inboxgrid', { 'data-view': 'split' },
      [listHost, resizer, threadHost]);

    mount(host, [statusRegion, grid3]);

    /* ─────────────────────────────────────────────────────────────────────
     *  THE SEAM, AND WHY IT ANSWERS TO THREE DIFFERENT HANDS.
     *
     * WCAG 2.5.7 requires every dragging movement to have a single-pointer
     * alternative that is not a drag, and is explicit that keyboard support
     * does not satisfy it. So: drag it, double-click it to put it back, and
     * — separately, for people who use neither — drive it with the arrow
     * keys, which is what makes `role="separator"` honest rather than
     * decorative.
     * ───────────────────────────────────────────────────────────────────── */
    let splitPct = 46;
    function setSplit(next) {
      splitPct = Math.min(70, Math.max(25, Math.round(next)));
      grid3.style.setProperty('--split', `${splitPct}%`);
      resizer.setAttribute('aria-valuenow', String(splitPct));
      resizer.setAttribute('aria-valuetext', `The list takes ${splitPct}% of the width`);
    }
    setSplit(46);

    resizer.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      resizer.setPointerCapture(event.pointerId);
      resizer.dataset.dragging = '';
      const box = grid3.getBoundingClientRect();
      const move = (e) => setSplit(((e.clientX - box.left) / box.width) * 100);
      const up = () => {
        delete resizer.dataset.dragging;
        resizer.removeEventListener('pointermove', move);
        resizer.removeEventListener('pointerup', up);
        resizer.removeEventListener('pointercancel', up);
      };
      resizer.addEventListener('pointermove', move);
      resizer.addEventListener('pointerup', up);
      resizer.addEventListener('pointercancel', up);
    });
    resizer.addEventListener('dblclick', () => setSplit(46));
    resizer.addEventListener('keydown', (event) => {
      const step = event.shiftKey ? 10 : 2;
      if (event.key === 'ArrowLeft') setSplit(splitPct - step);
      else if (event.key === 'ArrowRight') setSplit(splitPct + step);
      else if (event.key === 'Home') setSplit(25);
      else if (event.key === 'End') setSplit(70);
      else if (event.key === 'Enter') setSplit(46);
      else return;
      event.preventDefault();
    });

    /*
     * TWO PANES NEED ROOM FOR TWO PANES, and the test is both dimensions.
     * Under 840px wide or 480px tall a preview pane stops being a preview
     * and becomes two cramped columns, so the screen shows one at a time
     * and opening a conversation becomes a move rather than a split.
     */
    function fitView() {
      const roomy = window.innerWidth >= 840 && window.innerHeight >= 480;
      if (grid3.dataset.view === 'full' && roomy) return;
      grid3.dataset.view = roomy ? 'split' : (selected ? 'read' : 'list');
    }
    fitView();
    window.addEventListener('resize', fitView);

    /* ─── the rows, as the keyboard sees them ───────────────────────────── */

    const gridNode = () => listHost.querySelector('[role="grid"]');
    const allRows = () => [...listHost.querySelectorAll('[role="row"][data-ref]')];
    const rowFor = (refId) => listHost.querySelector(`[role="row"][data-ref="${refId}"]`);
    /* Every focusable widget in a row carries its column number. There is
     * exactly one per cell — the authoring practices are explicit that a
     * cell holds one widget, not four. */
    const cellsOf = (row) => [...row.querySelectorAll('[data-focus]')];

    /** Which column the roving tab stop is in. Preserved as rows change. */
    let column = 1;
    let tabStop = null;

    function setTabStop(node) {
      if (tabStop === node) return;
      if (tabStop && tabStop.isConnected) tabStop.tabIndex = -1;
      tabStop = node || null;
      if (tabStop) tabStop.tabIndex = 0;
    }

    /**
     * Put the roving tab stop on one cell of one row, and move focus there.
     *
     * The authoring practices give the reason this is real focus rather
     * than a painted highlight: "one benefit of using roving tabindex
     * rather than aria-activedescendant is that the user agent will scroll
     * the newly focused element into view" — and `:focus-visible` then
     * does the ring, so we are not hand-painting something that has to
     * separately satisfy 2.4.7 and 1.4.11.
     */
    function focusCell(row, wanted = column, { move = true } = {}) {
      if (!row) return null;
      const cells = cellsOf(row);
      if (!cells.length) return null;
      const at = Math.min(Math.max(wanted, 0), cells.length - 1);
      column = at;
      setTabStop(cells[at]);
      if (move) cells[at].focus();
      return cells[at];
    }

    /** The row the keyboard is standing on, whether or not it has focus. */
    function focusedRow() {
      const active = document.activeElement;
      const here = active && active.closest ? active.closest('[role="row"][data-ref]') : null;
      if (here) return here;
      return tabStop && tabStop.isConnected ? tabStop.closest('[role="row"][data-ref]') : null;
    }

    /**
     * ─────────────────────────────────────────────────────────────────────
     *  THE ROW NUMBERS ARE DERIVED IN ONE PLACE. THIS PLACE.
     * ─────────────────────────────────────────────────────────────────────
     *
     * The loudest warning in the authoring practices, verbatim: "missing or
     * inconsistent values of aria-rowindex could have DEVASTATING EFFECTS
     * on assistive technology behavior... could cause screen reader table
     * reading functions to skip rows or simply stop functioning."
     *
     * The failure mode is specific and silent: a partial update that
     * refreshes twenty-nine rows of thirty leaves no visual trace and
     * passes every test anybody would think to write. So nothing else in
     * this file is allowed to write `aria-rowindex` or `aria-rowcount`, and
     * this runs after every single mutation.
     *
     * `aria-rowcount` is the TOTAL ACROSS PAGINATION, not the loaded count.
     * The authoring practices' own paginated example ships
     * `aria-rowcount="19"` with five rows loaded.
     */
    function reindex() {
      const grid = gridNode();
      if (!grid) return;
      const rows = [...grid.querySelectorAll('[role="row"][data-ref]')];
      rows.forEach((row, i) => row.setAttribute('aria-rowindex', String(pageStart + i + 1)));
      grid.setAttribute('aria-rowcount', String(Math.max(rowTotal, pageStart + rows.length)));

      /* A section that has emptied is a heading over nothing, and its
       * rowgroup would be a rowgroup owning no rows — which is the widget
       * missing its required owned elements, the same normative failure
       * `aria-busy` exists to cover during a swap. */
      for (const group of grid.querySelectorAll('[role="rowgroup"]')) {
        if (!group.querySelectorAll('[role="row"][data-ref]').length) group.remove();
      }
      /* `sole` has to be recomputed, not remembered: a section that emptied
       * a line ago can leave one behind, and then the picker's figure does
       * describe the whole list again. */
      const live = [...grid.querySelectorAll('[role="rowgroup"]')];
      const soleNow = live.length === 1 && live[0].dataset.lane === view.lane && !view.signal;
      for (const group of live) {
        const n = group.querySelectorAll('[role="row"][data-ref]').length;
        const key = group.dataset.lane;
        const name = (LANE_COPY[key] || LANE_COPY.all).name;
        group.setAttribute('aria-label', `${name}, ${n} ${n === 1 ? 'conversation' : 'conversations'}`);
        const shown = group.querySelector('[data-count]');
        if (shown) shown.textContent = countLine(key, n, soleNow);
      }
      /* The last row of the last section loses its hairline; a rule under
       * the final row is a rule with nothing beneath it to separate. */
      const last = rows[rows.length - 1];
      for (const row of rows) row.toggleAttribute('data-last', row === last);
    }

    function countLine(key, shown, sole) {
      /*
       * A SEARCH MAKES THE WEEK'S FIGURE A LIE, and this line was telling
       * it. "1 of 282" over one search hit claims we searched two hundred
       * and eighty-two conversations and found one. We searched the
       * sample the list is holding — which is exactly what
       * `fixtures.source.js` says in the comment above `total`, where the
       * data layer already returns `rows.length` for a search and this
       * function was reading past it to `lanes`.
       *
       * tools/find.probe.html has asserted `found` here since the search
       * was built; it had been asking a selector the rebuilt list no
       * longer writes, so it stopped saying so.
       */
      if (view.term) return `${count(shown)} found`;
      const lane = lanes.find((l) => l.key === key);
      const whole = lane ? lane.count : null;
      if (sole) {
        /*
         * THE PICKER 90px ABOVE ALREADY SAYS IT, UNIT AND ALL.
         *
         * It reads "Needs you · 21 a week"; this line read "21 in seven
         * days · 33.2k followers waiting". The number was the picker's,
         * repeated, and the header's own fact — the reach
         * waiting in the lane — was the half nobody had. So the header
         * keeps that half and drops the echo, which is the same argument
         * `sole` makes two screens up about the lane's name.
         *
         * Only when this section IS the list. Open Everything and the
         * five sections under it each hold part of a different lane's
         * week, so each says which part — including the catch-all, which
         * used to print the whole account's 282 over whatever had fallen
         * into it. A search is handled above, before any of this.
         */
        return whole === null ? `${count(shown)} here` : '';
      }
      return whole === null ? `${count(shown)} here` : `${count(shown)} of ${count(whole)}`;
    }

    /**
     * THE LIST KEEPS ITS OWN DRAFT MARKS UP TO DATE.
     *
     * The mark used to appear because clicking a row re-fetched the lane and
     * rebuilt every row from scratch. That re-fetch is gone — it blanked the
     * list for 180ms every time somebody moved the highlight — so the marks
     * are reconciled in place instead, from the row that is already on
     * screen. Reading the store is a property lookup; this is cheap enough
     * to run on every keystroke, which is when it runs.
     */
    function markDrafts() {
      for (const row of allRows()) {
        const line = row.querySelector('[data-acc] [data-r="1"]');
        if (!line) continue;
        const mark = line.querySelector('.thread-draft');
        const wanted = hasDraft(row.dataset.ref);
        if (wanted && !mark) line.prepend(el('span.thread-draft', 'unsent reply'));
        else if (!wanted && mark) mark.remove();
      }
    }
    /* Registered for the life of the document, which is exactly the life of
     * this list: a navigation here is a page load, not a re-render. */
    onDraftChange(markDrafts);

    /*
     * ══════════════════════════════════════════════════════════════════════
     * HOW OLD IS WHAT I AM LOOKING AT.
     *
     * This screen fetched once and then sat there. Somebody who opened it at
     * nine and worked out of it all morning was reading a nine o'clock list,
     * and nothing on the screen said so — which is the failure, more than
     * the staleness itself.
     *
     * The rule the helper enforces: the list is NOT rebuilt on a timer or on
     * a check. A repaint under somebody's hands moves the row they were
     * about to press and throws away where they were. What changed is
     * offered; they press it.
     *
     * AND THE ARRIVAL BAR IS RIGHT, which the keyboard study confirmed
     * rather than assumed: injected rows would be auto-updating content
     * inside the reading cursor's own container, which is the failure WCAG
     * 2.2.2 exists to prevent. The bar converts an automatic change into a
     * user-initiated one. It stays.
     * ══════════════════════════════════════════════════════════════════════
     */
    const live = liveSection({
      noun: 'lane',
      unit: 'conversations',
      reload: () => { void drawList({ keepPage: true }); },
      /*
       * PAUSING IS REFUSING TO LOOK, not throwing away what we found.
       * `refetch` returning null is the helper's own word for "could not
       * find out", and it leaves the screen exactly as it was — which is
       * precisely what 2.2.2 asks a pause to do.
       */
      refetch: async () => (paused
        ? null
        : (await data.inbox.list({ ...view, cursor: paging.cursor })).items),
      /*
       * AND THE ARRIVAL IS ANNOUNCED ONCE, FROM OUR OWN REGION.
       *
       * Taking `onChange` makes `arrivedBar` render mute, so there is one
       * polite region on this document and not two — and it is one that was
       * already in the DOM when the page loaded, rather than a node that
       * announces itself at the instant it is inserted, which is the case
       * screen readers handle worst. The bar's job is to be SEEN; this is
       * the half that is HEARD, on a throttle, so a list that keeps
       * growing 3 -> 4 -> 5 says it once.
       */
      onChange: () => say(
        'New conversations have arrived. Press Show them to bring the list up to date.',
        { throttle: 20_000, key: 'arrived' },
      ),
    });

    onPause = () => {
      paused = !paused;
      pauseToggle.textContent = paused ? 'Resume live updates' : 'Pause live updates';
      pauseToggle.setAttribute('aria-pressed', paused ? 'true' : 'false');
      say(paused
        ? 'Live updates paused. The list will not change until you refresh it.'
        : 'Live updates resumed.');
    };

    /**
     * ONE PLACE A ROW BECOMES THE OPEN ONE, so the pointer and the keyboard
     * cannot drift apart — two code paths for "this is the conversation now"
     * is how one of them stops writing the URL.
     *
     * HOLDING AN ARROW DOWN MUST NOT FETCH TEN CONVERSATIONS. Walking is
     * debounced: the current row moves on every key, the conversation is
     * fetched once the walking stops. Pressing Enter says "this one", so
     * that one does not wait.
     */
    let walkTimer = null;
    function choose(refId, { walking = false } = {}) {
      selected = refId;
      markCurrent();
      push();
      clearTimeout(walkTimer);
      if (walking) walkTimer = setTimeout(() => void drawThread(refId), 180);
      else void drawThread(refId);
    }

    /**
     * `aria-current` FOR THE ONE BEING READ; `aria-selected` FOR THE TICKS.
     *
     * They were always two different states and we were trying to spend one
     * attribute on both. Writing them here, over the rows already on
     * screen, is also what keeps the promise the old code made and could
     * not keep: nothing on a row changes when its conversation is opened,
     * so the lane is not re-fetched to move a highlight.
     */
    function markCurrent() {
      const grid = gridNode();
      if (grid) grid.toggleAttribute('data-reading', Boolean(selected));
      for (const row of allRows()) {
        if (row.dataset.ref === selected) row.setAttribute('aria-current', 'true');
        else row.removeAttribute('aria-current');
      }
      if (grid3.dataset.view === 'list' && selected) grid3.dataset.view = 'read';
    }

    function markPicked() {
      for (const row of allRows()) {
        const on = picked.has(row.dataset.ref);
        row.setAttribute('aria-selected', on ? 'true' : 'false');
        const box = row.querySelector('input[type="checkbox"]');
        if (box) box.checked = on;
      }
      drawBulk();
    }

    await drawList();
    await drawThread(selected);
    wireKeys();

    /* ─── the list ───────────────────────────────────────────────────────── */

    /*
     * ══════════════════════════════════════════════════════════════════════
     * A PAGE AT A TIME, THE SAME WAY THE ACTIVITY LOG DOES IT.
     *
     * This appended. "Show more of this lane" fetched the next page, pushed
     * it onto the rows already drawn and redrew only the list — which left
     * the button itself untouched, holding no state of its own, after
     * `hasMore` had become false. A second click sent `cursor: null`, got
     * page one back, and pushed twenty rows that were already on the screen
     * onto the end of the list. Twenty duplicate conversations, each with
     * its own tick box, in the one list in this product where ticking rows
     * hands somebody else's work to a colleague.
     *
     * Appending is also wrong for a list you select in. A tick on page one
     * that scrolls out of sight while you tick page two is a handover
     * somebody did not mean to make.
     * ══════════════════════════════════════════════════════════════════════
     */
    async function drawList({ keepPage = false, focusFirst = false } = {}) {
      if (!keepPage) { paging.cursor = null; paging.back = []; }
      listHost.setAttribute('aria-busy', 'true');
      mount(listHost, shell(skeletonRows()));
      try {
        const [result, keys, partners, laneRows, vocab] = await Promise.all([
          data.inbox.list({ ...view, cursor: paging.cursor }),
          data.starred.keys(),
          partnerTags(me),
          data.inbox.lanes(),
          data.interactions.filters(),
        ]);
        starred = new Set(keys);
        tags = partners;
        lanes = laneRows;
        bands = vocab.priorities ?? [];
        bandCounts = result.priorityCounts ?? null;
        render(result);
        if (focusFirst) {
          const first = allRows()[0];
          if (first) focusCell(first, column);
        }
      } catch (error) {
        /*
         * MARKED AS A FAILURE, not merely coloured red — and with the way
         * out in it. Most of what goes wrong here is one request that did
         * not arrive, and the answer to that is to ask again; reloading the
         * page costs the lane, the search and the scroll position.
         */
        const failed = note('bad', error?.message || 'This lane did not load.');
        failed.classList.add('failed');
        failed.setAttribute('role', 'alert');
        mount(listHost, shell(el('div.retry', [
          failed,
          button('Try again', () => void drawList({ keepPage: true }), 'quiet.sm'),
        ])));
        console.error(error);
      } finally {
        listHost.removeAttribute('aria-busy');
      }

      function render(result) {
        pageStart = result.pagination.start;
        rowTotal = result.pagination.matched;
        rowsDrawn = result.items;
        laneName = result.signal ? result.signal.label : (LANE_COPY[view.lane] || LANE_COPY.all).name;

        mount(listHost, shell(result.items.length
          ? [buildGrid(result), showing(result), pager(result.pagination, paging,
              () => drawList({ keepPage: true, focusFirst: true }))]
          : emptyList()));

        reindex();
        markCurrent();
        markDrafts();
        measureStrip();

        /*
         * NOTHING IS OPEN UNLESS SOMEBODY OPENED IT.
         *
         * This screen used to open the top conversation by itself, on the
         * argument that a list "ordered by what it costs to miss" should
         * put the most expensive one in front of you without being asked.
         * That argument is still true of the ORDER and was never true of
         * the OPENING. Linear's default is the right one — "by default, no
         * issue is selected when you open a list or board" — and under a
         * roving tabindex it is not a preference: auto-opening sets
         * `aria-current` on a row nobody chose, fetches a conversation
         * nobody asked for, and puts the first keystroke of the day on an
         * object the person has not read. A link carrying `?c=` still
         * opens exactly what it names.
         */
        const stop = (selected && rowFor(selected)) || allRows()[0];
        if (stop) setTabStop(cellsOf(stop)[Math.min(column, cellsOf(stop).length - 1)]);

        /* WHAT WE HAVE, AND WHEN WE GOT IT, recorded where the rows are
         * built rather than where the request is sent: a fetch that failed
         * must not move the clock forward on a list that did not change. */
        live.seen(result.items);
      }
    }

    /** The card the list lives in: a fixed head, a scrolling body, a foot. */
    function shell(body) {
      return card(null, null, [
        el('div', { 'data-head': '' }, [
          axes(),
          refineOpen ? refinements() : null,
          live.host,
          windowNote(),
        ].filter(Boolean)),
        el('div', { 'data-body': '' }, [].concat(body).filter(Boolean)),
        el('div', { 'data-foot': '' }, [bulkBar(), keysButton()]),
      ]);
    }

    /* ─── the head ───────────────────────────────────────────────────────── */

    /**
     * TWO AXES: WHERE YOU ARE, AND WHAT YOU REMEMBER THEY SAID.
     *
     * The lane picker is bound to `f` and the search box to `/`, which is
     * the pair every inbox that has been built three times converges on.
     * Everything else is behind the disclosure, counted so nothing is ever
     * applied without the screen saying so.
     */
    function axes() {
      const row = el('div', { 'data-axes': '' });

      if (view.signal) {
        /* The way out of a cohort, named. A filtered list with no visible
         * way back is how somebody concludes the inbox has emptied. */
        row.append(button('← The whole inbox', () => {
          view.signal = null;
          selected = null;
          push();
          void drawList();
          void drawThread(null);
        }, 'quiet.sm'));
      } else {
        const picker = select('lane',
          lanes.length
            ? lanes.map((lane) => ({
                value: lane.key,
                /*
                 * A BARE NUMBER AFTER A LANE'S NAME READS AS "HOW MANY ARE
                 * IN HERE", and it is not that. It is the lane's seven-day
                 * volume, which on this fixture is 21 above a list holding
                 * six — the one number on the screen nobody can check being
                 * the one that is wrong, which is the fault this file's own
                 * `signal` block was written to avoid. The unit costs four
                 * words in a control nobody reads twice, and it is the
                 * difference between a figure and a claim. "a week" rather
                 * than "in seven days" because at 1180px the longer form
                 * ran under the select's own chevron, and because Signals
                 * and Moments already say "a week" for the same span.
                 */
                text: `${lane.name} · ${count(lane.count)} a week`,
              }))
            : [{ value: view.lane, text: (LANE_COPY[view.lane] || LANE_COPY.all).name }],
          view.lane);
        picker.setAttribute('aria-label', 'Which lane to show');
        picker.id = 'lanepick';
        explain(picker, (LANE_COPY[view.lane] || LANE_COPY.all).line);
        picker.onchange = () => {
          view.lane = picker.value;
          picked.clear();
          push();
          void drawList();
        };
        row.append(picker);
      }

      /* Drawn only once the vocabulary has arrived. A picker with nothing
         in it is a control that looks broken, and the first paint of this
         screen is a skeleton anyway. */
      if (bands.length) row.append(bandControl());
      row.append(findControl());

      /*
       * THE REFINEMENTS, COUNTED. A disclosure that does not say how many
       * things are hidden behind it is how a list ends up quietly filtered
       * to four rows and read as a lane that has emptied.
       */
      const n = refineCount();
      const toggle = button(n ? `Refine · ${n}` : 'Refine', () => {
        refineOpen = !refineOpen;
        void redrawHead();
      }, 'quiet.sm');
      toggle.setAttribute('aria-expanded', refineOpen ? 'true' : 'false');
      toggle.setAttribute('aria-label', n
        ? `Refine this lane. ${n} ${n === 1 ? 'refinement is' : 'refinements are'} applied.`
        : 'Refine this lane');
      row.append(toggle);
      return row;
    }

    /* A DECLARATION, NOT A `const` ARROW. The first draw runs above every
     * line below it, and a `const` in between is in its dead zone when that
     * call lands — the same trap the paging state at the top of this
     * function carries a note about. */
    function refineCount() {
      return [view.sort !== 'reach', view.mood, view.unansweredOnly, view.assigned]
        .filter(Boolean).length;
    }

    /** Redraw the head alone, so opening the refinements keeps the rows. */
    async function redrawHead() {
      const head = listHost.querySelector('[data-head]');
      if (!head) return;
      mount(head, [
        axes(),
        refineOpen ? refinements() : null,
        live.host,
        windowNote(),
      ].filter(Boolean));
      if (refineOpen) head.querySelector('[data-refine] select')?.focus();
    }

    function refinements() {
      return el('div', { 'data-refine': '' }, [
        sortControl(), moodControl(), ownerControl(), unansweredControl(),
      ]);
    }

    /**
     * WHICH BAND, WITH THE COUNTS ON THE OPTIONS.
     *
     * The counts come from the data layer over the same rows the lane
     * holds, and are taken BEFORE this filter is applied — so "P0 · 3"
     * means "pressing this gives you 3", and somebody already inside P0 can
     * still see that two P1s have arrived behind them. Counting them here
     * would mean counting the same thing twice in two files, and the half
     * that is wrong is always the half somebody is reading.
     *
     * BANDS WITH NOTHING IN THEM ARE STILL OFFERED, unlike the lane picker
     * above, which lists only lanes that exist. A band reading 0 is an
     * answer — "nothing is on fire" is the thing somebody most wants to
     * know — whereas a band that vanishes when it empties makes the control
     * change shape under the hand and leaves no way to confirm it.
     */
    function bandControl() {
      const node = select('priority', [
        { value: '', text: 'Any priority' },
        ...bands.map((band) => ({
          value: band.key,
          text: bandCounts
            ? `${band.label} \u00b7 ${count(bandCounts[band.key] ?? 0)}`
            : band.label,
        })),
      ], view.priority || '');
      node.setAttribute('aria-label', 'Filter by priority');
      node.onchange = () => {
        view.priority = node.value || null;
        picked.clear();
        push();
        void drawList();
      };
      return node;
    }

    function sortControl() {
      const node = select('sort', SORTS, view.sort);
      node.setAttribute('aria-label', 'Order the lane by');
      node.onchange = () => { view.sort = node.value; push(); void drawList(); };
      return node;
    }

    function moodControl() {
      const node = select('mood', [
        { value: '', text: 'Any mood' },
        ...['unhappy', 'neutral', 'happy', 'unclear'].map((key) => ({
          value: key, text: MOOD_LABEL[key],
        })),
      ], view.mood || '');
      node.setAttribute('aria-label', 'Filter by mood');
      node.onchange = () => { view.mood = node.value || null; push(); void drawList(); };
      return node;
    }

    /**
     * Owned or not.
     *
     * A separate question from "answered or not", and the more useful one: a
     * conversation somebody is working on is fine, a conversation with
     * nobody's name against it is the one that falls through a team of six.
     */
    function ownerControl() {
      const node = select('assigned', [
        { value: '', text: 'Anyone or nobody' },
        { value: 'none', text: 'Nobody owns it' },
        { value: 'any', text: 'Somebody owns it' },
      ], view.assigned || '');
      node.setAttribute('aria-label', 'Filter by owner');
      node.onchange = () => { view.assigned = node.value || null; push(); void drawList(); };
      return node;
    }

    function unansweredControl() {
      const box = el('input', { type: 'checkbox', checked: view.unansweredOnly });
      box.onchange = () => { view.unansweredOnly = box.checked; push(); void drawList(); };
      return el('label', [box, 'Waiting only']);
    }

    /**
     * SEARCH, AND WHY IT SITS BESIDE THE LANE.
     *
     * The lane narrows by category; this one narrows by memory, and the pair
     * is how somebody actually arrives: they know roughly what was said
     * before they know which lane it landed in. It reads the message bodies
     * as well as our own summary of them — see the data layer — because the
     * half-sentence people remember is the customer's, not ours.
     */
    function findControl() {
      return searchBox({
        value: view.term,
        placeholder: 'Search…',
        label: 'Search conversations in this lane',
        onChange: (next) => { view.term = next; push(); void drawList(); },
        className: 'listfind',
      });
    }

    /*
     * WHERE A REPLY GETS TYPED. NOT AN ALARM, AND NOT TWO OF THEM.
     *
     * This was two stacked notices, the second of them red, counting down
     * Meta's 24-hour limit on OUR API call. Red is for something going wrong
     * in the customer's business; this is a routing fact about our
     * integration. Nobody is unreachable — the account can open the
     * Instagram app and answer at hour thirty. What actually changes is that
     * the reply leaves this system: no assignment, no draft, and nobody's
     * name against it afterwards.
     *
     * So: one line, the quietest tone on the card, stating where the typing
     * happens. The per-row chip already says which conversations.
     */
    function windowNote() {
      const closing = rowsDrawn.filter((c) => c.window?.state === 'closing').length;
      const closed = rowsDrawn.filter((c) => c.window?.state === 'closed').length;
      if (closing + closed === 0) return null;
      return note('info', windowLine(closing, closed));
    }

    /* ─── the grid ───────────────────────────────────────────────────────── */

    /**
     * LANES AS SECTIONS, AND THE ORDER THEY COME IN IS THE RANKING.
     *
     * In a single-lane view there is one section and its header is what the
     * old heading block, the old lane tab and the old reach-at-stake banner
     * all used to say, on one 28px line. In Everything, or behind a signal,
     * there is one per lane in cost order — which is the only arrangement of
     * a grouped list that does not undo the sort's whole argument by burying
     * the expensive rows under forty people saying good morning.
     */
    function buildGrid(result) {
      const grid = el('div', {
        role: 'grid',
        'aria-label': view.signal
          ? `Conversations behind ${result.signal.label}`
          : `Conversations in ${laneName}`,
        'aria-colcount': String(COLUMNS.length),
      });
      /* One custom property on the grid, inherited by every row in it.
         Not a width in JavaScript: the widths are named in the stylesheet
         and this only says which of them this reader's rows have. */
      grid.style.setProperty('--row-cols', ROW_COLS);

      const groups = new Map();
      for (const c of result.items) {
        const key = LANE_COPY[c.lane] ? c.lane : 'all';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(c);
      }
      const keys = [...groups.keys()].sort((a, b) => {
        const ia = LANE_ORDER.indexOf(a);
        const ib = LANE_ORDER.indexOf(b);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });

      /*
       * WHEN THERE IS ONLY ONE SECTION, ITS NAME IS ALREADY ON THE SCREEN.
       * The lane picker says "Needs you · 21 a week" 90px above it;
       * repeating the words in the header leaves the facts beside them
       * reading like a subtitle to a heading nobody needed. The rowgroup
       * keeps the name in its `aria-label` either way, so nothing is lost
       * to a screen reader. The picker now carries the count and its unit
       * too, so in this case all the header has left is the reach waiting.
       */
      const sole = keys.length === 1 && keys[0] === view.lane && !view.signal;

      let seen = 0;
      for (const key of keys) {
        const rows = groups.get(key);
        const copy = LANE_COPY[key] || LANE_COPY.all;
        const group = el('div', {
          role: 'rowgroup',
          'data-lane': key,
          'aria-label': `${copy.name}, ${rows.length} ${rows.length === 1 ? 'conversation' : 'conversations'}`,
        });
        /*
         * A HEADER WITH NOTHING LEFT IN IT IS NOT A HEADER. In the one
         * lane with no reach waiting, `sole` takes the name and the picker
         * takes the count, and what is left is an empty strip holding the
         * gap above the first row open. Skip it.
         */
        const head = sectionHead(key, copy, rows.length, result, sole);
        if (head) group.append(head);
        for (const c of rows) {
          group.append(threadRow(c, seen));
          seen += 1;
        }
        grid.append(group);
      }
      return grid;
    }

    /**
     * The section header, which is three facts and no rule.
     *
     * The lane's name, how many of them there are, and — in a single-lane
     * view — what is at stake in it. That last one was a 60px amber panel
     * above the list saying "the people waiting in this lane reach 33.2k
     * followers between them"; it is the same sentence, in the place the
     * lane is already being named, costing nothing.
     */
    function sectionHead(key, copy, shown, result, sole) {
      const line = countLine(key, shown, sole);
      const node = el('div', { 'data-section': '', 'aria-hidden': 'true' }, [
        sole ? null : el('b', copy.name),
        line ? el('i', { 'data-count': '' }, line) : null,
      ].filter(Boolean));
      if (view.lane === key && !view.signal && result.reachAtStake > 0) {
        /* NOT "followers waiting" — no follower is waiting for anything, and
         * the sum is not a headcount of people who will notice. It is the
         * combined following of the people who ARE waiting, counted once
         * each: a ceiling on who could see this go unanswered. */
        node.append(explain(
          el('em', `${compact(result.reachAtStake)} reach waiting`),
          `The people waiting in ${copy.name} have ${compact(result.reachAtStake)} followers `
          + 'between them, counted once each \u2014 an estimate of how far it carries if '
          + 'this goes unanswered, not a count of who will see it.'));
      }
      return node.childNodes.length ? explain(node, copy.line) : null;
    }

    /**
     * ─────────────────────────────────────────────────────────────────────
     *  ONE CONVERSATION, ON ONE 56px ROW.
     * ─────────────────────────────────────────────────────────────────────
     *
     * The row leads with WHO and what the model made of what they said.
     * "Delivery and tracking · third time this year" is read; "complaint" is
     * counted.
     *
     * CELLS, ONE WIDGET EACH. The tick, the opener, the star and the
     * overflow menu are four cells and four widgets; the accessories are a
     * fifth cell with nothing focusable in it, which the arrow keys skip and
     * a screen reader's own table navigation still reaches. The alternative
     * — one cell holding four controls — is the thing the authoring
     * practices spell out that you must not do.
     *
     * AND THE INVISIBLE KEYWORDS. `data-keywords` carries what this row is
     * findable by beyond what it prints: the category the model filed it
     * under, its reading, the customer's own subject line where ours
     * replaced it, and the reason it was put in front of a person. The
     * search already reads the message bodies, so this is the half that was
     * missing, and it is on the row rather than in it because showing them
     * would be four more facts on a row that just lost seven.
     */
    function threadRow(c, index) {
      const customer = c.customer || {};
      const refId = c.refId;
      const row = el('div', {
        role: 'row',
        'data-ref': refId,
        'aria-rowindex': String(pageStart + index + 1),
        'aria-selected': picked.has(refId) ? 'true' : 'false',
        'data-keywords': keywordsFor(c),
      });
      if (customer.unreadCount || c.unreadCount) row.setAttribute('data-unread', '');

      let col = 0;
      const cell = (child, { focusable = true } = {}) => {
        const node = el('div', { role: 'gridcell', 'aria-colindex': String(col + 1) },
          [].concat(child).filter(Boolean));
        if (focusable && child) {
          const widget = node.querySelector('button, input, a, select');
          if (widget) { widget.setAttribute('data-focus', String(col)); widget.tabIndex = -1; }
        }
        col += 1;
        return node;
      };

      /* 1 — the tick. Named for who it picks, because "Select" on 312 rows
       * is 312 controls a screen reader cannot tell apart. */
      if (canAssign) row.append(cell(tick(c)));

      /* 2 — the opener. The row's whole surface opens the conversation for
       * a pointer; this is the same act for everybody else. */
      const title = el('b', customer.handle || customer.displayName || 'Unnamed');
      const opener = el('button', {
        type: 'button',
        'data-open': '',
        tabindex: '-1',
      }, [
        /* Decoration, and `avatar()` marks itself aria-hidden, so the
         * button's name starts at the verb rather than at two letters. */
        avatar(customer.handle, customer.displayName),
        el('span', { 'data-lines': '' }, [
          el('span', { 'data-who': '' }, [
            el('span.sr-only', 'Open conversation with '),
            title,
            /*
             * HOW URGENT, BESIDE THE NAME AND NOT IN THE ACCESSORIES.
             *
             * It was on the accessory line first, in front of the owner,
             * and the accessory cell ellipsises: on a row carrying a band,
             * a closed window AND an owner, "Sam" came out as "S…". That is
             * the SAME fault the window chip's own note two functions down
             * describes, found the same way — by reading a screenshot — and
             * the answer is the same: when the line is full, the thing that
             * does not fit goes where there is room.
             *
             * Here is not a consolation prize. This line holds what the row
             * IS — the handle, what we make of the person, whether the
             * conversation is getting worse — and the band is of that kind:
             * a standing property, not a state that changes what you can do
             * today. It also reads first, which is right, because on a
             * queue being scanned the band decides whether the name beside
             * it is worth reading at all.
             *
             * `priorityChip` draws nothing for P2, so this costs no width
             * on the rows nobody has touched — which is most of them.
             * Open work only: a red P0 on a finished row reads as a fire
             * nobody has put out, and the record of it is in the trail.
             */
            c.status === 'open' ? priorityChip(c.priority) : null,
            standingBadge(customer),
            c.reading?.trajectory === 'escalating' ? badge('escalating', 'bad') : null,
            c.status && c.status !== 'open' ? badge(c.status) : null,
          ].filter(Boolean)),
          el('span', { 'data-what': '' }, c.topic?.subject || c.subject || '—'),
        ]),
      ]);
      row.append(cell(opener));

      /* 3 — the accessories, in the order a triage decision needs them. */
      row.append(cell(accessories(c), { focusable: false }));

      /*
       * 4 — THE PARTNERSHIP, ON THE ROW, WHERE IT IS ON EVERY OTHER LIST.
       *
       * Mentions, story mentions, Starred and the comments under a post
       * have all carried this handshake since partnerships shipped. The
       * inbox — which is where the direct messages are, and a DM is where
       * most offers actually arrive — had it only inside the row's overflow
       * menu, two presses deep and invisible until opened. So the one list
       * most likely to contain a partnership was the one list that did not
       * admit to having the feature, and it was reported, more than once,
       * as the feature not being built.
       *
       * It is the SAME control, not a copy: `partnerControl` keeps every
       * button for one handle in step, so tagging here lights the handshake
       * on that account's mention and story tag too, because it is one
       * relationship rather than one row.
       */
      if (canPartnerHere) {
        row.append(cell(partnerControl(refId, {
          tags,
          me,
          can: hasAccount(c),
          after: () => refreshRow(refId),
        })));
      }

      /*
       * 4 and 5 — THE TWO CONTROLS, AND THE NAMES THEY CARRY.
       *
       * The authoring practices' own grid DOM composes the name of a row's
       * icon button out of the button's verb and the row's title, so it
       * announces "Remove Recipient Name 1" rather than "Remove". A star
       * named just "Star" is useless in a list of 312. The verb lives in a
       * span we own, so `starButton` can keep deciding what the verb IS —
       * it changes with the state — and the composition stays true.
       */
      const titleId = `t-${refId}`;
      title.id = titleId;

      const verb = el('span.sr-only', { id: `sv-${refId}` }, 'Star this');
      const star = starButton(refId, {
        starred: starred.has(refId),
        after: () => { verb.textContent = star.getAttribute('aria-label') || 'Star this'; },
      });
      verb.textContent = star.getAttribute('aria-label') || 'Star this';
      star.setAttribute('aria-labelledby', `sv-${refId} ${titleId}`);
      row.append(cell([star, verb]));

      const moreVerb = el('span.sr-only', { id: `mv-${refId}` }, 'More for');
      const menu = rowMenu(c, index);
      if (menu) {
        const opener2 = menu.querySelector('button.menu-open');
        opener2.setAttribute('aria-labelledby', `mv-${refId} ${titleId}`);
        opener2.removeAttribute('title');
      }
      row.append(cell(menu ? [menu, moreVerb] : null));
      /* The cell helper looks for the first widget; inside a `.menu` that is
       * the opener, which is what we want. */

      /* The two controls are only drawn when the row is live under a
         pointer or a focus ring; this is what keeps them out of the way. */
      for (const node of row.querySelectorAll('[role="gridcell"]')) {
        if (node.querySelector('.star, .menu, .partner')) node.setAttribute('data-ctl', '');
      }

      row.onclick = (event) => {
        if (event.target.closest('input, .star, .menu, .partner, [data-acc]')) return;
        choose(refId);
        const where = event.target.closest('[data-open]');
        if (where) { column = Number(where.dataset.focus || 1); setTabStop(where); }
      };
      return row;
    }

    function standingBadge(customer) {
      if (customer.standing === 'champion') return badge('champion', 'good');
      if (customer.standing === 'critic') return badge('critic', 'warn');
      if (customer.standing === 'hostile') return badge('hostile', 'bad');
      /* Plain, like the other two places this fact is printed: it is a
       * platform fact about the account, not this conversation's event. */
      if (customer.isVerified) return badge('verified', null);
      return null;
    }

    /**
     * WHAT THIS ROW IS FINDABLE BY, BEYOND WHAT IT PRINTS.
     *
     * Raycast's invisible `keywords`, which is where the reading's own
     * vocabulary goes. The data layer's search already covers the handle,
     * the display name, both subject lines and every message body; what it
     * does not cover is the category the model filed the conversation
     * under, which is one line in `fixtures.source.js`'s `saysAny` list.
     */
    function keywordsFor(c) {
      return [
        c.topic?.category, c.reading?.mood, c.reading?.trajectory,
        c.customer?.displayName,
        c.subject !== c.topic?.subject ? c.subject : null,
        c.customer?.flagged?.reason,
        c.assignedTo?.name,
        /* So typing "p0" finds the fires. The band is on the row as a chip,
           and this screen's own rule is that everything a row says it is,
           it is findable by — five of the seven above were a promise the
           search did not keep once already. */
        c.priority,
      ].filter(Boolean).join(' ').toLowerCase();
    }

    /**
     * The typed accessories: can we still answer, who holds it, how long
     * they have waited, how far they carry.
     *
     * WHOSE CLOCK IS WHOSE. The wait is the customer's and is the clock this
     * whole product is an argument about. The window chip is OURS — Meta's
     * limit on what the API will take from us — so it is drawn only when it
     * is about to change what somebody can do, and never as a countdown
     * beside a person's name. Dressing our own plumbing as their emergency
     * is a thing this screen has caught itself doing once already.
     */
    function accessories(c) {
      const customer = c.customer || {};
      const top = el('span', { 'data-r': '1' });
      const bottom = el('span', { 'data-r': '2' });

      if (hasDraft(c.refId)) top.append(el('span.thread-draft', 'unsent reply'));

      /* What was done to it, when something was. Moderation is the one act
       * on this screen that leaves no other trace on the row. */
      if (c.moderated?.action) {
        top.append(explain(badge(c.moderated.action === 'delete' ? 'deleted' : 'hidden', 'bad'),
          `${c.moderated.by} ${c.moderated.action === 'delete' ? 'deleted' : 'hid'} this on Instagram.`));
      }

      /*
       * ONLY THE STATE THAT CHANGES WHAT YOU CAN DO. "17h left" on every row
       * is a countdown nobody asked for and it is OUR clock, not theirs —
       * the one on a person's row is how long THEY have waited. The hour
       * before a window closes is still said, once, in the head's callout,
       * which is where a fact about several rows belongs.
       */
      if (c.window?.state === 'closed' && c.window.applies) {
        /*
         * THE SAME FACT, AT ROW WIDTH.
         *
         * `windowChip` writes "Not from here", which is the right sentence
         * for a thread header and 88px wide. Beside an owner on a 128px
         * accessory line it overran and was clipped on its left edge —
         * "lot from here" — which reads as a bug rather than a fact. The
         * tooltip still carries the whole of it, and the pane header still
         * shows the full chip where there is room for one.
         */
        top.append(explain(el('span.wchip.bad', [el('span.wdot'), 'past 24h']),
          c.window.fallback || 'Instagram\u2019s 24-hour reply window has passed. '
          + 'The account can still answer in the Instagram app.'));
      }

      /*
       * THE OWNER, IN THE SMALLEST THING THAT CAN BE READ.
       *
       * This was a 16px avatar, on the argument that a name is ordinary and
       * a gap is the alarm, so only the alarm needs words. Measured, the
       * product's smallest avatar puts its initials at 8px — the house
       * ratio is 0.4 of the diameter and the smallest diameter on the scale
       * is 20px — and two letters at 8px are a texture, not a reading. A
       * column of marks nobody can resolve is not a quieter way of saying
       * who has it; it is not saying who has it.
       *
       * So: the first name, which is how the six people on this team refer
       * to each other, at the same size as everything else on these two
       * lines. The alarm keeps its asymmetry in COLOUR rather than in
       * shape — "Nobody" in warn ink, against grey names.
       */
      if (c.assignedTo) {
        const first = c.assignedTo.name.split(/\s+/)[0];
        top.append(explain(el('span', { 'data-owner': 'who' }, first),
          `${c.assignedTo.name} has this one.`));
        top.append(el('span.sr-only', `${c.assignedTo.name} has this one.`));
      } else {
        top.append(explain(el('span', { 'data-owner': 'none' }, 'Nobody'),
          'Nobody owns this one. A conversation with no name against it is the one that falls through.'));
      }

      if (c.waitingSince) {
        const hrs = (Date.now() - new Date(c.waitingSince)) / 3600000;
        const late = hrs >= 24 ? 'bad' : hrs >= 12 ? 'warn' : '';
        bottom.append(explain(
          el('span', { 'data-wait': late || '' }, waited(c.waitingSince).replace(' waiting', '')),
          `${waited(c.waitingSince)} for an answer.`));
        /*
         * THE WAIT, DRAWN. Twenty rows of time strings have to be read one
         * at a time; a queue is scanned, not read, and twenty bars answer
         * "which of these is nearly gone" in one look. The words are still
         * beside it — the bar is the second signal, never the only one.
         */
        const clock = waitClock(c.waitingSince);
        if (clock) bottom.append(clock);
      } else {
        bottom.append(time(c.lastMessageAt));
      }

      bottom.append(explain(
        el('span', { 'data-reach': '' }, compact(customer.followerCount)),
        `${count(customer.followerCount)} followers.`));

      return el('div', { 'data-acc': '' }, [top, bottom]);
    }

    function tick(c) {
      const box = el('input', {
        type: 'checkbox',
        checked: picked.has(c.refId),
        'aria-label': `Select ${c.customer?.handle || c.refId}`,
      });
      box.onchange = () => {
        if (box.checked) picked.add(c.refId); else picked.delete(c.refId);
        const row = box.closest('[role="row"]');
        if (row) row.setAttribute('aria-selected', box.checked ? 'true' : 'false');
        drawBulk();
      };
      box.onclick = (event) => event.stopPropagation();
      return box;
    }

    /**
     * THE OVERFLOW MENU, WITH VERB-AND-NOUN LABELS.
     *
     * Geist's rule, and the reason for it is this exact surface: "bare verbs
     * lose context when the row scrolls offscreen". So it is "Assign to me"
     * and "Mark resolved", never "Assign" and "Resolve".
     *
     * `drop` is decided from the row's position on the page because the list
     * scrolls inside its own column: a menu opening upwards from the second
     * row is clipped by the top of the scroll port, and one opening down
     * from the last row is clipped by the bottom. There is no third answer
     * short of the top layer, and a popover in the top layer would not
     * scroll with the row it belongs to.
     */
    function rowMenu(c, index) {
      const items = [];
      if (canHandle) {
        items.push(menuAction(c.status === 'open' ? 'Mark resolved' : 'Reopen this one',
          () => setStatus(c, c.status === 'open' ? 'resolved' : 'open')));
      }
      if (canAssign) {
        items.push(menuAction(c.assignedTo?.refId === me.employeeRefId
          ? 'Take my name off it'
          : 'Assign to me', () => assignOne(c, c.assignedTo?.refId === me.employeeRefId ? '' : me.employeeRefId)));
      }
      if (canPartner(me)) {
        items.push(menuAction(tags.get(c.refId) ? 'Open the partnership' : 'Add to partnerships…',
          async () => { await partnerDialog(c.refId); await refreshRow(c.refId); }));
      }
      /* One word for one act, portal-wide: the detail under this menu
         already says "History" and so does every card's overflow. */
      items.push(menuAction('History', () => showThreadHistory(c.refId)));
      if (readings) {
        items.push({ separator: true });
        /*
         * THE VERB THIS SCREEN WAS MISSING. Mentions, story tags and
         * comments have carried "Change what it was read as…" since the
         * model started guessing. The inbox never had it — and the inbox is
         * the screen the reading actually ROUTES, so a conversation the
         * assistant put in Complaints stayed in Complaints, counted in
         * Complaints, and no amount of work on it could say otherwise.
         */
        items.push(menuAction('Change what it was read as…', () => {
          void correctReadingDialog(c, readings, () => void afterReading(c), {
            save: (refId, change) => data.inbox.correctReading(refId, change),
          });
        }));
      }
      if (!items.length) return null;
      const near = index >= Math.max(0, rowsDrawn.length - 4);
      return menuButton(items, { drop: near ? 'up' : 'down' });
    }

    /**
     * NOTHING HERE — AND THE WAY BACK TO SOMETHING.
     *
     * An empty list is the one state where the screen knows exactly what
     * the person did and exactly how to undo it: they typed a word, or they
     * narrowed to a lane, or both. A sentence alone leaves them to find the
     * search box again and work out which control to clear, and the usual
     * answer to that is a page reload that costs everything else as well.
     */
    function emptyList() {
      const outs = [];
      if (view.term) {
        outs.push(button('Clear the search', () => {
          view.term = null;
          push();
          void drawList({ focusFirst: true });
        }, 'quiet.sm'));
      }
      if (view.signal) {
        outs.push(button('← The whole inbox', () => {
          view.signal = null;
          push();
          void drawList({ focusFirst: true });
        }, 'quiet.sm'));
      } else if (view.lane !== 'all') {
        outs.push(button('Look in every lane', () => {
          view.lane = 'all';
          push();
          void drawList({ focusFirst: true });
        }, 'quiet.sm'));
      }
      /* Its own way out rather than one of the refinements, because it is
         not one: it sits on the surface, and a button offering to drop
         "3 refinements" that also silently cleared a band showing on the
         toolbar would be undoing something the person can see. */
      if (view.priority) {
        outs.push(button(`Show every priority, not just ${view.priority}`, () => {
          view.priority = null;
          push();
          void drawList({ focusFirst: true });
        }, 'quiet.sm'));
      }
      const refined = refineCount();
      if (refined) {
        outs.push(button(`Drop the ${count(refined)} ${refined === 1 ? 'refinement' : 'refinements'}`, () => {
          view.sort = 'reach';
          view.mood = null;
          view.assigned = null;
          view.unansweredOnly = false;
          push();
          void drawList({ focusFirst: true });
        }, 'quiet.sm'));
      }
      return el('div', { 'data-nothing-here': '' }, [
        el('p.empty', view.term
          ? `No conversation in ${laneName} says “${view.term}”.`
          : view.priority
          ? `Nothing in ${laneName} is ${view.priority}.`
          : `Nothing in ${laneName} matches what is set.`),
        outs.length ? el('div.row', outs) : null,
      ].filter(Boolean));
    }

    /** WHAT IS ON SCREEN, SAID IN WORDS, because a page length reads as a
     *  finding if nothing names it as a page. */
    function showing(result) {
      return el('p.hint.listshowing', showingLine({
        shown: result.items.length,
        start: result.pagination.start,
        matched: result.pagination.matched,
        total: result.sampled,
        unit: result.sampled === 1 ? 'conversation' : 'conversations',
        whole: 'in this lane',
      }));
    }

    function skeletonRows() {
      const grid = el('div', { role: 'grid', 'aria-label': 'Loading conversations', 'aria-busy': 'true' });
      /* THE SAME TRACKS AS THE ROWS IT IS STANDING IN FOR. Without this the
         skeleton falls back to the stylesheet's no-permission shape, whose
         first track is the 1fr one — so the 20px avatar placeholder would
         be stretched across the width the handle is about to occupy, and
         the list would visibly re-column the moment it loaded. */
      grid.style.setProperty('--row-cols', ROW_COLS);
      const group = el('div', { role: 'rowgroup' });
      for (let i = 0; i < 8; i += 1) {
        group.append(el('div', { role: 'row', 'data-skel': '' }, [
          el('div', { role: 'gridcell' }, el('div.skel.skel-avatar', { style: 'width:20px;height:20px' })),
          el('div', { role: 'gridcell' }, el('div', { style: 'width:100%' }, [
            el('div.skel.skel-line.w-40'),
            el('div.skel.skel-line.sm.w-80'),
          ])),
          el('div', { role: 'gridcell' }, el('div.skel.skel-line.sm', { style: 'width:52px' })),
        ]));
      }
      grid.append(group);
      return grid;
    }

    /* ─── the bulk strip ─────────────────────────────────────────────────── */

    /**
     * THE KEYS, REACHABLE BY SOMEBODY WHO DOES NOT ALREADY KNOW THE KEY.
     *
     * `?` opens the sheet, which is no use at all to the person who has
     * never been told about `?`. A shortcut set that can only be found by
     * already knowing one of the shortcuts is a feature for the people who
     * wrote it. This sits in the strip that is pinned to the list at all
     * times — out of the way, in the same place every time, and it is how
     * the single-key shortcuts get turned off as well (WCAG 2.1.4).
     */
    function keysButton() {
      const node = button('Keys', () => { void keyboardSheet(); }, 'quiet.sm');
      node.setAttribute('data-keyhelp', '');
      node.setAttribute('aria-label', 'The keyboard shortcuts for this list');
      node.setAttribute('aria-haspopup', 'dialog');
      return node;
    }

    function bulkBar() {
      const bar = el('div.bulkbar');
      mount(bar, bulkContents());
      return bar;
    }

    function drawBulk() {
      const bar = listHost.querySelector('.bulkbar');
      if (!bar) return;
      mount(bar, bulkContents());
      measureStrip();
    }

    /**
     * AND THE LAST ROW IS NOT SWALLOWED BY THE STRIP THAT JUST GREW.
     *
     * WCAG 2.4.11, failure technique F110. The strip is pinned under the
     * rows, so the scroll port has to keep its height clear — and the height
     * changes the moment anything is ticked, which is exactly when somebody
     * is looking at the row at the bottom of the window. The padding alone
     * is not enough: a row already at the edge has to be put back into view
     * once, at the moment the strip changes size.
     */
    function measureStrip() {
      const foot = listHost.querySelector('[data-foot]');
      const body = listHost.querySelector('[data-body]');
      if (!foot || !body) return;
      const h = Math.ceil(foot.getBoundingClientRect().height) + 8;
      body.style.setProperty('--strip-h', `${h}px`);
      const here = focusedRow();
      if (here) here.scrollIntoView({ block: 'nearest' });
    }

    /**
     * BULK HANDOVER — the point of grouping is that you can act on the group.
     *
     * Sixty-one delivery complaints are one problem. Making somebody click
     * sixty-one times to hand that problem to one person charges them for
     * our categorisation instead of paying them with it.
     */
    function bulkContents() {
      if (!canAssign) {
        return el('span.hint', 'You can read this lane. Handing conversations over needs the assign permission.');
      }
      if (picked.size === 0) {
        return el('span.hint', 'Tick a few — or press x on a row — to hand them to somebody in one go.');
      }
      const who = select('who', [{ value: '', text: 'Hand them to…' }], '');
      who.setAttribute('aria-label', 'Who to hand them to');
      void data.team.employees({}).then((people) => {
        for (const person of people.items.filter((p) => p.status === 'active')) {
          who.append(el('option', { value: person.refId, text: person.name }));
        }
      });

      const assign = button('Assign', async () => {
        if (!who.value) { toast('Pick somebody first.', 'warn'); return; }
        await assignMany(who.value);
      });

      return [
        el('strong', `${count(picked.size)} selected`),
        /* In the abuse lane the useful verb is almost never "assign" — it is
         * "make this stop". Assigning stays available underneath. */
        ...moderationControls(),
        who,
        assign,
        button('Clear the selection', () => { picked.clear(); markPicked(); }, 'quiet'),
      ];
    }

    /**
     * MODERATION, WHICH ONLY EXISTS ONCE YOU GIVE PEOPLE THE VERBS.
     *
     * Surfacing abuse and offering nothing to do about it is showing somebody
     * a fire and no extinguisher. Every verb here is one Meta's API really
     * takes: hide and delete. Hiding is first and is the quietest — the
     * comment vanishes for everyone but its author, who is never told, which
     * is the one that de-escalates instead of feeding it.
     *
     * BLOCKING AND REPORTING ARE NOT HERE AND THE LINE SAYS SO. Meta gives
     * no API for either; they are things a person does in the Instagram app,
     * and when they do, we will not see it.
     */
    function moderationControls() {
      if (view.lane !== 'abuse' || picked.size === 0) return [];
      return [
        ...MODERATION.map((verb) =>
          explain(button(verb.label, () => moderate(verb), verb.key === 'hide' ? '' : 'quiet'),
            verb.line)),
        /*
         * A TOOLTIP IS NOT "NAMED ON THE SCREEN".
         *
         * The note above this function says the missing verbs are named in
         * words, because "you cannot block from here, do it in the app" is
         * usable and a silent gap is not. The sentence was in `explain()`
         * on the Delete button — a tooltip, which needs a pointer and a
         * pause, and which a keyboard or touch operator never sees at all.
         * It is the one line on this strip somebody has to read BEFORE
         * deciding the account is dealt with, so it is on the strip.
         *
         * tools/interactions.probe.html asserted this in the document's
         * own text and had been failing on it unseen.
         */
        el('span.hint', 'Blocking and reporting are done in the Instagram app — '
          + 'there is no API for either, and we cannot see it when they are.'),
      ];
    }

    /* ─── acting on rows ─────────────────────────────────────────────────── */

    /**
     * ─────────────────────────────────────────────────────────────────────
     *  ANNOUNCE, REMOVE, RE-INDEX, THEN FOCUS. IN THAT ORDER.
     * ─────────────────────────────────────────────────────────────────────
     *
     * It is the order W3C's own layout-grid example uses, and each step is
     * wrong anywhere else: announcing after the removal describes a row that
     * is no longer there, and focusing before the re-index puts the cursor
     * on a row whose position attributes are a lie.
     *
     * Without this, a colleague resolving a conversation ejects every
     * keyboard operator in the queue, silently — focus falls to `body` and
     * every subsequent keystroke goes nowhere. It is the one failure that
     * makes the product unusable rather than merely non-compliant, and it is
     * invisible to every test that asks only whether the right row left.
     *
     * `aria-busy` wraps the swap because a grid momentarily holding no rows
     * is a widget missing its required owned elements — a normative MUST,
     * and the thing that stops a screen reader narrating the teardown.
     */
    function dropRows(refIds, { trigger = null, said } = {}) {
      const grid = gridNode();
      if (!grid) return null;
      const rows = allRows();
      const going = refIds.map((id) => rowFor(id)).filter(Boolean);
      if (!going.length) return null;
      const index = Math.min(...going.map((row) => rows.indexOf(row)));
      const colSel = COLUMNS[column] || '[data-open]';

      say(said);

      grid.setAttribute('aria-busy', 'true');
      for (const row of going) row.remove();
      for (const id of refIds) picked.delete(id);
      rowTotal = Math.max(0, rowTotal - going.length);
      reindex();
      grid.removeAttribute('aria-busy');

      const landed = focusAfterRemoval({
        list: grid,
        rowSel: '[role="row"][data-ref]',
        index,
        trigger,
        colSel,
        fallback: listHost.querySelector('[data-section]'),
      });
      if (landed) setTabStop(landed.hasAttribute('data-focus') ? landed : null);
      drawBulk();
      if (!allRows().length) void drawList({ keepPage: true });
      return landed;
    }

    /** Does this conversation still belong in the view that is on screen? */
    function stillHere(c) {
      if (view.signal) return true;
      if (view.lane !== 'all' && c.lane !== view.lane) return false;
      if (view.lane === 'all' && c.lane === 'abuse') return false;
      if (view.mood && c.reading?.mood !== view.mood) return false;
      if (view.unansweredOnly && !c.waitingSince) return false;
      if (view.assigned === 'none' && c.assignedTo) return false;
      if (view.assigned === 'any' && !c.assignedTo) return false;
      return true;
    }

    /**
     * One conversation changed. Put the change on the row it belongs to, or
     * take the row away — and never redraw the lane under somebody's hands
     * to do either.
     */
    async function refreshRow(refId, { trigger = null, said = null } = {}) {
      let fresh = null;
      try {
        fresh = (await data.inbox.thread(refId)).conversation;
      } catch {
        /* The write succeeded and the read after it did not. The row is
         * stale rather than wrong, and the stamp above the list already
         * says how old the list is. */
        if (said) say(said);
        return;
      }
      rowsDrawn = rowsDrawn.map((c) => (c.refId === refId ? fresh : c));
      const row = rowFor(refId);
      if (!row) { if (said) say(said); return; }

      if (!stillHere(fresh)) {
        dropRows([refId], { trigger, said: said || 'That one has left this lane.' });
        return;
      }
      if (said) say(said);
      /* The accessories hold everything that can have changed; the opener
       * holds the handle and the subject, which cannot. Repainting one cell
       * rather than the row is what keeps the focus ring where it was. */
      const cellNode = row.querySelector('[data-acc]')?.parentElement;
      if (cellNode) mount(cellNode, accessories(fresh));
      const state = row.querySelector('[data-who]');
      if (state) {
        const old = state.querySelector('.badge:last-of-type');
        if (fresh.status && fresh.status !== 'open' && !state.textContent.includes(label(fresh.status))) {
          state.append(badge(fresh.status));
        } else if (fresh.status === 'open' && old && old.textContent === 'Resolved') {
          old.remove();
        }
      }
      markDrafts();
    }

    async function setStatus(c, status) {
      const trigger = document.activeElement;
      try {
        await data.inbox.setStatus(c.refId, status);
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
        return;
      }
      const who = c.customer?.handle || 'the conversation';
      await refreshRow(c.refId, {
        trigger: trigger && trigger.isConnected ? trigger : null,
        said: status === 'resolved' ? `${who} marked resolved.` : `${who} reopened.`,
      });
      if (selected === c.refId) void drawThread(c.refId);
    }

    async function assignOne(c, employeeRefId) {
      const trigger = document.activeElement;
      let next = null;
      try {
        next = await data.inbox.assign(c.refId, employeeRefId || null);
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
        return;
      }
      await refreshRow(c.refId, {
        trigger: trigger && trigger.isConnected ? trigger : null,
        said: next.assignedTo ? `Assigned to ${next.assignedTo.name}.` : 'Nobody has it now.',
      });
      if (selected === c.refId) void drawThread(c.refId);
    }

    /**
     * THE READING IS WHAT ROUTES THE LANES, so correcting it is the one
     * change on this screen that reliably takes a row out of the list it is
     * sitting in. That is the case `dropRows` exists for.
     */
    async function afterReading(c) {
      await refreshRow(c.refId, { said: 'Reading changed.' });
      if (selected === c.refId) void drawThread(c.refId);
    }

    async function assignMany(employeeRefId) {
      const refIds = [...picked];
      /* The same optional note as every other handover. Twelve
       * conversations arriving in somebody's queue with no word about why is
       * the case it is most worth having. */
      const why = noteBox({ placeholder: 'Anything they should know before they pick these up?' });
      const ok = await confirmDialog({
        title: `Hand ${count(refIds.length)} ${refIds.length === 1 ? 'conversation' : 'conversations'} over?`,
        body: ['They move into that person’s queue now. Nothing is sent to the customer.', why],
        confirmText: 'Assign them',
        cancelText: 'Not yet',
        tone: '',
      });
      if (!ok) return;
      /* Read before the write, so ⌘Z has somewhere to put them back. */
      const before = new Map(refIds.map((id) => [
        id, rowsDrawn.find((c) => c.refId === id)?.assignedTo?.refId || '',
      ]));
      try {
        const result = await data.inbox.assignMany(refIds, employeeRefId, { note: why.value });
        lastBulk = { verb: 'assign', before };
        const gone = refIds.filter((id) => {
          const c = rowsDrawn.find((row) => row.refId === id);
          return c && !stillHere({ ...c, assignedTo: { refId: employeeRefId } });
        });
        toast(`${count(result.assigned)} handed to ${result.to}. ⌘Z puts them back.`);
        if (gone.length) dropRows(gone, { said: `${count(result.assigned)} handed to ${result.to}.` });
        else {
          say(`${count(result.assigned)} handed to ${result.to}.`);
          picked.clear();
          markPicked();
          for (const id of refIds) void refreshRow(id);
        }
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }

    /**
     * ⌘Z PUTS THE LAST BULK HANDOVER BACK, and refuses honestly for
     * everything else. A delete on Instagram cannot be undone by us or by
     * anybody, and an undo that silently does nothing is worse than no undo
     * at all — it is a promise that the thing is reversible.
     */
    async function undoBulk() {
      if (!lastBulk) { toast('Nothing to undo.', 'warn'); return; }
      const { before } = lastBulk;
      lastBulk = null;
      try {
        for (const [refId, was] of before) {
          await data.inbox.assign(refId, was || null);
        }
        toast(`${count(before.size)} put back.`);
        say(`${count(before.size)} conversations put back where they were.`);
        void drawList({ keepPage: true });
      } catch (error) {
        toast(error.message || 'That did not go back.', 'bad');
      }
    }

    async function moderate(verb) {
      const refIds = [...picked];
      const ok = await confirmDialog({
        title: `${verb.label} ${count(refIds.length)} ${refIds.length === 1 ? 'comment' : 'comments'}?`,
        body: [
          verb.line,
          'It happens on Instagram, now, and your name goes on it in the activity log.',
          verb.key === 'delete' ? 'Deleting cannot be undone, by us or by you.' : null,
        ].filter(Boolean),
        confirmText: verb.label,
        cancelText: 'Leave them',
      });
      if (!ok) return;
      try {
        const result = await data.moderation.act(refIds, verb.key);
        lastBulk = null;
        toast(`${verb.label}: ${count(result.changed)}.`);
        /*
         * THE ROWS STAY, AND SAY WHAT WAS DONE TO THEM.
         *
         * Hiding is an act on the COMMENT, not on the conversation: the
         * thread is still in the lane afterwards, which is exactly what a
         * reload shows. Taking the rows away and then re-fetching an empty
         * list put them straight back — a flicker that teaches somebody
         * their moderation did not take. So the row is repainted with the
         * verb on it instead.
         */
        say(`${count(result.changed)} ${verb.key === 'hide' ? 'hidden' : 'deleted'}.`);
        picked.clear();
        markPicked();
        for (const refId of refIds) await refreshRow(refId);
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }

    /**
   * One sentence for both window states, pluralised properly.
   *
   * "1 are past 24 hours" shipped, which is the kind of thing that makes a
   * careful reader doubt the numbers beside it.
   *
   * ────────────────────────────────────────────────────────────────────────
   * AND IT IS A GUIDE, NOT A REGULATION.
   *
   * "after that a reply HAS TO BE typed in the Instagram app rather than
   * here, so NOTHING IS RECORDED against a name" was written the way a
   * notice on a wall is written: passive, impersonal, announcing a law. It
   * never said WHOSE law, which is the part that matters — the 24 hours are
   * Instagram's, not ours, and a reader who cannot tell the difference will
   * blame the screen in front of them for it.
   *
   * So: name the clock's owner, say what you do about it, then say the one
   * consequence worth knowing. Situation, action, cost.
   */
  function windowLine(closing, closed) {
    const parts = [];
    if (closed > 0) {
      parts.push(`${closed} ${closed === 1 ? 'conversation has' : 'conversations have'} passed `
        + 'Instagram\u2019s 24-hour reply window');
    }
    if (closing > 0) {
      /* Self-contained when it stands alone, because then there is no first
         clause for "it" to point back at. */
      parts.push(closed > 0
        ? `${closing} more ${closing === 1 ? 'passes' : 'pass'} it within the hour`
        : `${closing} ${closing === 1 ? 'conversation passes' : 'conversations pass'} `
          + 'Instagram\u2019s 24-hour reply window within the hour');
    }
    const how = closed === 0
      ? 'Once one passes, answering it means using the Instagram app'
      : (closed === 1 && closing === 0
        ? 'Answering it means using the Instagram app'
        : 'Answering one that has passed means using the Instagram app');
    return `${parts.join(', and ')}. ${how}, and replies sent from there are not `
      + 'recorded here against anybody\u2019s name.';
  }

    function push() {
      const url = new URL(location.href);
      url.search = '';
      url.searchParams.set('lane', view.lane);
      url.searchParams.set('sort', view.sort);
      if (view.mood) url.searchParams.set('mood', view.mood);
      if (view.unansweredOnly) url.searchParams.set('unanswered', 'true');
      if (view.assigned) url.searchParams.set('assigned', view.assigned);
      if (view.priority) url.searchParams.set('priority', view.priority);
      if (view.signal) url.searchParams.set('signal', view.signal);
      if (view.term) url.searchParams.set('q', view.term);
      if (selected) url.searchParams.set('c', selected);
      history.replaceState(null, '', url);
    }

    /* ─── the keyboard ───────────────────────────────────────────────────── */

    /**
     * ─────────────────────────────────────────────────────────────────────
     *  THE MAP. One tab stop for the whole grid; everything else is a key.
     * ─────────────────────────────────────────────────────────────────────
     *
     * Three independently built inboxes converge on j/k, Enter and o, x, /,
     * ? and Escape-to-clear, so almost nothing here is ours: `p`, the order
     * Escape unwinds things in, and scoping ⌘A to the loaded page are the
     * three that are.
     *
     * WE DO NOT TAKE TAB FOR THE LANES, however convenient it would be.
     * Superhuman can, because Superhuman is a desktop application. On the
     * web, Tab belongs to the browser's own sequence, and stealing it breaks
     * the one navigation guarantee every assistive technology depends on.
     */
    const MAP = [
      ['↑ ↓ or j k', 'Move down and up the list, keeping the column you are in'],
      ['← →', 'Move across the row — tick, conversation, star, more'],
      ['Home / End', 'First and last control on the row'],
      ['Enter or o', 'Open the conversation in the pane'],
      ['Space or x', 'Tick this one for a bulk handover'],
      ['⇧ ↑ ↓', 'Extend the selection by one row'],
      ['⌘A', 'Tick everything on this page — only this page'],
      ['s', 'Star it'],
      ['e', 'Mark it resolved, or reopen it'],
      ['p', 'Partnership — put it in the pipeline, or open the one it is in'],
      [']  [', 'Resolve it and move to the next, or the previous'],
      ['u', 'Back to the list from the pane'],
      ['/', 'Search this lane'],
      ['f', 'The lane picker'],
      ['F6', 'Cycle the list, the conversation and the filters'],
      ['⌘Z', 'Put the last bulk handover back'],
      ['Esc', 'Close the menu, then the search, then the selection, then the pane'],
      ['?', 'This sheet'],
    ];

    function wireKeys() {
      listHost.addEventListener('keydown', onGridKey);
      document.addEventListener('keydown', onGlobalKey);
    }

    function onGridKey(event) {
      const row = event.target.closest?.('[role="row"][data-ref]');
      if (!row) return;
      const rows = allRows();
      const at = rows.indexOf(row);
      const cells = cellsOf(row);
      const here = cells.indexOf(event.target.closest('[data-focus]'));
      const k = event.key;
      const plain = !event.metaKey && !event.ctrlKey && !event.altKey;
      const keys = singleKeysOn();

      const go = (to, { extend = false } = {}) => {
        const next = rows[Math.min(Math.max(to, 0), rows.length - 1)];
        if (!next) return;
        if (extend) {
          for (const r of [row, next]) picked.add(r.dataset.ref);
          markPicked();
        }
        focusCell(next, here < 0 ? column : here);
        next.scrollIntoView({ block: 'nearest' });
        /* Walking the list moves the pane with it, debounced, which is what
         * makes a queue readable with one hand. Only when the pane is
         * already open: arrowing down a list nobody has opened yet must not
         * start opening conversations. */
        if (selected) choose(next.dataset.ref, { walking: true });
      };

      if (k === 'ArrowDown' || (plain && keys && k === 'j')) {
        event.preventDefault(); go(at + 1, { extend: event.shiftKey }); return;
      }
      if (k === 'ArrowUp' || (plain && keys && k === 'k')) {
        event.preventDefault(); go(at - 1, { extend: event.shiftKey }); return;
      }
      if (k === 'ArrowRight') { event.preventDefault(); focusCell(row, here + 1); return; }
      if (k === 'ArrowLeft') { event.preventDefault(); focusCell(row, here - 1); return; }
      if (k === 'Home') {
        event.preventDefault();
        if (event.ctrlKey || event.metaKey) go(0); else focusCell(row, 0);
        return;
      }
      if (k === 'End') {
        event.preventDefault();
        if (event.ctrlKey || event.metaKey) go(rows.length - 1); else focusCell(row, cells.length - 1);
        return;
      }
      if (k === 'Enter' || (plain && keys && k === 'o')) {
        event.preventDefault(); choose(row.dataset.ref); return;
      }
      if (k === ' ' || (plain && keys && k === 'x')) {
        event.preventDefault();
        const id = row.dataset.ref;
        if (picked.has(id)) picked.delete(id); else picked.add(id);
        markPicked();
        say(`${picked.size ? count(picked.size) : 'Nothing'} selected.`, { throttle: 400, key: 'pick' });
        return;
      }
      if ((event.metaKey || event.ctrlKey) && k.toLowerCase() === 'a') {
        /* SCOPED TO WHAT IS LOADED, deliberately. "Select all" over a lane
         * of 282 when twenty are on screen is a promise about 262 rows
         * nobody has seen, and the bulk call takes fifty at most. */
        event.preventDefault();
        for (const r of rows) picked.add(r.dataset.ref);
        markPicked();
        say(`${count(picked.size)} selected — everything on this page.`);
        return;
      }
      if (plain && keys && (k === 's' || k === 'e' || k === 'p')) {
        event.preventDefault();
        void rowAct(k, row);
      }
    }

    async function rowAct(k, row) {
      const c = rowsDrawn.find((one) => one.refId === row.dataset.ref);
      if (!c) return;
      if (k === 's') { row.querySelector('.star')?.click(); return; }
      if (k === 'e') { await setStatus(c, c.status === 'open' ? 'resolved' : 'open'); return; }
      if (k === 'p') {
        if (!canPartner(me)) { toast('Partnerships is not on this account.', 'warn'); return; }
        await partnerDialog(c.refId);
        await refreshRow(c.refId);
      }
    }

    function onGlobalKey(event) {
      if (event.defaultPrevented) return;
      const k = event.key;

      if (k === 'Escape') { escapeLadder(); return; }
      if (k === 'F6') { event.preventDefault(); cycleRegions(); return; }
      if ((event.metaKey || event.ctrlKey) && k.toLowerCase() === 'z' && !typing()) {
        event.preventDefault(); void undoBulk(); return;
      }
      if (typing() || !singleKeysOn()) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (k === '/') {
        event.preventDefault();
        listHost.querySelector('.listfind')?.focus();
        return;
      }
      if (k === 'f') {
        event.preventDefault();
        listHost.querySelector('#lanepick')?.focus();
        return;
      }
      if (k === '?') { event.preventDefault(); void keyboardSheet(); return; }
      if (k === 'u') {
        event.preventDefault();
        closePane();
        return;
      }
      if (k === ']' || k === '[') { event.preventDefault(); void resolveAndStep(k === ']' ? 1 : -1); }
    }

    /**
     * ESCAPE UNWINDS THE INNERMOST THING FIRST, and the order is ours
     * because nobody publishes one: a menu (which eats its own Escape in
     * gallery.js), then the search, then the selection, then the pane.
     * Getting it the other way round means one press throws away a
     * selection somebody spent a minute building.
     */
    function escapeLadder() {
      const find = listHost.querySelector('.listfind');
      if (find && document.activeElement === find) {
        /* Two rungs, not one. The first press empties the box — somebody
         * who meant to search again is still in it. The second hands the
         * keyboard back to the rows, because an empty box with the focus
         * still in it is a dead end, and Escape is the key people press
         * when they want out of one. */
        if (find.value) {
          find.value = '';
          view.term = null;
          push();
          void drawList();
          return;
        }
        handBack();
        return;
      }
      if (picked.size) {
        picked.clear();
        markPicked();
        say('Selection cleared.');
        return;
      }
      if (view.term) {
        view.term = null;
        push();
        void drawList();
        return;
      }
      if (selected) closePane();
    }

    /** The keyboard, back on the rows where it came from. */
    function handBack() {
      const node = (tabStop && tabStop.isConnected)
        ? tabStop
        : gridNode()?.querySelector('[data-focus]');
      if (node) { node.focus(); setTabStop(node); }
    }

    function closePane() {
      if (!selected) return;
      const row = rowFor(selected);
      selected = null;
      push();
      markCurrent();
      if (grid3.dataset.view !== 'split') grid3.dataset.view = 'list';
      void drawThread(null);
      if (row) focusCell(row, column);
    }

    /**
     * F6 CYCLES THE REGIONS, which is the one keyboard convention for
     * "somewhere else on this screen" that predates every product on it.
     * Understanding 2.4.11 names it as the way out of a pane whose content
     * can grow past the viewport.
     */
    function cycleRegions() {
      const here = document.activeElement;
      const inList = listHost.contains(here);
      const inPane = threadHost.contains(here);
      if (inList) {
        const first = threadHost.querySelector('button, a, textarea, input, select');
        if (first) { first.focus(); say('Conversation.'); return; }
      }
      if (inList || inPane) {
        const filter = listHost.querySelector('#lanepick, .listfind');
        if (filter) { filter.focus(); say('Filters.'); return; }
      }
      const stop = tabStop && tabStop.isConnected ? tabStop : cellsOf(allRows()[0] || el('div'))[0];
      if (stop) { stop.focus(); say('The list.'); }
    }

    /** Resolve the open conversation and move on, without going back to the
     *  list to do it. Gmail's `]` and `[`, and the reason they exist. */
    async function resolveAndStep(direction) {
      if (!selected) { toast('Open a conversation first.', 'warn'); return; }
      const c = rowsDrawn.find((one) => one.refId === selected);
      if (!c) return;
      const rows = allRows();
      const at = rows.findIndex((row) => row.dataset.ref === selected);
      const next = rows[at + direction];
      if (c.status === 'open') await setStatus(c, 'resolved');
      if (next) choose(next.dataset.ref);
      else say('That was the last one on this page.');
    }

    function step(direction) {
      const rows = allRows();
      const at = rows.findIndex((row) => row.dataset.ref === selected);
      const next = rows[at + direction];
      if (!next) return;
      choose(next.dataset.ref);
      next.scrollIntoView({ block: 'nearest' });
    }

    async function keyboardSheet() {
      const on = singleKeysOn();
      const box = el('input', { type: 'checkbox', checked: !on });
      box.onchange = () => {
        setSingleKeys(!box.checked);
        say(box.checked ? 'Single-key shortcuts turned off.' : 'Single-key shortcuts turned on.');
      };
      await confirmDialog({
        title: 'Keys on this screen',
        body: [
          el('dl', { 'data-keys': '' }, MAP.flatMap(([keyName, what]) => [
            el('dt', keyName), el('dd', what),
          ])),
          el('label.inline.top', { style: 'margin:16px 0 0' },
            [box, 'Turn the single-letter keys off. ⌘ and arrow keys keep working.']),
          el('p.hint', { style: 'margin:8px 0 0' },
            'They are already off while you are typing in a box.'),
        ],
        confirmText: 'Close',
        cancelText: '',
        tone: '',
      });
    }

    /* ─── the conversation ───────────────────────────────────────────────── */

    /**
     * The reading pane.
     *
     * THE HEADER SAYS WHERE YOU ARE IN THE QUEUE, which is the whole
     * difference between a preview pane and a detail page: "3 of 282 in
     * Needs you", with a step either side, so the next one is one press away
     * and the list never has to be re-found. It also carries the row's
     * accessories, because the list stops drawing them the moment this is
     * open — they are moved, not dropped.
     */
    async function drawThread(refId) {
      if (!refId) {
        threadHost.setAttribute('aria-label', 'Conversation');
        mount(threadHost, emptyPane());
        return;
      }
      mount(threadHost, [paneHead(null),
        el('div', { 'data-panescroll': '' }, el('div.card', el('div.skel.skel-block')))]);
      let loaded = null;
      try {
        /*
         * ONE CALL FOR BOTH, AND ONLY WHEN SOMEBODY CAN SEE THEM.
         *
         * These were two endpoints fetched on every thread open, for two
         * tables that only Wouch staff are shown. Every employee in every
         * business was paying two round trips for a band they are not
         * allowed to look at. `interactions.reading` returns both, and it
         * is not called at all unless the gate is open.
         */
        const [thread, reading] = await Promise.all([
          data.inbox.thread(refId),
          canSeeReading(me) ? data.interactions.reading(refId) : { topics: [], goals: [] },
        ]);
        loaded = { thread, reading };
      } catch (error) {
        const failed = note('bad', error?.message || 'This conversation did not load.');
        failed.classList.add('failed');
        failed.setAttribute('role', 'alert');
        mount(threadHost, [paneHead(null),
          el('div', { 'data-panescroll': '' }, el('div.card', el('div.retry', [
            failed,
            button('Try again', () => void drawThread(refId), 'quiet.sm'),
          ])))]);
        console.error(error);
        return;
      }
      if (selected !== refId) return;   /* they walked on while this was out */

      const { thread, reading } = loaded;
      const c = thread.conversation;
      const customer = c.customer || {};
      const flagged = customer.flagged;
      threadHost.setAttribute('aria-label',
        `Conversation with ${customer.handle || customer.displayName || 'this customer'}`);

      /*
       * THE HEAD IS PINNED AND EVERYTHING ELSE SCROLLS UNDER IT, which is
       * what puts the reply box on the screen instead of below it.
       *
       * `.chatpane` is already a flex column whose body scrolls and whose
       * composer is `flex: 0 0 auto` — it only ever needed a definite
       * height to resolve its `height: 100%` against. Given one, the box
       * somebody types in sits at the bottom of the visible pane; the two
       * tables of what the model read go under it, for the person who
       * scrolls down to ask.
       */
      mount(threadHost, [
        paneHead(c),
        el('div', { 'data-panescroll': '' }, [
        /*
         * A CHAT SCREEN, because that is what a DM thread is. Everything you
         * need was on the old one and the one reading that should come for
         * free — who said which — had to be read off a label. Every person
         * who opens this has read thousands of chat threads; the shape is
         * already in their hands.
         */
        el('div.chatpane', [
          el('div.chathead', [
            el('div.chathead-top', [
              avatar(customer.handle, customer.displayName),
              /*
               * THE HANDLE IS A DOOR HERE TOO. "Who is this, and what have
               * they said to us before" is the first question a message
               * raises and the last one this header answered.
               */
              el('div.chathead-who', [
                customer.handle
                  ? el('a.wholink', {
                      href: `/app/person.html?h=${encodeURIComponent(customer.handle)}`,
                      'aria-label': 'Everything they have sent you',
                    }, el('strong', customer.handle))
                  : el('strong', customer.displayName || 'Unnamed customer'),
                el('span.hint', `${conversationWord(c)} on ${label(c.platform)}`),
              ]),
              el('div.chathead-acts', [
                starButton(c.refId, { starred: starred.has(c.refId) }),
                /*
                 * THE HANDSHAKE, BESIDE THE STAR, where the other row-level
                 * marks are. The strip below used to carry an "Add to
                 * Partnerships" button for every conversation that was not
                 * one — a permanent announcement of an absence. This is the
                 * same control the list row carries, so the verb is in one
                 * shape in both places, and the strip now appears only when
                 * there is a partnership to show.
                 */
                canPartnerHere
                  ? partnerControl(c.refId, { tags, me, can: hasAccount(c), after: () => refresh(c) })
                  : null,
                /* RETURNED, NOT VOIDED. `button` marks itself busy and
                 * reports a failure for any handler that hands it a promise
                 * — and `void` is precisely the thing that hides one. */
                button('History', () => showThreadHistory(c.refId), 'quiet'),
                resolveAction(c, { onChanged: refresh }),
                handAction(c, { canAssign, onChanged: refresh }),
                priorityButton(c, { canAssign, onChanged: refresh }),
                readings
                  ? menuButton([menuAction('Change what it was read as\u2026', () => {
                      void correctReadingDialog(c, readings, () => refresh(c), {
                        save: (id, change) => data.inbox.correctReading(id, change),
                      });
                    })], { drop: 'down' })
                  : null,
              ].filter(Boolean)),
            ]),
            /*
             * The badges drop to their own line rather than competing with
             * the buttons for the right-hand end. They are what we KNOW; the
             * buttons are what you can DO, and the two reading jobs were
             * sharing one row.
             */
            /*
             * ONE ACCENT IN THIS ROW, AND IT IS THE ONE THAT CHANGES.
             *
             * This row could paint four accent-tinted chips at once — a
             * follower count, "verified", "follows us" and who has it — in a
             * region whose budget is one. Three of the four are standing
             * facts about a person: true before you opened the conversation,
             * true after you close it, and nothing you can act on. The
             * fourth is the only one that moves and the only one somebody
             * does something about.
             *
             * So the facts go plain and the accent stays on the assignment.
             * The words are unchanged; what goes is the claim that all four
             * are equally worth looking at. Person and Moment reached the
             * same answer about `verified` separately.
             */
            el('div.chathead-badges', [
              badge(c.status),
              customer.followerCount ? badge(`${compact(customer.followerCount)} followers`, null) : null,
              customer.isVerified ? badge('verified', null) : null,
              customer.followsUs ? badge('follows us', null) : null,
              c.assignedTo ? badge(`assigned: ${c.assignedTo.name || 'someone'}`, 'info') : badge('unassigned', 'warn'),
            ].filter(Boolean)),
            /*
             * THE PIPELINE STATE, UNDER THE HEADER AND ABOVE THE WORDS. This
             * is the screen people spend the day in and the one an offer
             * arrives on, so it is the surface where "is this business, and
             * what is it worth" has to be answerable without opening
             * anything.
             */
            partnerBar(c.refId, { me, can: hasAccount(c), after: () => refresh(c) }),
          ]),

          /* Warnings sit ABOVE the conversation, never inside it. A note
           * rendered between two bubbles reads as something somebody said. */
          (flagged?.needsPerson || c.mentionContext?.note
            || (c.handover || []).some((h) => h.note))
            ? el('div.chatnotes', [
                /*
                 * WHY THIS LANDED ON YOU. Written by whoever moved it, on
                 * the screen where work gets handed over, and read here —
                 * which is the only screen the person who inherited it will
                 * open.
                 */
                ...(c.handover || []).filter((h) => h.note).map((h) => note('info', [
                  `${h.by} moved this to ${h.to || 'nobody'} `,
                  time(h.at),
                  `: “${h.note}”`,
                ])),
                flagged?.needsPerson
                  ? note('warn', `Put in front of a person: ${flagged.reason || 'no reason recorded'}`
                      + (flagged.seenBefore ? ` — and "${flagged.seenBefore.subject}" came up before, worth reading first.` : ''))
                  : null,
                c.mentionContext?.note ? note('info', c.mentionContext.note) : null,
              ].filter(Boolean))
            : null,

          /*
           * OPENED AT THE NEWEST MESSAGE, like every messaging app — but
           * only once there is a thread to be at the end of. See
           * `data-short` in the sheet: under four messages, bottom-anchoring
           * is seven hundred pixels of nothing over one sentence.
           */
          atBottom(el('div.chatbody', chatThread(thread.messages, {
            who: customer,
            storyFor: (m) => (thread.story && m.direction === 'inbound'
              && m === thread.messages.find((x) => x.direction === 'inbound')
              ? thread.story : null),
          }))),

          el('div.chatfoot', replyBox(c, { who: customer, onSent: refresh, me })),
        ].filter(Boolean)),

        /*
         * ══════════════════════════════════════════════════════════════════
         *  THE TWO READING TABLES ARE OURS NOW, NOT THE BUSINESS'S.
         * ══════════════════════════════════════════════════════════════════
         *
         * They were drawn here for everybody, as two `card()`s, hidden when
         * empty. Three things changed and all three are deliberate.
         *
         * THEY ARE STAFF-ONLY. Both tables are the assistant's own
         * internals — how it classified, what it was aiming at, what it
         * accepted as proof — printed in the business's own type on the
         * business's own screen. `resolved_by_customer` is a word from our
         * schema, it arrives with no way to argue with it, and the failure
         * is somebody reading it back to a customer as their record.
         *
         * THEY ARE NOT HIDDEN WHEN EMPTY. For a customer an empty table is
         * clutter. On a staff diagnostic it is the finding: "the reader
         * recorded nothing here" and "this screen does not show it" are
         * different facts and have to be distinguishable without opening a
         * console.
         *
         * AND THEY ARE NOT DRAWN HERE. The same two tables belong on every
         * interaction detail in the product, so they live in
         * `shared/reading.js` and this screen composes them — which is what
         * stops the next one being added to the inbox and forgotten on
         * mentions, the way these two were.
         */
        canSeeReading(me)
          ? readingPanels({ ...reading, noun: 'conversation' })
          : null,
        ].filter(Boolean)),
      ]);

      const pane = threadHost.querySelector('.chatpane');
      if (pane && (thread.messages || []).length <= 3) pane.setAttribute('data-short', '');

      function refresh(one) {
        void drawThread(one.refId);
        void refreshRow(one.refId);
      }
    }

    /**
     * WHERE YOU ARE IN THE QUEUE, AND THE WAY ON.
     *
     * The steppers are NEVER DISABLED. At the ends they are inactive —
     * de-emphasised, still focusable, and they say what the blocker is when
     * pressed, which is the one question a greyed-out button cannot answer.
     */
    function paneHead(c) {
      const rows = allRows();
      const at = rows.findIndex((row) => row.dataset.ref === selected);
      const where = at < 0
        ? 'Reading one conversation'
        : `${count(pageStart + at + 1)} of ${count(rowTotal)} in ${laneName}`;

      const up = button('↑', () => step(-1), 'quiet.sm');
      up.setAttribute('aria-label', 'The conversation before this one');
      const down = button('↓', () => step(1), 'quiet.sm');
      down.setAttribute('aria-label', 'The conversation after this one');
      blockWhen(up, at > 0 ? null : 'This is the first one on this page.');
      blockWhen(down, at >= 0 && at < rows.length - 1 ? null : 'This is the last one on this page.');

      const full = grid3.dataset.view === 'full';
      const expand = button(full ? 'Show the list' : 'Full width', () => {
        grid3.dataset.view = full ? 'split' : 'full';
        void drawThread(selected);
      }, 'quiet.sm');
      expand.setAttribute('aria-pressed', full ? 'true' : 'false');

      const close = button('Close', () => closePane(), 'quiet.sm');
      close.setAttribute('aria-label', 'Close the conversation and go back to the list');

      /*
       * THE TWO BUTTONS TRAVEL TOGETHER. The head wraps — it has to, the
       * pane is a column whose width somebody drags — and a wrapping flex
       * row orphans whatever falls off the end. "Close" alone on a second
       * line, left-aligned under the facts, is what that looks like. In
       * their own box they wrap as a pair and stay at the right, because
       * the box carries the auto margin that used to be a spacer.
       */
      return el('div', { 'data-panehead': '' }, [
        el('span', { 'data-at': '' }, where),
        up, down,
        c ? paneFacts(c) : null,
        el('div', { 'data-acts': '' }, [expand, close]),
      ].filter(Boolean));
    }

    /** The accessories the list stops drawing while this is open. */
    function paneFacts(c) {
      const node = el('div', { 'data-acc': '' });
      if (c.window?.state === 'closed' || c.window?.state === 'closing') {
        const chip = windowChip(c.window);
        if (chip) node.append(chip);
      }
      if (c.waitingSince) {
        const hrs = (Date.now() - new Date(c.waitingSince)) / 3600000;
        node.append(el('span', { 'data-wait': hrs >= 24 ? 'bad' : hrs >= 12 ? 'warn' : '' },
          waited(c.waitingSince)));
      }
      const reach = c.customer?.followerCount;
      /* ONE PERSON'S OWN FOLLOWER COUNT IS NOT "REACH". Reach in this
       * product is a sum across accounts and an estimate; this is a single
       * figure Instagram gives us about one account, and calling it the
       * estimate makes the estimate look measured everywhere else. */
      if (reach) node.append(el('span', { 'data-reach': '' }, `${compact(reach)} followers`));
      return node;
    }

    /**
     * Nothing open.
     *
     * Not a shrug. It says what the pane is for and what the order means,
     * because somebody who has just filtered to an empty lane and somebody
     * who has simply not opened anything yet are in different situations and
     * the same grey box answers neither.
     */
    function emptyPane() {
      const node = card(null, null, el('div.emptypane', [
        el('p.empty', { style: 'margin:0 0 6px' }, 'Pick a conversation to read it here.'),
        el('p.hint', { style: 'margin:0' },
          'They are ordered by what it costs to miss them \u2014 reach first, then how long '
          + 'somebody has been waiting. The one at the top is the one to read. '
          + 'Press ? for the keys.'),
      ]));
      /* Marked so it can take the height of the column beside it. A short
       * card next to a full-height list reads as a panel that failed to
       * load rather than a pane with nothing in it yet. */
      node.setAttribute('data-nothing', '');
      return node;
    }
  });
