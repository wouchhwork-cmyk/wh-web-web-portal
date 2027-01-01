/**
 * The activity log — and this is the screen that actually sells the
 * permissions.
 *
 * The customer's instinct was right and slightly off target: they want to
 * give RBAC away free alongside the Eye. Good instinct, wrong artefact. A
 * permission matrix is not what makes a brand hand over its Instagram
 * account. What makes a brand hand over its account is being able to answer,
 * afterwards and to somebody unfriendly: WHO SAID THAT AS US?
 *
 * Three facts, in order of how much they are worth in a sales conversation:
 *
 *   1. Nobody on the team ever has the Instagram password, including us.
 *   2. Every public word has a person's name against it, permanently.
 *   3. Taking somebody's access away is one click and does not disturb
 *      anybody else's.
 *
 * `asBrand` is a filter and a highlight rather than just a column, because
 * the rows where somebody spoke to the outside world in the brand's voice are
 * a different class of event from somebody reading a page. Mixing them is how
 * you get a log that is technically complete and useless to the only people
 * who ever read one.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * TWO THINGS THIS SCREEN DID NOT DO, AND BOTH OF THEM MATTERED.
 *
 * IT COULD NOT BE SEARCHED. One facet — everything, or only what the public
 * saw — over a list that is append-only and grows forever. Every question
 * anybody actually brings here is narrow: what did Jo do on Tuesday, who
 * touched that account, who was let in last month. Nine rows let that pass
 * unnoticed; nine hundred will not. The filtering is done by the data layer
 * and not here, because a page can only filter what it was given, so a
 * search over a paged list silently means "search page one" — and somebody
 * concludes an event never happened when it was on page three.
 *
 * AND A ROW ANSWERED THE WRONG QUESTION. "Sam replied to @priyacooks" is
 * bookkeeping. The question anybody opens this screen with is always a
 * version of "what EXACTLY happened, and can I show it to somebody who will
 * not take my word for it" — which needs the words that went out, the reason
 * the person gave at the time, what they were allowed to do THEN, and a way
 * to go and look at the thing itself. None of that fits in a table row, and
 * all of it fits in the row you opened.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * AND THREE MEASURED FAULTS AFTER THAT, each written out where it was fixed.
 *
 * HALF THE PAGE WAS SIGN-INS. Ten of the first twenty rows said "Signed in"
 * and nothing else. Runs of them now fold into one line that says how many,
 * and unfold where they sit. Over `fold()`.
 *
 * ONE FACT WAS TOLD THREE TIMES. A row where somebody spoke as the brand was
 * tinted AND barred AND labelled, and the tint measured 1.08:1 light and
 * 1.04:1 dark — an absent signal that was dragging the one that worked below
 * the 3:1 WCAG asks of it. The tint is gone. In `paintList()`.
 *
 * `where` WAS COLLECTED AND NEVER SHOWN. The city and the browser have been
 * on every row since the log was written and appeared only once an entry was
 * opened, which is to say on the rows nobody opens. It is the second line
 * under the name now. In the `Who` column.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, loading, badge, time, stamp, note, table, count, button,
  input, select, confirmDialog, pageState, pager, showingLine, toast,
} from '/shared/ui.js';

page(
  { portal: 'enterprise', title: 'Activity log', subtitle: 'Who did what, and which of it the outside world saw.' },
  async ({ host }) => {
    const view = {
      asBrandOnly: false, who: null, kind: null, term: null,
      since: null, until: null,
    };

    /*
     * ──────────────────────────────────────────────────────────────────────
     * WHERE YOU ARE IN THE LOG, kept beside the filters rather than in them.
     *
     * The cursor is FORWARD-ONLY, because that is what a cursor is: the
     * server can say what comes after this row and cannot, in general, say
     * what came before it. So the way back is a stack of the cursors already
     * visited — page one is no cursor, and every "older" pushes the one it
     * came from. That works against a real cursor API and does not quietly
     * assume the cursor is an offset in disguise.
     *
     * KEPT OUT OF `view` ON PURPOSE. `view` is what the list is filtered by,
     * and `draw()` resets the paging unless a pager asked it not to. The
     * alternative — remembering to reset in each of six filter handlers — is
     * the bug where narrowing to three matches while on page five shows an
     * empty screen saying nothing matches. Safe by default; the one caller
     * that wants to keep its place says so.
     * ──────────────────────────────────────────────────────────────────────
     */
    const paging = pageState();

    /*
     * WHICH ROWS ARE INTERCHANGEABLE, AND WHICH RUNS ARE OPEN.
     *
     * Both live up here, above the first `await draw()`, and that placement
     * is the point rather than tidiness: a `const` or a `let` declared below
     * the call that reads it is in its temporal dead zone when the call
     * runs, which paints the whole screen red and points the error at a line
     * that looks fine. `fold` and the rest below are function declarations
     * and are hoisted; these two are not. See the same note in today.js.
     *
     * The rule they encode is written out over `fold()`.
     */
    const routine = (row) => row.kind === 'access' && row.what === 'Signed in' && !row.detail;
    /* The folded runs somebody has opened, keyed by the refId of the newest
     * row in the run. Cleared whenever a new list arrives. */
    let unfolded = new Set();

    const controls = el('div.logcontrols');
    /* THE SAME RHYTHM AS THE PAGE ABOVE IT. Seven screens draw their
     * controls, then a container, then everything else into that
     * container — and the container was a bare div, so the gap the page
     * gives its own children stopped at its edge and the sections inside
     * stacked with nothing between them. Now that most of those sections
     * are panels with no border, nothing separated them at all. */
    const body = el('div.page-stack');
    mount(host, [
      /*
       * SAID WITHOUT THE PLUMBING IN IT.
       *
       * This used to read "replies go out on the connection’s own token",
       * which is true, is the mechanism, and is nobody’s business but ours.
       * The customer standing on this page is asking one question — can
       * somebody on my team do something as us and have it come back to me —
       * and "token" is a word that makes them stop and work out whether they
       * have just been told yes or no.
       *
       * The promise is the same. Only the sentence changed.
       */
      note('info', 'Nobody on your team ever has your Instagram password \u2014 not even us. '
        + 'Every reply that goes out carries the name of the person who sent it, for good, '
        + 'whether or not they still work here.'),
      card(null, null, [controls, body]),
    ]);
    await draw();

    /* ──────────────────────────────────────────────────────────────────────
       THE CONTROLS.

       One row, in the order somebody narrows: the words they remember, then
       the person, then the kind of act, then the one split that is different
       in kind from the other three.

       SEARCH IS NOT SUBMITTED. A log search with a button beside it gets
       pressed once and then abandoned; the useful behaviour is the list
       narrowing as somebody types a surname they half remember.
       ────────────────────────────────────────────────────────────────────── */
    function drawControls(result) {
      const term = input('term', {
        type: 'search',
        placeholder: 'Search names, actions, and what was said\u2026',
        value: view.term || '',
        'aria-label': 'Search the activity log',
      });
      term.dataset.focus = 'term';
      let timer = null;
      term.oninput = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          view.term = term.value.trim() || null;
          void draw();
        }, 250);
      };

      const who = select('who', [
        { value: '', text: `Anyone (${result.total})` },
        ...result.people.map((p) => ({ value: p.name, text: `${p.name} (${p.count})` })),
      ], view.who || '');
      who.dataset.focus = 'who';
      who.onchange = () => { view.who = who.value || null; void draw(); };

      const kind = select('kind', [
        { value: '', text: 'Any kind of activity' },
        ...result.kinds.map((k) => ({ value: k.key, text: `${k.label} (${k.count})` })),
      ], view.kind || '');
      kind.dataset.focus = 'kind';
      kind.onchange = () => { view.kind = kind.value || null; void draw(); };

      /*
       * ─────────────────────────────────────────────────────────────────────
       * THE TWO DATES, WHICH THIS SCREEN HAS NEEDED SINCE IT WAS WRITTEN.
       *
       * “What did Jo do that Tuesday” was the example in the comment above
       * the data layer's own list method, and there was no way to ask it:
       * the only route to a day was the pager, a page at a time, down an
       * append-only list.
       *
       * NATIVE DATE INPUTS, not a picker of our own. They come with the
       * keyboard, the locale's own order of day and month, and the
       * platform's calendar, and every one of those is something a
       * hand-rolled one gets wrong for somebody.
       *
       * BOUNDED BY THE LOG ITSELF. `min` and `max` are the first and last
       * days anything was recorded, so the boxes refuse a month there was
       * never anything in rather than returning an empty list that reads
       * like a quiet month.
       *
       * EACH ONE BOUNDS THE OTHER as soon as it is set, so the pair cannot
       * be put the wrong way round on the screen. The layer refuses it too
       * — a URL is not a control — and the toast below catches that.
       * ─────────────────────────────────────────────────────────────────────
       */
      /*
       * THE CALENDAR DAY AS THIS BROWSER COUNTS IT, not as UTC does.
       *
       * `toISOString().slice(0, 10)` was the obvious one and was wrong in
       * the way that is hardest to see: the layer resolves a typed date
       * against the local calendar, so deriving the boxes' own bounds in
       * UTC made the floor and the filter disagree by up to a day. In
       * Sydney the log's first entry would have been outside the earliest
       * date the box allowed somebody to type.
       */
      const pad = (n) => String(n).padStart(2, '0');
      const day = (at) => {
        if (!at) return '';
        const d = new Date(at);
        if (Number.isNaN(+d)) return '';
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      };
      const first = day(result.range?.first);
      const last = day(result.range?.last);
      const dateBox = (name, value, label, { min, max }) => {
        const box = el('input.logdate', {
          type: 'date', name, value: value || '', 'aria-label': label,
        });
        box.dataset.focus = name;
        if (min) box.min = min;
        if (max) box.max = max;
        box.onchange = () => {
          view[name] = box.value || null;
          void draw();
        };
        return box;
      };
      const from = dateBox('since', view.since, 'Show activity from this day', {
        min: first, max: view.until || last,
      });
      const to = dateBox('until', view.until, 'Show activity up to this day', {
        min: view.since || first, max: last,
      });

      /*
       * THE PUBLIC SPLIT STAYS A PAIR OF CHIPS rather than becoming a third
       * dropdown. It is not one facet among several — it is the question
       * this screen exists to answer, and it earns the only control on the
       * row that shows both of its states at once.
       */
      const all = el(`button.chip${view.asBrandOnly ? '' : '.on'}`, {
        type: 'button', text: 'Everything', 'aria-pressed': view.asBrandOnly ? 'false' : 'true',
      });
      const brand = el(`button.chip${view.asBrandOnly ? '.on' : ''}`, {
        type: 'button', text: `Only what the public saw (${result.publicTotal})`,
        title: 'Replies, comments, hides and deletes \u2014 anything said or done in the brand\u2019s voice.',
        'aria-pressed': view.asBrandOnly ? 'true' : 'false',
      });
      all.dataset.focus = 'facet-all';
      brand.dataset.focus = 'facet-brand';
      all.onclick = () => { view.asBrandOnly = false; void draw(); };
      brand.onclick = () => { view.asBrandOnly = true; void draw(); };

      const narrowed = view.who || view.kind || view.term || view.asBrandOnly
        || view.since || view.until;
      mount(controls, [
        el('div.logfilters', [term, who, kind]),
        el('div.logrow', [
          el('div.logdates', [
            el('span.logdates-k', 'Between'),
            from,
            el('span.logdates-k', 'and'),
            to,
          ]),
          el('div.standings', [all, brand]),
          /* A way back to everything, only when there is something to come
           * back from. A permanent "Clear" teaches somebody that the screen is
           * filtered when it is not.
           *
           * It sits at the END OF THE FILTERS rather than under them. As its
           * own row in the grid it was stretched to the panel's full width —
           * a centred label in a 1094px box, directly above the results,
           * which is the shape and the position of a primary action. It is
           * the undo. */
          narrowed
            ? button('Clear all of that', () => {
                view.asBrandOnly = false; view.who = null; view.kind = null; view.term = null;
                view.since = null; view.until = null;
                void draw();
              }, 'quiet')
            : null,
        ].filter(Boolean)),
      ]);
      return term;
    }

    /* The input types that have a caret to put back. `setSelectionRange` on
     * a date input throws InvalidStateError, so this is checked rather than
     * the property felt for. */
    const CARETED = new Set(['search', 'text', 'email', 'tel', 'url', 'password']);

    async function draw({ keepPage = false } = {}) {
      if (!keepPage) { paging.cursor = null; paging.back = []; }
      /*
       * ────────────────────────────────────────────────────────────────
       * WHICH CONTROL HELD THE KEYBOARD, READ BEFORE ANYTHING IS REPLACED.
       *
       * Every filter here ends in a redraw that re-mounts the WHOLE control
       * row, so the chip that was pressed and the dropdown that was changed
       * are both new nodes by the time the rows arrive and focus has fallen
       * to <body>. Narrowing a log by three facets meant Tabbing in from the
       * top of the page twice.
       *
       * The search box already had a fix — a `keepFocus` flag that only it
       * could pass. It is gone: the box is simply one more named control,
       * and naming them all is what covers the other six.
       *
       * Read up front because `loading()` mounts a skeleton first, and by
       * then the honest answer is already <body> — the same reason
       * `keepingFocus` in the staff console reads it before its redraw.
       */
      const held = document.activeElement?.closest?.('[data-focus]') ?? null;
      const heldKey = held?.dataset.focus ?? null;
      /* Only a text-ish box HAS a caret; `setSelectionRange` on a date input
       * throws, so the type is checked rather than the property guessed at. */
      const caret = held && CARETED.has(held.type)
        ? [held.selectionStart, held.selectionEnd] : null;
      /* A new list, whether it is a new page or a new narrowing, arrives
       * folded. Carrying an expansion across a fetch would open a run of
       * rows somebody never asked about, somewhere else in the log. */
      unfolded = new Set();
      /*
       * A RANGE THE LAYER REFUSES RECOVERS RATHER THAN FAILING THE SCREEN.
       *
       * The controls cannot produce one — each box bounds the other — but a
       * URL or a stale state can, and painting “this screen did not finish
       * loading” over an audit log because two dates are the wrong way round
       * is the worse of the two failures. Said out loud: a narrowing
       * silently dropped is a log that looks wider than it is, which on
       * this screen in particular is the thing never to do.
       */
      const ask = async () => {
        try {
          return await data.audit.list({ ...view, cursor: paging.cursor });
        } catch (error) {
          if (error?.code !== 'VALIDATION_FAILED' || !(view.since || view.until)) throw error;
          view.since = null;
          view.until = null;
          toast('Those dates do not make a range — showing every day.', 'warn');
          return data.audit.list({ ...view, cursor: null });
        }
      };
      await loading(body, ask, (result) => {
        const searchBox = drawControls(result);
        if (heldKey) {
          /* The verb that was pressed, or — when it has taken itself away,
           * which "Clear all of that" does on purpose — the first control in
           * the row, so the keyboard is somewhere in the bar it was in. */
          const back = controls.querySelector(`[data-focus="${heldKey}"]`)
            ?? controls.querySelector('[data-focus]');
          if (back) {
            back.focus();
            if (CARETED.has(back.type)) {
              const end = back.value.length;
              const [at, to] = caret ?? [end, end];
              back.setSelectionRange(Math.min(at, end), Math.min(to, end));
            }
          }
        }

        if (!result.items.length) {
          mount(body, el('p.empty', result.total
            ? 'Nothing in the log matches all of that at once.'
            : 'Nothing recorded yet.'));
          return;
        }

        /* A page is drawn more than once without being fetched again — every
         * time somebody unfolds a run of sign-ins. The fetch stays in `draw`;
         * the drawing is here, over the result it already has. */
        paintList(result);
      });
    }

    /* ──────────────────────────────────────────────────────────────────────
       WHICH ROWS ARE INTERCHANGEABLE, AND WHAT TO DO ABOUT IT.

       Measured on the first page at 1440px: TEN of twenty rows said "Signed
       in" and nothing else. Half a page of an audit log spent on the one
       event that involves nobody but the person it names, in a table whose
       whole claim is that the rows which matter can be found.

       THE FILTERING CANNOT BE DONE HERE and must not be faked. `kind=access`
       is the nearest facet the layer offers and it also holds "Gave a
       permission" and "Took away access" — the two rows an owner opens this
       screen to find. A page-side filter would be worse still: it can only
       ever drop rows from the page it was handed, so a log that silently
       hid sign-ins would be hiding a different number of them on every page
       and claiming to have shown twenty.

       SO THEY ARE FOLDED, NOT FILTERED. A run of consecutive routine
       sign-ins becomes one row that states how many and over what span, and
       unfolds in place. Nothing leaves the page, the count in the line above
       the table is still the truth, and the chronological order — the one
       property an audit log may not trade — is untouched, because only
       ADJACENT rows are ever folded together.

       A SIGN-IN WITH A DETAIL IS NEVER ROUTINE. "Signed in · New device" is
       the one of these anybody reads, and it stays a row of its own.
       ────────────────────────────────────────────────────────────────────── */
    /*
     * `run` IS DECLARED ON EVERY ROW, NOT LEFT OFF THE ORDINARY ONES.
     *
     * Ten places downstream ask `row.run ? … : …` to tell a folded run from
     * a single entry. They were asking it of a mixed array — the wrappers
     * this function makes, and entries straight off `audit.list()` that
     * simply had no such property. A discriminator made of an ABSENCE reads
     * the same as a field that was renamed, dropped or never sent, so the
     * day the layer does any of those the table quietly draws every row as
     * the other kind and nothing says so.
     *
     * So each row says which it is. The copy is 20 shallow spreads a page.
     *
     * DECLARED, NOT ASSIGNED TO A `const`. This whole block is inside an
     * async setup, and `fold` is reached from a draw that can be scheduled
     * between two awaits above — which is before a `const` on this line has
     * left its temporal dead zone. It did: the table drew nothing at all
     * and the only symptom was "0 entries".
     */
    function single(entry) { return { ...entry, run: null }; }

    function fold(items) {
      const out = [];
      for (let i = 0; i < items.length;) {
        if (!routine(items[i])) { out.push(single(items[i])); i += 1; continue; }
        let j = i;
        while (j < items.length && routine(items[j])) j += 1;
        const run = items.slice(i, j);
        /* A run of one is already as short as it can be, and folding it
         * would cost a row and say nothing. */
        if (run.length < 2 || unfolded.has(run[0].refId)) out.push(...run.map(single));
        else out.push({ run, refId: run[0].refId });
        i = j;
      }
      return out;
    }

    function paintList(result) {
      const shown = fold(result.items);
      const folded = shown.filter((row) => row.run);
      const foldedRows = folded.reduce((n, row) => n + row.run.length, 0);

      /*
       * RELATIVE, LIKE EVERY OTHER TABLE IN THE PRODUCT.
       *
       * This column printed a full `stamp` — "21 Dec 2026, 08:30" — on
       * every row, so nine rows carried nine copies of "Dec", nine of
       * "2026" and three of "21", and the two digits that actually told
       * them apart arrived last, after twelve characters nobody was
       * reading. That is the fault this product's own permissions screen
       * describes: a value constant down a column stops being information
       * and becomes texture, and it costs the part of the cell that varies
       * as well as itself.
       *
       * The exact moment is not lost. It is on the element's title, and in
       * full in the entry you open.
       *
       * IT IS ALSO PRIMARY INK, DELIBERATELY. Secondary would be defensible
       * for a timestamp that is also written somewhere else; in a log it is
       * the only record of when a thing happened, so it is content and not
       * chrome. Measured on the rendered page: 15.1:1 light, 14.7:1 dark.
       */
      const rows = table(
        [
          {
            head: 'When',
            /* THE SPAN, ONLY WHERE THERE IS ONE TO SAY. A run of four
             * sign-ins inside the same day renders as "2d ago" at both
             * ends, and "2d ago / back to 2d ago" is a tautology printed
             * in the quietest ink on the screen — the exact shape of a
             * value that is constant down a column and stops being
             * information. The second line appears when the two ends read
             * differently and not otherwise. */
            cell: (row) => {
              if (!row.run) return time(row.at);
              const newest = time(row.run[0].at);
              const oldest = time(row.run[row.run.length - 1].at);
              if (oldest.textContent === newest.textContent) return newest;
              return el('span', [
                newest,
                el('span.hint.under', ['back to ', oldest]),
              ]);
            },
          },
          {
            head: 'Who',
            /*
             * WHO, AND FROM WHERE.
             *
             * `where` has been on every row since the log was written — a
             * city and a browser, never an address — and the table has
             * never shown it: it appeared only after you opened an entry,
             * which is to say on the rows nobody opens. Two hundred and
             * fifty rows carry it and all of them read "Signed in" and
             * stopped there.
             *
             * It goes under the name because that is the sentence it makes.
             * Activity Streams 2.0 calls it the activity's ORIGIN and the
             * question anybody brings to an access row is "who, and from
             * where" in that order.
             */
            cell: (row) => (row.run
              ? el('span', [
                  el('strong', whoOf(row.run)),
                  el('span.hint.under', rolesOf(row.run)),
                ])
              : el('span', [
                  el('strong', row.who),
                  under(row) ? el('span.hint.under', under(row)) : null,
                ].filter(Boolean))),
          },
          {
            head: 'What',
            /* NOT BOLD. The other rows in this column are set in plain
             * body text, and a folded run is the least consequential thing
             * on the page — setting it in `strong` made the only row
             * nobody needs the loudest one in the table. */
            cell: (row) => (row.run
              ? el('span', [
                  `${row.run.length} sign-ins`,
                  el('span.hint.under', 'Routine \u2014 open to see each one'),
                ])
              : el('span', [
                  row.what,
                  row.detail ? el('span.hint.under', row.detail) : null,
                ].filter(Boolean))),
          },
          { head: 'On', cell: (row) => (row.run ? '\u2014' : row.target || '\u2014') },
          {
            head: 'Seen by the public',
            cell: (row) => (!row.run && row.asBrand
              ? badge('as the brand', 'warn')
              : el('span.hint', 'internal')),
          },
        ],
        shown,
        /* THE WHOLE ROW OPENS, not a link at the end of it. What somebody
         * wants after reading a row is the rest of that row, and making
         * them find a five-pixel target to ask for it is a toll. */
        {
          onRow: (row) => {
            if (!row.run) { void openEntry(row.refId); return; }
            unfolded.add(row.refId);
            paintList(result);
          },
        },
      );

      /*
       * ──────────────────────────────────────────────────────────────────
       * ONE FACT, TWO SIGNALS — NOT THREE.
       *
       * A row where somebody spoke to the outside world in the brand's
       * voice used to be told three times: the whole row was tinted, a bar
       * was drawn down its leading edge, and the last cell printed the
       * words. The house rule is that the word settles it and the colour is
       * the third, redundant signal; three signals for one fact is one too
       * many, and the one that went is the one that was not doing the work.
       *
       * MEASURED, on the rendered page, before it went:
       *   the tint against the plain row      1.08:1 light   1.04:1 dark
       *   the leading bar against the tint    2.84:1 light
       *   the leading bar against the surface 3.07:1 light   9.46:1 dark
       * A 1.04:1 fill is not a quiet signal, it is an absent one — in dark
       * mode the tint was doing nothing at all. Worse, while it was there
       * the bar was drawn ON it, which put the one signal that WAS working
       * below the 3:1 that WCAG 1.4.11 asks of a non-text mark. Removing
       * the tint is what takes the bar back over the line.
       *
       * THE BAR IS SET HERE RATHER THAN BY A CLASS because the class's rule
       * in the shared sheet still paints the tint, and this screen is not
       * the owner of that file. Three pixels, not two, to match the only
       * other leading-edge rule in the product — the notice bar.
       * ──────────────────────────────────────────────────────────────────
       */
      const trs = [...rows.querySelectorAll('tbody tr')];
      for (const [i, tr] of trs.entries()) {
        if (shown[i].run || !shown[i].asBrand) continue;
        tr.firstElementChild.style.boxShadow = 'inset 3px 0 0 var(--warn)';
      }

      /*
       * A ROW THE POINTER CAN OPEN AND THE KEYBOARD CANNOT IS HALF A ROW,
       * and this screen is where that was found: every row here is a door
       * and there is no other way through it, so somebody driving the log
       * from the keyboard could read all twenty and open none.
       *
       * The fix moved to `table()` in shared/ui.js, because it was never
       * this screen's bug — fifteen tables in the product open something on
       * click and not one of them opened on Enter. The copy that used to
       * sit here called `tr.click()`, which the shared handler then turned
       * into a second `onRow`, so for one commit Enter opened the entry
       * twice.
       */

      mount(body, [
        /*
         * NO INLINE MARGIN. This caption introduces the table under it, and
         * an inline style beats every stylesheet rule there is — so while
         * `margin:0 0 12px` sat here, the 12px ADDED itself to the page
         * stack's 64px gap and the caption floated 76px above the table it
         * is captioning. `.page-stack > .hint:has(+ .table-wrap)` now pulls
         * it down to `--gap` with every other piece of attached furniture.
         */
        el('p.hint', [
          showingLine({
            shown: result.items.length,
            start: result.pagination.start,
            matched: result.pagination.matched,
            total: result.total,
            unit: 'entries',
            order: 'newest first',
            whole: 'in the log',
          }) + ' ',
          'The log is append-only: nothing here can be edited or deleted, by anybody, '
          + 'including us. Open any line for the whole of it.',
          /* Said out loud, every time, because a reader who counts the rows
           * and gets fewer than the sentence above promises has to be told
           * why by the screen and not by somebody in a meeting. */
          folded.length
            ? ` ${foldedRows} routine sign-ins on this page are folded into `
              + `${folded.length} ${folded.length === 1 ? 'line' : 'lines'}; open one to see each of them.`
            : null,
        ].filter(Boolean)),
        rows,
        pager(result.pagination, paging,
          () => draw({ keepPage: true }).then(scrollToTop)),
      ].filter(Boolean));
    }

    /* The name on a folded run, or how many names are in it. */
    function whoOf(run) {
      const names = [...new Set(run.map((row) => row.who))];
      return names.length === 1 ? names[0] : `${names.length} people`;
    }

    /* What they were allowed to do at the time — the same fact the single
     * rows carry, deduplicated across the run. "Owner and Agent", not a list
     * of four identical words. */
    function rolesOf(run) {
      const roles = [...new Set(run.map((row) => row.role).filter(Boolean))];
      if (!roles.length) return 'Routine access';
      if (roles.length === 1) return roles[0];
      return `${roles.slice(0, -1).join(', ')} and ${roles[roles.length - 1]}`;
    }

    /* The second line under a name: what they were allowed to do, and where
     * they were when they did it. Either, both, or neither. */
    function under(row) {
      return [row.role, row.where].filter(Boolean).join(' \u00b7 ') || null;
    }

    /*
     * ONE ROW, SAID AS A SENTENCE.
     *
     * Every `what` the layer writes is already a past-tense verb phrase —
     * "Changed a saved reply", "Hid a comment" — so a name in front of it
     * and the object behind it make the sentence somebody would say out
     * loud. The lower-casing is the whole trick and it is safe for every
     * phrase the layer writes but one: moderation records `${verb.label}
     * applied`, which yields "Hide applied" and reads no better here than
     * it does in the table. That is a wording fault in the record and is
     * named in the report rather than patched over on this screen.
     */
    function said(entry) {
      const what = String(entry.what || '').trim();
      const act = what ? what.charAt(0).toLowerCase() + what.slice(1) : 'did something';
      const line = `${entry.who} ${act}`;
      return entry.target ? `${line} \u2014 ${entry.target}` : line;
    }

    /**
     * HOW MUCH IS SHOWN, HOW MUCH MATCHED, AND HOW MUCH IS HIDDEN.
     *
     * Three different numbers that a short list lets you conflate. This line
     * used to read "12 of 143 entries", where 12 was the length of the PAGE
     * — so the moment the log grew past one page it reported the page size
     * as the number of matches, and somebody quoting it in a meeting would
     * have been quoting a page length as a finding.
     */
    /* The sentence and the pager are `ui.js`'s now, used here and on the
     * Inbox, which had the same list and none of the fix. What stays here is
     * what is particular to a log: the unit is an entry, the order is newest
     * first, and the hidden ones are still IN the log \u2014 an audit log never
     * loses a row, it only stops showing you one. */

    /* Back to the top of the list, because a new page under a scroll
     * position from the last one starts somebody in the middle of it. */
    function scrollToTop() {
      body.scrollIntoView({ block: 'start', behavior: 'auto' });
    }

    /* ──────────────────────────────────────────────────────────────────────
       ONE ENTRY, IN FULL.

       Read-only and it looks it: one button, and it says Close. Nothing on
       this screen can be changed by anybody, which is the claim the screen
       is making, and a dialog with a Save in it would quietly contradict it.
       ────────────────────────────────────────────────────────────────────── */
    async function openEntry(refId) {
      let entry;
      try {
        entry = await data.audit.entry(refId);
      } catch {
        return;
      }
      await confirmDialog({
        /*
         * THE ACTOR AND WHAT THEY DID, NOT THE EVENT.
         *
         * This said "Changed a saved reply" — a column heading with a
         * capital letter on it, read by somebody who has just clicked a row
         * precisely because they want to know WHOSE act it was. The table
         * can put the name in a column of its own; a title cannot, so it
         * carries it. "Alex Mehta changed a saved reply — Delivery is
         * running late" is one sentence, and it is the sentence anybody
         * repeats when they quote this screen at somebody else.
         *
         * WHAT IS STILL MISSING IS THE OTHER HALF, and it is missing in the
         * record rather than here: the log holds what a thing became and
         * never what it was before, so this can say the saved reply was
         * changed and not that two working days used to be five. Activity
         * Streams 2.0 has a name for the half we are not keeping — `origin`
         * — and it is a data-layer change, not a screen one.
         */
        title: said(entry),
        body: [el('div.logentry', [
          /*
           * THE PUBLIC/INTERNAL ANSWER FIRST, because it is the question.
           * Everything under it is detail about an act whose consequence has
           * already been stated.
           */
          entry.asBrand
            ? note('warn', 'This went out under the business\u2019s name. Anybody could see it.')
            : note('info', 'Internal. Nobody outside the business saw this.'),

          pair('When', el('span', [
            stamp(entry.at),
            el('span.hint.under', time(entry.at)),
          ])),
          pair('Who', el('span', [
            el('strong', entry.who),
            /* WHAT THEY COULD DO AT THE TIME. Not what they can do now —
             * every "how did that happen" conversation is about somebody
             * whose access has since changed. */
            entry.role
              ? el('span.hint.under',
                  `${entry.role} \u2014 what they were allowed to do at the time`)
              : null,
          ].filter(Boolean))),
          entry.kindLabel ? pair('Kind', el('span', entry.kindLabel)) : null,
          entry.target ? pair('On', el('strong', entry.target)) : null,
          entry.detail ? pair('Detail', el('span', entry.detail)) : null,
          entry.where ? pair('Where from', el('span', entry.where)) : null,

          /*
           * THE WORDS THAT WENT OUT, where words went out. This is the only
           * part of an entry anybody ever reads aloud.
           */
          entry.body
            ? el('div.logsaid', [
                el('span.logsaid-ask', 'What was sent'),
                el('p', entry.body),
              ])
            : null,
          /* And why, in the person's own words. Never published — it is the
           * half that makes a decision defensible three months later. */
          entry.note
            ? el('div.logwhy', [
                el('span.trail-only', 'Internal'),
                el('p', entry.note),
              ])
            : null,

          /*
           * WHICH ONES.
           *
           * "Handed threads to somebody \u00b7 3 threads" is a count, and the
           * only question anybody asks on reading it is which three \u2014 that
           * IS the handover. A count is the half of it nobody can check,
           * and it was the half this entry kept.
           *
           * Every line is a door, for the same reason the entry itself now
           * has one: a record you cannot get from is a claim.
           */
          entry.shows?.rows?.length ? movedList(entry.shows) : null,

          /* A log entry you cannot get from is a claim rather than a record.
           * Only where there is somewhere left to go. */
          entry.link
            ? el('a.btn-link', { href: entry.link }, 'Go and look at it \u2192')
            : el('p.hint', { style: 'margin:10px 0 0' },
                'There is nothing left to open for this one.'),
        ].filter(Boolean))],
        confirmText: 'Close',
        cancelText: '',
        tone: '',
      });
    }

    function pair(key, value) {
      return el('div.logpair', [el('span.logpair-k', key), value]);
    }

    /**
     * THE THINGS THE ACT MOVED, each one a way in.
     *
     * Resolved by the data layer against the live rows, never copied into
     * the entry when it was written: a handle the customer has since changed
     * would otherwise go on being asserted here for ever, by a record that
     * says of itself that it cannot be edited.
     *
     * A row that no longer exists is still listed and says so. Dropping it
     * would turn a handover of three into a handover of two, which is a
     * quiet edit to an append-only log.
     */
    function movedList(shows) {
      const noun = shows.of;
      const n = shows.rows.length;
      return el('div.logmoved', [
        el('span.logsaid-ask', `Which ${n === 1 ? noun : `${n} ${noun}s`}`),
        el('ul', shows.rows.map((row) => el('li', [
          row.link
            ? el('a', { href: row.link }, row.text)
            : el('span', row.text),
          row.hint ? el('span.hint', row.hint) : null,
        ].filter(Boolean)))),
      ]);
    }
  },
);
