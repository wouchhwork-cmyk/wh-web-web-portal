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
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, loading, badge, time, stamp, note, table, count, button,
  input, select, confirmDialog,
} from '/shared/ui.js';

page(
  { portal: 'enterprise', title: 'Activity log', subtitle: 'Who did what, and which of it the outside world saw.' },
  async ({ host }) => {
    const view = { asBrandOnly: false, who: null, kind: null, term: null };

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
    const paging = { cursor: null, back: [] };
    const controls = el('div.logcontrols');
    const body = el('div');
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
      let timer = null;
      term.oninput = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          view.term = term.value.trim() || null;
          void draw({ keepFocus: true });
        }, 250);
      };

      const who = select('who', [
        { value: '', text: `Anyone (${result.total})` },
        ...result.people.map((p) => ({ value: p.name, text: `${p.name} (${p.count})` })),
      ], view.who || '');
      who.onchange = () => { view.who = who.value || null; void draw(); };

      const kind = select('kind', [
        { value: '', text: 'Any kind of activity' },
        ...result.kinds.map((k) => ({ value: k.key, text: `${k.label} (${k.count})` })),
      ], view.kind || '');
      kind.onchange = () => { view.kind = kind.value || null; void draw(); };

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
      all.onclick = () => { view.asBrandOnly = false; void draw(); };
      brand.onclick = () => { view.asBrandOnly = true; void draw(); };

      const narrowed = view.who || view.kind || view.term || view.asBrandOnly;
      mount(controls, [
        el('div.logfilters', [term, who, kind]),
        el('div.standings', [all, brand]),
        /* A way back to everything, only when there is something to come
         * back from. A permanent "Clear" teaches somebody that the screen is
         * filtered when it is not. */
        narrowed
          ? button('Clear all of that', () => {
              view.asBrandOnly = false; view.who = null; view.kind = null; view.term = null;
              void draw();
            }, 'quiet')
          : null,
      ].filter(Boolean));
      return term;
    }

    async function draw({ keepFocus = false, keepPage = false } = {}) {
      if (!keepPage) { paging.cursor = null; paging.back = []; }
      await loading(body, () => data.audit.list({ ...view, cursor: paging.cursor }), (result) => {
        const searchBox = drawControls(result);
        if (keepFocus) {
          searchBox.focus();
          searchBox.setSelectionRange(searchBox.value.length, searchBox.value.length);
        }

        if (!result.items.length) {
          mount(body, el('p.empty', result.total
            ? 'Nothing in the log matches all of that at once.'
            : 'Nothing recorded yet.'));
          return;
        }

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
         */
        const rows = table(
          [
            { head: 'When', cell: (row) => time(row.at) },
            {
              head: 'Who',
              cell: (row) => el('span', [
                el('strong', row.who),
                row.role ? el('span.hint', { style: 'display:block' }, row.role) : null,
              ].filter(Boolean)),
            },
            {
              head: 'What',
              cell: (row) => el('span', [
                row.what,
                row.detail ? el('span.hint', { style: 'display:block' }, row.detail) : null,
              ].filter(Boolean)),
            },
            { head: 'On', cell: (row) => row.target || '\u2014' },
            {
              head: 'Seen by the public',
              cell: (row) => (row.asBrand ? badge('as the brand', 'warn') : el('span.hint', 'internal')),
            },
          ],
          result.items,
          /* THE WHOLE ROW OPENS, not a link at the end of it. What somebody
           * wants after reading a row is the rest of that row, and making
           * them find a five-pixel target to ask for it is a toll. */
          { onRow: (row) => void openEntry(row.refId) },
        );

        /* The highlight, applied after the table is built rather than by
         * passing a row-class option through `table` for one caller. */
        for (const [i, tr] of [...rows.querySelectorAll('tbody tr')].entries()) {
          if (result.items[i].asBrand) tr.classList.add('asbrand');
        }

        mount(body, [
          el('p.hint', { style: 'margin:0 0 12px' }, [
            whatIsShowing(result),
            'The log is append-only: nothing here can be edited or deleted, by anybody, '
            + 'including us. Open any line for the whole of it.',
          ]),
          rows,
          pager(result),
        ].filter(Boolean));
      });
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
    function whatIsShowing({ items, pagination, total }) {
      const { start, matched } = pagination;
      const from = count(start + 1);
      const to = count(start + items.length);
      const span = items.length === 1 ? from : `${from}\u2013${to}`;
      if (matched === total) return `Showing ${span} of ${count(total)} entries, newest first. `;
      return `Showing ${span} of the ${count(matched)} that match. `
        + `${count(total - matched)} more in the log are hidden by the filters above. `;
    }

    /**
     * ──────────────────────────────────────────────────────────────────────
     * THE PAGER.
     *
     * PAGE AT A TIME, NOT AN APPENDING "SHOW MORE". This screen used to have
     * a Show-older button that pushed the next page onto the rows it had and
     * then called `draw()`, which re-fetched page one and threw the appended
     * rows away: a button that did nothing, on a list short enough that it
     * never appeared, so nothing ever caught it.
     *
     * And appending is the wrong shape for this list anyway. An audit log is
     * evidence: "the third page of what Jo did" is a thing somebody says out
     * loud, and an infinite scroll has no third page to point at. It is also
     * the one list in the product that is explicitly append-only and grows
     * forever, so a design whose memory use grows with how long you look at
     * it is a design that fails on exactly the accounts that need it.
     *
     * NOT RENDERED AT ALL ON A SINGLE PAGE. A pager under fifteen rows is
     * chrome that teaches somebody the list is longer than it is.
     * ──────────────────────────────────────────────────────────────────────
     */
    function pager(result) {
      const { start, matched, limit, hasMore, nextCursor } = result.pagination;
      if (!start && !hasMore) return null;

      const pageNow = paging.back.length + 1;
      const pages = Math.max(1, Math.ceil(matched / limit));

      const go = async (fn) => { fn(); await draw({ keepPage: true }); scrollToTop(); };

      const newer = button('\u2190 Newer', () => void go(() => {
        paging.cursor = paging.back.pop() ?? null;
      }), 'quiet');
      const older = button('Older \u2192', () => void go(() => {
        paging.back.push(paging.cursor);
        paging.cursor = nextCursor;
      }), 'quiet');
      /* A verb with nowhere to go is disabled rather than absent: the pair
       * keeps its shape, so the row does not move under the pointer between
       * page one and page two. */
      newer.disabled = paging.back.length === 0;
      older.disabled = !hasMore;

      return el('div.pager', [
        newer,
        /* The position in words, between the two verbs that change it. */
        el('span.pager-at', `Page ${count(pageNow)} of ${count(pages)}`),
        older,
      ]);
    }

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
        title: entry.what,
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
            el('span.hint', { style: 'display:block' }, time(entry.at)),
          ])),
          pair('Who', el('span', [
            el('strong', entry.who),
            /* WHAT THEY COULD DO AT THE TIME. Not what they can do now —
             * every "how did that happen" conversation is about somebody
             * whose access has since changed. */
            entry.role
              ? el('span.hint', { style: 'display:block' },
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
      const noun = shows.of === 'thread' ? 'thread' : shows.of;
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
