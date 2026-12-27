/**
 * The inbox — lanes on the left, one thread on the right.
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
 * good morning. Newest and longest-waiting are both one click away.
 *
 * Three things here are the server's decisions, honoured rather than
 * re-derived:
 *   - `canReply` and `replyBlockedReason` — whether the platform will accept
 *     a reply at all. A box that takes text and then answers 409 is worse
 *     than a disabled one that says why.
 *   - `canModerateComments` — hide and delete exist only on our own media.
 *   - the reading is per customer, not per thread.
 */
import { page, param } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, table, badge, time, label, loading, button, note, toast, select,
  compact, count, avatar, confirmDialog,
  windowChip, hours, explain, pageState, pager, showingLine, searchBox,
} from '/shared/ui.js';
/* `replyBox`, `resolveAction` and `handAction` are one composer and one pair
   of verbs for the whole product — the person page mounts the same three.
   See the block at the foot of gallery.js for why they are shared. */
import { hasDraft, onDraftChange } from '/shared/drafts.js';
import { freshBar, arrivedBar, watchReturn, listPrint } from '/shared/live.js';
import {
  chatThread, conversationWord, atBottom, noteBox, showThreadHistory,
  replyBox, resolveAction, handAction, starButton, waited, waitClock,
  partnerControl, partnerTags, partnerBar,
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
];

/**
 * The moderation verbs, with what each one actually does to a real person on
 * the other end. Said in the confirm dialog, because "Hide" and "Block" look
 * equally harmless as two buttons side by side and are not.
 */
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

const MOOD_TONE = { happy: 'good', unhappy: 'bad', neutral: 'flat', unclear: 'unknown' };
const MOOD_LABEL = { happy: 'Happy', unhappy: 'Unhappy', neutral: 'Neutral', unclear: 'Could not tell' };

page({ portal: 'enterprise', title: 'Inbox', subtitle: 'Everything said to you, ordered by what it costs to miss.' },
  async ({ host, me }) => {
    const canAssign = me.permissions.includes('conversations.assign');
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
    /* And which of these threads is in the partnerships pipeline. This is
     * the surface the pipeline was built for — "who handles partnerships"
     * is the lowest-count, highest-reach question on the unanswered list —
     * and until now the only way in was to go and find the board. */
    let tags = new Map();

    const view = {
      lane: param('lane') || 'needs_you',
      sort: param('sort') || 'reach',
      mood: param('mood') || null,
      unansweredOnly: param('unanswered') === 'true',
      assigned: param('assigned') || null,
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
       *
       * In the URL with the rest of the view, for the same reason the rest
       * of it is: "the delivery complaints that mention Tuesday" is a thing
       * somebody pastes into a message to a colleague.
       */
      term: param('q') || null,
    };
    let selected = param('c');
    /* Held across redraws so a tick survives a sort change — otherwise
     * choosing twelve threads and then reordering them loses all twelve. */
    const picked = new Set();

    const laneHost = el('div');
    const listHost = el('div');
    const threadHost = el('div');

    mount(host, [laneHost, el('div.grid.inboxgrid', [listHost, threadHost])]);

    /*
     * ═════════════════════════════════════════════════════════════════
     *  AND THE KEYBOARD CAN WALK IT.
     * ═════════════════════════════════════════════════════════════════
     *
     * The rows were `<li>` elements with a click handler on them. Nothing
     * else: not focusable, not announced as a list of anything, not
     * reachable without a pointer at all. This is the screen somebody sits
     * in for a day, and its one control was mouse-only.
     */
    const threadRows = () => [...listHost.querySelectorAll('li.thread')];
    let walkTimer = null;

    /** Move the highlight at once, so the arrow key feels like a key. */
    function markRow(row) {
      for (const other of threadRows()) {
        const here = other === row;
        other.classList.toggle('on', here);
        other.setAttribute('aria-selected', here ? 'true' : 'false');
        other.tabIndex = here ? 0 : -1;
      }
    }

    /**
     * THE LIST KEEPS ITS OWN DRAFT MARKS UP TO DATE.
     *
     * The mark used to appear because clicking a row re-fetched the lane
     * and rebuilt every row from scratch. That re-fetch is gone \u2014 it blanked
     * the list for 180ms every time somebody moved the highlight \u2014 so the
     * marks are reconciled in place instead, from the row that is already
     * on screen. Reading the store is a property lookup; this is cheap
     * enough to run on every keystroke, which is when it runs.
     */
    function markDrafts() {
      for (const row of threadRows()) {
        const meta = row.querySelector('.thread-meta');
        if (!meta) continue;
        const mark = meta.querySelector('.thread-draft');
        const wanted = hasDraft(row.dataset.ref);
        if (wanted && !mark) meta.append(el('span.hint.thread-draft', 'unsent reply'));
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
     * This screen fetched once and then sat there. Somebody who opened it
     * at nine and worked out of it all morning was reading a nine o'clock
     * list, and nothing on the screen said so — which is the failure, more
     * than the staleness itself. A list that admits its age can be worked
     * with; one that looks current is one people decide on.
     *
     * The list is NOT rebuilt on a timer. See `shared/live.js`: a repaint
     * under somebody's hands moves the row they were about to press and
     * throws away where they were. Coming back to the tab is checked
     * quietly, and anything that changed is OFFERED rather than applied.
     * ══════════════════════════════════════════════════════════════════════
     */
    let fetchedAt = Date.now();
    let printed = '';
    let checking = false;
    let arrived = null;

    /** The fresh/arrived strip, redrawn in place without touching the rows. */
    const liveHost = el('div.livehost');

    function drawLive() {
      mount(liveHost, [
        freshBar({
          at: fetchedAt,
          busy: checking,
          noun: 'lane',
          onRefresh: () => { arrived = null; void drawList({ keepPage: true }); },
        }),
        arrived
          ? arrivedBar({
              n: arrived.n,
              noun: 'conversations',
              onShow: () => { arrived = null; void drawList({ keepPage: true }); },
            })
          : null,
      ].filter(Boolean));
    }

    watchReturn(async () => {
      checking = true;
      drawLive();
      try {
        const fresh = await data.inbox.list({ ...view, cursor: paging.cursor });
        const now = listPrint(fresh.items);
        /*
         * HOW MANY ARE NEW, and null when we cannot honestly say. A row
         * that moved up the lane because somebody answered it is a change
         * worth offering and is not an arrival, so it is not counted as
         * one — "3 new" over a list where nothing arrived is a number the
         * screen invented.
         */
        if (now !== printed) {
          const had = new Set(printed.split('|').map((p) => p.split('@')[0]));
          const fresherCount = fresh.items.filter((row) => !had.has(row.refId)).length;
          /*
           * `null` INSIDE THE OBJECT IS NOT THE SAME AS NO OBJECT.
           *
           * No object means the lane is as we left it. An object with a
           * null count means it changed in a way we cannot count: somebody
           * answered a conversation and it moved, or a colleague closed
           * one. That is worth offering and it is NOT an arrival, so it is
           * not announced as one — "3 new" over a lane where nothing
           * arrived is a number the screen invented.
           */
          arrived = { n: fresherCount || null };
        }
      } finally {
        checking = false;
        drawLive();
      }
    });

    /**
     * ONE PLACE A ROW BECOMES THE OPEN ONE, so the pointer and the keyboard
     * cannot drift apart — two code paths for "this is the thread now" is
     * how one of them stops writing the URL.
     *
     * HOLDING AN ARROW DOWN MUST NOT FETCH TEN THREADS. Walking is
     * debounced: the highlight moves on every key, the lane and the thread
     * are fetched once the walking stops. Pressing Enter says "this one",
     * so that one does not wait.
     */
    function choose(refId, row, { walking = false } = {}) {
      selected = refId;
      /*
       * AND THE LANE IS NOT RE-FETCHED TO MOVE A HIGHLIGHT.
       *
       * Opening a conversation used to redraw the whole list: a second
       * request for the lane, the list replaced by the word "Loading…"
       * for a fifth of a second, and the search box somebody had just
       * typed in losing its caret — all to move one blue background from
       * one row to another. Nothing on a row changes when its thread is
       * opened. The highlight moves here and the lane stays where it is.
       */
      if (row) markRow(row);
      push();
      clearTimeout(walkTimer);
      /* Holding an arrow down must not fetch ten threads. Clicking a row
       * or pressing Enter says "this one", so neither of those waits. */
      if (walking) walkTimer = setTimeout(() => void drawThread(refId), 200);
      else void drawThread(refId);
    }

    listHost.addEventListener('keydown', (event) => {
      const row = event.target.closest?.('li.thread');
      /* The tick, the star and the handshake are controls inside the row
       * and own their own keys: space ticks a box, it does not open a
       * conversation. Only the row itself answers here. */
      if (!row || event.target !== row) return;
      const rows = threadRows();
      const at = rows.indexOf(row);
      let to = null;
      if (event.key === 'ArrowDown') to = Math.min(at + 1, rows.length - 1);
      else if (event.key === 'ArrowUp') to = Math.max(at - 1, 0);
      else if (event.key === 'Home') to = 0;
      else if (event.key === 'End') to = rows.length - 1;
      else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (row.dataset.ref) choose(row.dataset.ref, row);
        return;
      } else return;

      event.preventDefault();
      const next = rows[to];
      if (!next || next === row) return;
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'nearest' });
      if (next.dataset.ref) choose(next.dataset.ref, next, { walking: true });
    });
    /*
     * REGISTERED BEFORE THE FIRST FETCH, NOT AFTER IT. Written below the
     * three awaits that draw the screen, this listener was attached a
     * fifth of a second after the rows were on it — and for that fifth of
     * a second the arrow keys did nothing, which is exactly long enough to
     * teach somebody they do not work.
     */

    await drawLanes();
    await drawList();
    await drawThread(selected);

    /* --- the lane strip --------------------------------------------------- */

    async function drawLanes() {
      const lanes = await data.inbox.lanes();
      mount(laneHost, el('div.lanetabs', lanes.map((lane) => {
        /* While a signal's threads are showing, the list is not a lane, so
         * no tab is current. Marking one would claim the rows below belong
         * to it, and they are picked by topic across every lane. */
        const here = !view.signal && lane.key === view.lane;
        /* WHAT THE LANE IS, said when asked. Each lane has a definition
         * — what lands in it and what does not — and it was in a `title`,
         * which on a tab somebody is about to click is the one place a
         * browser tooltip never gets the second of stillness it needs. */
        const tab = explain(el(`button.lanetab${here ? '.on' : ''}${lane.tone ? '.' + lane.tone : ''}`, {
          type: 'button',
          'aria-current': here ? 'true' : null,
        }, [
          el('span.lanetab-dot'),
          el('span.lanetab-name', lane.name),
          el('span.lanetab-n', count(lane.count)),
        ]), lane.line || null);
        tab.onclick = () => {
          view.lane = lane.key;
          view.signal = null;      /* choosing a lane is leaving the cohort */
          picked.clear();
          push();
          void drawLanes();
          void drawList();
        };
        return tab;
      })));
    }

    /* --- the list --------------------------------------------------------- */

    /*
     * ═══════════════════════════════════════════════════════════════════
     * A PAGE AT A TIME, THE SAME WAY THE ACTIVITY LOG DOES IT.
     *
     * This appended. "Show more of this lane" fetched the next page, pushed
     * it onto the rows already drawn and redrew only the `<ul>` — which left
     * the button itself untouched, holding no state of its own, after
     * `hasMore` had become false. A second click sent `cursor: null`, got
     * page one back, and pushed twenty rows that were already on the screen
     * onto the end of the list. Twenty duplicate conversations, each with its
     * own tick box, in the one list in this product where ticking rows hands
     * somebody else's work to a colleague.
     *
     * The count above it went stale on the first click too: "showing 20"
     * over twenty-six rows.
     *
     * Appending is also wrong for a list you select in. A tick on page one
     * that scrolls out of sight while you tick page two is a handover
     * somebody did not mean to make. Pages keep the selection and the
     * screenful in step.
     * ═══════════════════════════════════════════════════════════════════
     */
    async function drawList({ keepPage = false } = {}) {
      if (!keepPage) { paging.cursor = null; paging.back = []; }
      await loading(listHost, async () => {
        const [result, keys, partners] = await Promise.all([
          data.inbox.list({ ...view, cursor: paging.cursor }),
          data.starred.keys(),
          partnerTags(me),
        ]);
        return { ...result, starred: new Set(keys), partners };
      }, (result) => {
        starred = result.starred;
        tags = result.partners;
        /* WHAT WE HAVE, AND WHEN WE GOT IT, recorded where the rows are
         * built rather than where the request is sent: a fetch that failed
         * must not move the clock forward on a list that did not change. */
        fetchedAt = Date.now();
        printed = listPrint(result.items);
        arrived = null;
        const lane = LANE_COPY[view.lane] || LANE_COPY.all;
        const showing = result.items.length;

        const topic = result.signal;
        mount(listHost, card(null, null, [
          el('div.listhead', [
            topic
              ? el('div', [
                  el('h2', topic.label),
                  /*
                   * WHAT WE COUNTED AND WHAT WE HOLD, in one sentence,
                   * because they are different numbers and the big one is
                   * the one that cannot be checked. The signal counts every
                   * mention of the topic anywhere; the inbox holds the DM
                   * threads among them. Printing 140 over a list of two is
                   * how a screen loses an argument it was winning.
                   */
                  el('p.hint', `${count(topic.counted)} mentions this week. These are the conversations in the inbox.`),
                ])
              : el('div', [el('h2', lane.name), el('p.hint', lane.line)]),
            el('div.listhead-n', [
              el('strong', count(result.total)),
              /* THE LANE'S SIZE, AND NOTHING ABOUT THIS PAGE. What is on
               * screen is said underneath, in a sentence, because "282" and
               * "showing 20" side by side read as one number somebody got
               * wrong. */
              /* "282 in seven days" is the lane's real volume and the
               * right thing to head it with. Over a search it would be a
               * claim we did not make: we searched the sample this screen
               * holds, not the week. The noun says which. */
              el('span', topic || view.term
                ? (result.total === 1 ? 'conversation found' : 'conversations found')
                : 'in seven days'),
            ]),
          ]),

          /* HOW OLD THIS IS, AND WHAT HAS HAPPENED SINCE. Under the head
           * and above everything that can be pressed: it is a statement
           * about the whole list, and it must not sit below the rows it
           * describes where a reader would reach it last. */
          liveHost,

          /* The way out of a cohort, named. A filtered list with no visible
           * way back is how somebody concludes the inbox has emptied. */
          topic
            ? button('← Back to the whole inbox', () => {
                view.signal = null;
                selected = null;
                push();
                void drawLanes();
                void drawList();
              }, 'quiet')
            : null,

          /*
           * REACH AT STAKE, PER LANE. The same argument as the first screen,
           * made again where somebody is deciding what to do next.
           */
          result.reachAtStake > 0
            ? note('warn', `The people waiting in this lane reach ${compact(result.reachAtStake)} followers between them.`)
            : null,

          /*
           * WHERE A REPLY GETS TYPED. NOT AN ALARM, AND NOT TWO OF THEM.
           *
           * This was two stacked notices, the second of them red, counting
           * down Meta's 24-hour limit on OUR API call. Red is for something
           * going wrong in the customer's business; this is a routing fact
           * about our integration. Nobody is unreachable — the account can
           * open the Instagram app and answer at hour thirty. What actually
           * changes is that the reply leaves this system: no assignment, no
           * draft, and nobody's name against it afterwards.
           *
           * So: one line, the quietest tone on the card, stating where the
           * typing happens. The per-row chip already says which threads.
           * Louder than this and we are dressing our own plumbing as their
           * emergency, which is the fastest way to be disbelieved about the
           * things that really are urgent.
           */
          result.closing + result.closed > 0
            ? note('info', windowLine(result.closing, result.closed))
            : null,

          el('div.row.listcontrols', [
            findControl(), sortControl(), moodControl(), unansweredControl(), ownerControl(),
          ]),

          showing === 0
            ? el('p.empty', view.term
                ? `No conversation in this lane says “${view.term}”.`
                : 'Nothing here matches.')
            : el('ul.threadlist', {
              role: 'listbox',
              'aria-label': 'Conversations in this lane. Use the up and down arrows to read along it.',
            }, result.items.map(threadRow)),

          /* WHAT IS ON SCREEN, SAID IN WORDS. `matched` is what this lane
           * holds once the controls above have been applied; `sampled` is
           * what it holds before them. */
          showing > 0
            ? el('p.hint.listshowing', showingLine({
                shown: showing,
                start: result.pagination.start,
                matched: result.pagination.matched,
                total: result.sampled,
                unit: result.sampled === 1 ? 'conversation' : 'conversations',
                whole: 'in this lane',
              }))
            : null,

          canAssign && showing > 0 ? bulkBar() : null,

          pager(result.pagination, paging, () => { void drawList({ keepPage: true }); }),
        ].filter(Boolean)));

        /*
         * OPEN THE FIRST ONE. The lane is already sorted by what it costs to
         * miss, so the top row is the thread this screen exists to put in
         * front of somebody. Only when nothing is open — never stealing a
         * thread somebody is reading — and never written to the URL.
         */
        if (!selected && result.items.length) {
          selected = result.items[0].refId;
          /* Through `markRow`, not by adding a class: a row that is open
           * but not announced as selected, and holds no tab stop, is open
           * only to somebody looking at it. */
          const top = listHost.querySelector('li.thread');
          if (top) markRow(top);
          void drawThread(selected);
        }

        /*
         * EXACTLY ONE TAB STOP FOR THE WHOLE LIST.
         *
         * Twenty rows each carrying a tick, a star and a handshake is
         * eighty tab stops between the first conversation and the second —
         * which is not a way through a list, it is a reason to reach for
         * the mouse. Tab arrives at the open row; the arrows walk from
         * there.
         */
        const stop = listHost.querySelector('li.thread.on') || listHost.querySelector('li.thread');
        if (stop) stop.tabIndex = 0;

        /* The strip is an empty host until something fills it, and the card
         * it sits in was just rebuilt around it. */
        drawLive();
      });
    }

    /* Only the rows, so "show more" does not reset the controls or lose a
     * half-made selection. */
    /**
     * One thread.
     *
     * The row leads with WHO and HOW FAR THEY CARRY, then what the model made
     * of it in its own words. "Delivery and tracking · third time this year"
     * is read; "complaint" is counted.
     */
    function threadRow(c) {
      const customer = c.customer || {};
      const row = el(`li.thread${selected === c.refId ? '.on' : ''}`, {
        role: 'option',
        'aria-selected': selected === c.refId ? 'true' : 'false',
        tabindex: '-1',
        'data-ref': c.refId,
      }, [
        canAssign ? tick(c) : null,
        avatar(customer.handle, customer.displayName),
        el('div.thread-main', [
          el('div.thread-who', [
            el('strong', customer.handle || customer.displayName || 'Unnamed'),
            customer.isVerified ? badge('verified', 'info') : null,
            customer.standing === 'champion' ? badge('champion', 'good') : null,
            customer.standing === 'critic' ? badge('critic', 'warn') : null,
            customer.standing === 'hostile' ? badge('hostile', 'bad') : null,
          ].filter(Boolean)),
          el('p.thread-what', c.topic?.subject || c.subject || '—'),
          el('div.thread-meta', [
            c.reading?.mood
              ? el('span.moodchip', [
                  el(`span.meter-dot.${MOOD_TONE[c.reading.mood] || 'unknown'}`),
                  MOOD_LABEL[c.reading.mood] || c.reading.mood,
                ])
              : null,
            c.reading?.trajectory === 'escalating' ? badge('escalating', 'bad') : null,
            /* On the row rather than only in the thread, because the decision
             * it changes — open this one next — is made in the list. */
            windowChip(c.window),
            el('span.hint', conversationWord(c)),
            c.assignedTo
              ? el('span.hint', `→ ${c.assignedTo.name}`)
              : el('span.hint.unassigned', 'nobody'),
            /*
             * SOMETHING OF YOURS IS WAITING IN THIS ONE.
             *
             * The composer keeps an unsent reply now, which is only half a
             * feature while the only way to find one is to open nine
             * conversations and look. "Where was I" is a question about the
             * list, so the list answers it.
             */
            hasDraft(c.refId) ? el('span.hint.thread-draft', 'unsent reply') : null,
          ].filter(Boolean)),
          /*
           * THE WAIT, DRAWN UNDER THE ROW IT BELONGS TO.
           *
           * A queue is scanned, not read. Twenty rows of "38m" and "2h" and
           * "31h" each have to be decoded one at a time; twenty bars answer
           * "which of these is nearly gone" in one look. The words are still
           * on the right of the row — this is the second signal, never the
           * only one.
           */
          waitClock(c.waitingSince),
        ]),
        el('div.thread-right', [
          starButton(c.refId, { starred: starred.has(c.refId) }),
          partnerControl(c.refId, { tags, me }),
          el('span.thread-reach', compact(customer.followerCount)),
          el('span.hint', 'followers'),
          c.waitingSince ? el('span.thread-wait', waited(c.waitingSince)) : el('span.hint', time(c.lastMessageAt)),
        ]),
      ].filter(Boolean));

      row.onclick = (event) => {
        if (event.target.closest('input[type=checkbox]')) return;
        /* The star is inside a row whose whole surface opens the thread.
         * It stops its own event, and this is the belt to that braces. */
        if (event.target.closest('.star, .partner')) return;
        choose(c.refId, row);
      };
      return row;
    }

    /**
     * Nothing open.
     *
     * Not a shrug. It says what the pane is for and what the order means,
     * because somebody who has just filtered to an empty lane and somebody
     * who has simply not clicked yet are in different situations and the
     * same grey box answers neither.
     */
    function emptyPane() {
      return card(null, null, el('div.emptypane', [
        el('p.empty', { style: 'margin:0 0 6px' }, 'Pick a conversation to read it here.'),
        el('p.hint', { style: 'margin:0' },
          'They are ordered by what it costs to miss them \u2014 reach first, then how long '
          + 'somebody has been waiting. The one at the top is the one to read.'),
      ]));
    }

    function tick(c) {
      const box = el('input', {
        type: 'checkbox',
        checked: picked.has(c.refId),
        'aria-label': `Select ${c.customer?.handle || c.refId}`,
      });
      box.onchange = () => {
        if (box.checked) picked.add(c.refId); else picked.delete(c.refId);
        const bar = listHost.querySelector('.bulkbar');
        if (bar) mount(bar, bulkContents());
      };
      return box;
    }

    /**
     * BULK ASSIGN — the point of grouping is that you can act on the group.
     *
     * Sixty-one delivery complaints are one problem. Making somebody click
     * sixty-one times to hand that problem to one person charges them for our
     * categorisation instead of paying them with it.
     */
    function bulkBar() {
      const bar = el('div.bulkbar');
      mount(bar, bulkContents());
      return bar;
    }

    function bulkContents() {
      if (picked.size === 0) {
        return el('span.hint', 'Tick a few to hand them to somebody in one go.');
      }
      const who = select('who', [{ value: '', text: 'Hand them to…' }], '');
      void data.team.employees({}).then((people) => {
        for (const person of people.items.filter((p) => p.status === 'active')) {
          who.append(el('option', { value: person.refId, text: person.name }));
        }
      });

      return [
        el('strong', `${picked.size} selected`),
        /* In the abuse lane the useful verb is almost never "assign" — it is
         * "make this stop". Assigning stays available underneath. */
        moderationControls(),
        who,
        button('Assign', async () => {
          if (!who.value) {
            toast('Pick somebody first.', 'warn');
            return;
          }
          const refIds = [...picked];
          /* The same optional note as every other handover. Twelve threads
           * arriving in somebody's queue with no word about why is the case
           * it is most worth having. */
          const why = noteBox({ placeholder: 'Anything they should know before they pick these up?' });
          const ok = await confirmDialog({
            title: `Hand ${refIds.length} ${refIds.length === 1 ? 'conversation' : 'conversations'} over?`,
            body: ['They move into that person’s queue now. Nothing is sent to the customer.', why],
            confirmText: 'Assign them',
            cancelText: 'Not yet',
            tone: '',
          });
          if (!ok) return;
          try {
            const result = await data.inbox.assignMany(refIds, who.value, { note: why.value });
            toast(`${result.assigned} handed to ${result.to}.`);
            picked.clear();
            void drawList();
          } catch (error) {
            toast(error.message || 'That did not go through.', 'bad');
          }
        }),
        button('Clear', () => { picked.clear(); void drawList(); }, 'quiet'),
      ];
    }

    /**
   * One sentence for both window states, pluralised properly.
   *
   * "1 are past 24 hours" shipped, which is the kind of thing that makes a
   * careful reader doubt the numbers beside it.
   *
   * ────────────────────────────────────────────────────────────────────────
   * AND IT ENDED WITH A CONSOLATION ABOUT A DIFFERENT SCREEN.
   *
   * "A public comment can still be answered under the post either way."
   * Three things wrong with it, in one clause.
   *
   * It answers a question nobody asked. This lane is direct messages and
   * only direct messages; comments moved out to the post they sit under a
   * long time ago. A reader looking at a list of messages, being told what
   * happens to comments, has to stop and work out whether there are
   * comments in the list — which is the one thing this separation exists
   * to stop them having to wonder.
   *
   * It is consolation for a constraint. Somebody whose customer is about to
   * drop out of reach does not care that a different kind of interaction,
   * from a different person, on a different screen, is unaffected. "You
   * cannot do X, but Y still works" reads as an answer and is not one.
   *
   * And it puts a word back into the Inbox's vocabulary that was taken out
   * of it on purpose.
   *
   * What is left says the fact, the consequence, and the one thing anybody
   * can actually do about it. Nothing else belongs in a warning.
   *
   * \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
   * AND IT IS A GUIDE, NOT A REGULATION.
   *
   * "after that a reply HAS TO BE typed in the Instagram app rather than
   * here, so NOTHING IS RECORDED against a name" is written the way a notice
   * on a wall is written: passive, impersonal, announcing a law. It never
   * says WHOSE law, which is the part that matters \u2014 the 24 hours are
   * Instagram's, not ours, and a reader who cannot tell the difference will
   * blame the screen in front of them for it.
   *
   * So: name the clock's owner, say what you do about it, then say the one
   * consequence worth knowing. Situation, action, cost.
   *
   * It also fixes a sentence that did not parse. With nothing past the
   * window and three about to be, the old line read "3 pass it within the
   * hour \u2014 after that\u2026", where "it" referred to a clause that was never
   * printed, because the only mention of 24 hours was in the branch that had
   * not run.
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

  function sortControl() {
      const node = select('sort', SORTS, view.sort);
      node.onchange = () => { view.sort = node.value; push(); void drawList(); };
      return node;
    }

    function moodControl() {
      const node = select('mood', [
        { value: '', text: 'Any mood' },
        { value: 'unhappy', text: 'Unhappy' },
        { value: 'neutral', text: 'Neutral' },
        { value: 'happy', text: 'Happy' },
        { value: 'unclear', text: 'Could not tell' },
      ], view.mood || '');
      node.onchange = () => { view.mood = node.value || null; push(); void drawList(); };
      return node;
    }

    /**
     * SEARCH, AND WHY IT IS FIRST ON THE ROW.
     *
     * The three controls beside it narrow by category; this one narrows by
     * memory, and the order is how somebody actually arrives: they know
     * roughly what was said before they know which lane it landed in. It
     * reads the message bodies as well as our own summary of them — see
     * the data layer — because the half-sentence people remember is the
     * customer's, not ours.
     */
    function findControl() {
      return searchBox({
        value: view.term,
        placeholder: 'Search this lane…',
        label: 'Search conversations in this lane',
        onChange: (next) => { view.term = next; push(); void drawList(); },
        className: 'listfind',
      });
    }

    function unansweredControl() {
      const box = el('input', { type: 'checkbox', checked: view.unansweredOnly });
      box.onchange = () => { view.unansweredOnly = box.checked; push(); void drawList(); };
      return el('label', { style: 'display:flex;gap:6px;align-items:center;margin:0;white-space:nowrap' },
        [box, 'Waiting only']);
    }

    /* The view lives in the URL so it can be linked to from a brief line, and
     * so the back button means what somebody expects it to mean. */
    /**
     * Owned or not.
     *
     * A separate question from "answered or not", and the more useful one:
     * a thread somebody is working on is fine, a thread with nobody's name
     * against it is the one that falls through a team of six.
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

    /**
     * MODERATION, WHICH ONLY EXISTS ONCE YOU GIVE PEOPLE THE VERBS.
     *
     * Surfacing abuse and offering nothing to do about it is showing somebody
     * a fire and no extinguisher — and it is the part of this job that
     * actually damages people; the practitioner accounts of social work all
     * describe the same "daily barrage of vitriol" with no way to end it.
     *
     * Every verb here is one Meta's API really takes, so none of it is a
     * promise we cannot keep: hide and delete. Hiding is first and is the
     * quietest — the comment vanishes for everyone but its author, who is
     * never told, which is the one that de-escalates instead of feeding it.
     *
     * BLOCKING AND REPORTING ARE NOT HERE AND THE LINE SAYS SO. Meta gives no
     * API for either; they are things a person does in the Instagram app, and
     * when they do, we will not see it. Saying that costs one line and saves
     * somebody believing an account was dealt with when it was not.
     */
    function moderationControls() {
      if (view.lane !== 'abuse' || picked.size === 0) return null;
      const buttons = MODERATION.map((verb) =>
        button(verb.label, () => moderate(verb), verb.key === 'hide' ? '' : 'quiet'));
      return el('div', [
        el('div.row', { style: 'gap:8px;flex-wrap:wrap' }, buttons),
        el('p.hint', { style: 'margin:10px 0 0' },
          'Blocking and reporting have no API \u2014 they are done in the Instagram app, and we '
          + 'cannot see it when they are. Nothing here will claim an account was blocked.'),
      ]);
    }

    async function moderate(verb) {
      const refIds = [...picked];
      const ok = await confirmDialog({
        title: `${verb.label} ${refIds.length} ${refIds.length === 1 ? 'comment' : 'comments'}?`,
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
        toast(`${verb.label}: ${result.changed}.`);
        picked.clear();
        void drawList();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }

    function push() {
      const url = new URL(location.href);
      url.search = '';
      url.searchParams.set('lane', view.lane);
      url.searchParams.set('sort', view.sort);
      if (view.mood) url.searchParams.set('mood', view.mood);
      if (view.unansweredOnly) url.searchParams.set('unanswered', 'true');
      if (view.assigned) url.searchParams.set('assigned', view.assigned);
      if (view.signal) url.searchParams.set('signal', view.signal);
      if (view.term) url.searchParams.set('q', view.term);
      if (selected) url.searchParams.set('c', selected);
      history.replaceState(null, '', url);
    }

    /* --- the thread ------------------------------------------------------- */

    /**
     * The reading pane.
     *
     * IT USED TO BE BLANK UNTIL SOMEBODY CLICKED, which made the screen
     * people live in open as a narrow column of threads beside two thirds
     * of empty window. The grid was always two columns — see `.inboxgrid` —
     * so nothing was missing except something to put in the second one.
     *
     * Two fixes, and the second matters more. An empty state so the pane is
     * never a void; and the first thread opened automatically, because an
     * inbox whose whole argument is "ordered by what it costs to miss"
     * should show you the most expensive one without being asked. The
     * auto-selection deliberately does NOT touch the URL: a link somebody
     * shares must point at a thread they chose, not at whatever happened to
     * sort first when they opened it.
     */
    async function drawThread(refId) {
      if (!refId) { mount(threadHost, emptyPane()); return; }
      await loading(threadHost, async () => {
        const [thread, topics, goals] = await Promise.all([
          data.inbox.thread(refId), data.inbox.topics(refId), data.inbox.goals(refId),
        ]);
        return { thread, topics, goals };
      }, ({ thread, topics, goals }) => {
        const c = thread.conversation;
        const customer = c.customer || {};
        const flagged = customer.flagged;

        mount(threadHost, [
          /*
           * A CHAT SCREEN, because that is what a DM thread is.
           *
           * This was a card with a stacked list of grey boxes, each captioned
           * with the sender's name and a timestamp, both sides on the left.
           * Everything you need was on it and the one reading that should
           * come for free — who said which — had to be read off a label.
           * Every person who opens this has read thousands of chat threads;
           * the shape is already in their hands.
           *
           * THE HEADER IS THE PERSON, not the record. Handle, who they are,
           * and the handful of facts that change how you answer. Everything
           * about the THREAD rather than the person — what it raised, what it
           * was trying to do — stays below, out of the conversation.
           */
          el('div.chatpane', [
            /*
             * THE THREAD'S VERBS LIVE IN THE THREAD'S HEADER.
             *
             * They were under the composer, and that is the wrong place in
             * every product that has one. The composer is about the MESSAGE
             * you are writing; "Mark resolved" and "Hand to…" are about the
             * THREAD, and pressing either throws away what you have typed.
             * Sitting them in the send button's own reading order invites
             * exactly that — and on a long thread they were below the fold,
             * so the two acts a thread actually needs were reachable only by
             * scrolling to the bottom of somebody else's words.
             *
             * Top right, beside the state they change, is where every
             * messaging and support product puts them, and it is the one
             * strip of this pane that never moves.
             */
            el('div.chathead', [
              el('div.chathead-top', [
                avatar(customer.handle, customer.displayName),
                /*
                 * THE HANDLE IS A DOOR HERE TOO.
                 *
                 * It is one on every card, in every comment section and on
                 * every tagged tile — and was plain text on the one screen
                 * people spend the day in. "Who is this, and what have they
                 * said to us before" is the first question a message raises
                 * and the last one this header answered; it was reachable
                 * only from a link parked at the end of a row of badges,
                 * among facts rather than among ways out.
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
                  /*
                   * WHAT HAPPENED TO THIS THREAD, reachable from the thread.
                   *
                   * Every tag and comment in this product has carried a
                   * trail for a while; the object people spend all day in
                   * had none. The header showed a name and a status word,
                   * each the LAST value of a field, with nothing saying who
                   * set it, when, or what they said while doing it.
                   */
                  starButton(c.refId, { starred: starred.has(c.refId) }),
                  button('History', () => { void showThreadHistory(c.refId); }, 'quiet'),
                  resolveAction(c, { onChanged: refresh }),
                  handAction(c, { canAssign, onChanged: refresh }),
                  /*
                   * THE ONE VERB THIS SCREEN WAS MISSING.
                   *
                   * Mentions, story tags and comments have carried "Change
                   * what it was read as…" since the model started guessing.
                   * The inbox never had it — and the inbox is the screen the
                   * reading actually ROUTES, so a conversation the assistant
                   * put in Complaints stayed in Complaints, counted in
                   * Complaints, and no amount of work on it could say
                   * otherwise.
                   *
                   * In a menu rather than as a fifth worded button: it is
                   * used once in a while, where History, Resolve and Hand to
                   * are used all day, and a row where everything claims the
                   * same prominence is a row where nothing is findable.
                   */
                  readings
                    ? menuButton([menuAction('Change what it was read as\u2026', () => {
                        void correctReadingDialog(c, readings, () => refresh(c), {
                          save: (refId, change) => data.inbox.correctReading(refId, change),
                        });
                      })], { drop: 'down' })
                    : null,
                ].filter(Boolean)),
              ]),
              /*
               * The badges drop to their own line rather than competing with
               * the buttons for the right-hand end. They are what we KNOW;
               * the buttons are what you can DO, and the two reading jobs
               * were sharing one row.
               */
              el('div.chathead-badges', [
                badge(c.status),
                customer.followerCount ? badge(`${compact(customer.followerCount)} followers`, 'info') : null,
                customer.isVerified ? badge('verified', 'info') : null,
                customer.followsUs ? badge('follows us', 'info') : null,
                c.assignedTo ? badge(`assigned: ${c.assignedTo.name || 'someone'}`, 'info') : badge('unassigned', 'warn'),
                /* "Their history →" used to end this row. It went to the same
                   place the handle now goes, and a row that is otherwise all
                   facts is the wrong place to hide the only way out of it. */
              ].filter(Boolean)),
              /*
               * THE PIPELINE STATE, UNDER THE HEADER AND ABOVE THE WORDS.
               *
               * This is the screen people spend the day in and the one an
               * offer arrives on, so it is the surface where "is this
               * business, and what is it worth" has to be answerable
               * without opening anything.
               */
              /* `refresh` TAKES THE CONVERSATION. Passed bare it was called
                 with nothing, threw on `c.refId`, and the catch around the
                 write turned a save that had already succeeded into a red
                 toast carrying a raw TypeError. Bound here, where `c` is. */
              partnerBar(c.refId, { me, after: () => refresh(c) }),
            ]),

            /* Warnings sit ABOVE the conversation, never inside it. A note
             * rendered between two bubbles reads as something somebody said. */
            /*
             * NO POST-MENTION CHROME IN HERE. This block tested for
             * `mentionContext.post` and drew "Mentioned under someone's
             * post: …" above the bubbles. The inbox has not been able to
             * hold a post mention since comment threads and tags were taken
             * out of it — a tag in a post is readable under that post and
             * nowhere else — so the branch could not fire, and if it ever
             * had it would have put a public tag inside a private thread.
             */
            (flagged?.needsPerson || c.mentionContext?.note
              || (c.handover || []).some((h) => h.note))
              ? el('div.chatnotes', [
                  /*
                   * WHY THIS LANDED ON YOU. Written by whoever moved it, on
                   * the screen where work gets handed over, and read here —
                   * which is the only screen the person who inherited it will
                   * open. Moves with nothing said are left to the Activity
                   * log; a line reading "Sam moved this" teaches nobody
                   * anything and would push the real notes down the block.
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
             * OPENED AT THE NEWEST MESSAGE, like every messaging app.
             * A thread that opens at its oldest line makes the reader
             * scroll before they can see what they are answering.
             */
            /*
             * THE STORY IS IN THE THREAD, not in a banner above it. A story
             * tag's message carries no text — the story IS the message — so
             * the thread opened on an empty bubble with a timestamp under
             * it, which reads as a message that failed to load. The app
             * shows the story thumbnail in the DM; so does this.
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
           * ONLY WHEN THERE IS SOMETHING TO READ.
           *
           * This rendered five column headings over the words "Nothing
           * recorded for this thread", which is the same fault the Invoices
           * card had: an empty table reads as a finding rather than as an
           * absence. It also matters more here than it looks, because the
           * reading pane now opens a thread automatically — so a brand new
           * one-message thread made the first thing anybody saw an empty
           * grid labelled with what we failed to find.
           *
           * A thread with nothing read yet is ordinary, not an error, and
           * the honest rendering of ordinary is nothing at all.
           */
          topics.length
            ? card('What we read in this conversation', 'The subjects it raised, and where each one got to.',
                table(
                  [
                    { head: 'Subject', cell: (t) => t.subject },
                    { head: 'Category', cell: (t) => label(t.category) },
                    { head: 'State', cell: (t) => badge(t.status) },
                    { head: 'Outcome', cell: (t) => label(t.outcome) },
                    { head: 'Opened', cell: (t) => time(t.openedAt) },
                  ],
                  topics,
                ))
            : null,

          goals.length
            ? card('What it was trying to do', null,
                table(
                  [
                    { head: 'Goal', cell: (g) => g.label },
                    { head: 'State', cell: (g) => badge(g.status === 'satisfied' ? 'done' : 'pending') },
                    { head: 'Evidence', cell: (g) => g.evidence || '—' },
                  ],
                  goals,
                ))
            : null,
        ].filter(Boolean));
      });

      /*
       * THE COMPOSER, SHAPED LIKE ONE. A pill with the send button inside it,
       * growing with the text up to a point and then scrolling — the control
       * everybody already knows, rather than a textarea with a button under
       * it that looks like a form.
       *
       * ENTER SENDS, shift-Enter breaks the line. The other way round in a
       * chat window is a small daily tax paid by the person typing fastest.
       *
       * THE STATE ACTIONS ARE NOT HERE. Resolving a thread is not a sibling
       * of replying to one, and putting them in the send button's reading
       * order is how somebody loses a half-typed reply to a misplaced click.
       * They are in the pane's header, where the state they change is.
       */
      /**
       * Hand one thread to one person, from inside the thread.
       *
       * The people are fetched when the button is pressed rather than with
       * the thread: this is a rare act on a screen that redraws on every
       * click, and a list of colleagues nobody asked for is a request per
       * thread read.
       */
      /*
       * The three verbs moved to `shared/gallery.js` whole, because the
       * person page now needs every one of them. See the block at the foot
       * of that file for why the Inbox's old objection to a second composer
       * is the reason they are shared rather than copied.
       */
      function refresh(c) {
        void drawThread(c.refId);
        void drawList();
      }
    }
  });

/* Lane copy, so the list header says what the tab's tooltip did. */
const LANE_COPY = {
  needs_you: { name: 'Needs you', line: 'Nobody has replied to these yet, and somebody should.' },
  opportunities: { name: 'Opportunities', line: 'Collaborations, press and anything that reads like money.' },
  complaints: { name: 'Complaints', line: 'Something went wrong for them. Grouped so you fix it once.' },
  abuse: { name: 'Abuse', line: 'Kept apart on purpose. Nothing here shows up in any other lane.' },
  praise: { name: 'Praise', line: 'People saying good things, in their own words.' },
  all: { name: 'Everything', line: 'Everything except abuse, which stays behind its own door.' },
};

/** "31h waiting". Hours up to two days, then days — nobody counts past 48. */
/* `waited` moved to gallery.js — the conversation card on Starred prints
 * the same wait, and it has to round it the same way. */
