/**
 * Workload — what each colleague is carrying, and what came of it.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE SCREEN THIS DELIBERATELY IS NOT.
 *
 * Every other screen in this portal measures the outside world. This one
 * measures the people who will be in the room when it is opened, and a number
 * about a person becomes a target the moment their manager can see it. The
 * default shape for this — a leaderboard with a score — produces exactly one
 * behaviour: take the easy threads, close them fast, and never touch a
 * complaint. That is worse than having no screen.
 *
 * So three refusals, and they are the design:
 *
 *   NO SCORE. Nothing here blends volume and quality into one figure that
 *   ranks Sam above Jo. Load sits beside outcome and the reader does the
 *   joining, because the joining is a judgement and judgements about people
 *   belong to people.
 *
 *   NO ORDER THAT IMPLIES ONE. The table is sorted by what is OPEN — what
 *   still needs doing — not by what anybody got through. Sorting by resolved
 *   would make it a ranking whatever the header said.
 *
 *   LANES SHOWN ON EVERY ROW. Forty complaints and forty praise threads are
 *   not forty threads twice, and the person carrying the hard queue is the
 *   one a volume column makes look slow. The lane bar is not decoration; it
 *   is the context without which every other number on the row is unfair.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHAT IT IS FOR, WHICH IS NOT PERFORMANCE MANAGEMENT.
 *
 * The question this answers is "is the work in the right hands today" — who
 * is buried, what is going stale, and whose name is on threads they are never
 * going to get to. The strongest case is the last one, and it is the tile at
 * the top: work assigned to somebody who can no longer sign in. Nothing else
 * in the product would ever mention it. A thread assigned to a colleague who
 * left is invisible in every lane, because it does not look unowned — it has
 * a name on it, and the name is the problem.
 *
 * Hence the one verb on this screen: hand work to somebody else — the
 * particular threads that ought to move, or, when somebody has gone for
 * good, the whole of what they were carrying in one action.
 */
import { page } from '/shared/page.js';
import { liveSection } from '/shared/live.js';
import { data } from '/shared/data/index.js';
import { MOOD_TONE, priorityChip } from '/shared/gallery.js';
import {
  el, mount, card, panel, count, loading, badge, hours, pct, table, button,
  select, time, toast, confirmDialog, explain, blockWhen,
  fig, figures,
} from '/shared/ui.js';

/* Mirrors WORKLOAD_PERIODS in the fixtures. Named here too because the
 * control is drawn before the first response arrives — a period picker that
 * appears a beat after the page does is a picker people click through. */
const PERIODS = [
  { key: '7d', label: 'Last 7 days' },
  { key: '28d', label: 'Last 28 days' },
];

/*
 * The lane's own tone travels with the lane, in the data. This screen used
 * to keep a second copy of that map, and the copy had drifted: it drew
 * opportunities in the accent blue, which is the colour this product uses
 * for "you can press this" and for nothing else.
 */
const laneTone = (lane) => lane.tone || 'flat';

/*
 * ══════════════════════════════════════════════════════════════════════════
 *  THE THREE THRESHOLDS THIS SCREEN JUDGES PEOPLE'S QUEUES BY
 * ══════════════════════════════════════════════════════════════════════════
 *
 * They were three bare numbers inside three cells — 25, 20 and 48 — and
 * between them they decide what colour a person's row comes out. A judgement
 * a manager will act on should not be a literal halfway down a table
 * definition, and it certainly should not be three of them in three places.
 *
 * AND EACH ONE NOW HAS A WORD. Every one of these thresholds was drawn as a
 * colour and nothing else: a reader who cannot separate our amber from our
 * red — and on the shipped tokens that pair is ΔE 10.0 to a deuteranope —
 * had no way to tell a heavy queue from a stranded one, because the only
 * difference between those two rows was the hue of a 92×8px bar.
 */
/** What a full bar means. Above this the bar is simply full. */
const QUEUE_FULL = 25;
/** Past this many open chats a queue is worth a second look. */
const QUEUE_HEAVY = 20;
/** Past this many hours the oldest thread is the customer who has given up. */
const STALE_HOURS = 48;

/**
 * How a person's open queue reads: the tone of the bar, and the word for it.
 *
 * The quiet case gets NO word on purpose. A word here only ever means "this
 * one is not ordinary", so printing "fine" on the three rows that are fine
 * would be three more things to read down a ten-column table — and it would
 * make the exception harder to spot, not easier. Absence is unambiguous
 * because the word is the only thing that ever varies.
 */
function queueLoad(person) {
  if (person.status !== 'active' && person.open) return { tone: 'bad', word: 'stranded' };
  if (person.open > QUEUE_HEAVY) return { tone: 'warn', word: 'heavy' };
  return { tone: '', word: null };
}

page(
  { portal: 'enterprise', title: 'Workload', subtitle: 'What each person is carrying, and what came of it.' },
  async ({ host, me }) => {
    const canAssign = me.permissions.includes('conversations.assign');
    /* Not a power on this screen any more — only whether the pointer to the
     * screen that took it over is worth drawing for this reader. */
    const canSeeRoles = me.permissions.includes('roles.manage');
    /*
     * `?p=` OPENS ONE PERSON'S PANEL. The activity log records a handover
     * against the person who received it \u2014 "Handed threads to somebody \u00b7
     * Alex Mehta" \u2014 and the link out of it used to open the table of
     * everybody. The entry already named the person; the screen should not
     * make somebody find them again in it.
     */
    const view = {
      period: new URL(location.href).searchParams.get('period') || '7d',
      selected: new URL(location.href).searchParams.get('p') || null,
    };
    let brought = false;

    /* Build the buttons ONCE and mark the chosen one, rather than mounting a
     * fresh group on every press. A rebuild destroys the very button that was
     * pressed, so the keyboard lands on <body> and somebody tabbing through
     * the page loses their place mid-press. The click itself still fires —
     * which is why this went unseen — so only the keyboard breaks, silently.
     * Signals' range control had the same defect; this is the same cure. */
    const periodButtons = PERIODS.map(({ key, label: text }) => {
      const node = el('button', { type: 'button', text });
      node.onclick = () => {
        view.period = key;
        const next = new URL(location.href);
        next.searchParams.set('period', key);
        history.replaceState({}, '', next);
        drawControls();
        void draw();
      };
      return { key, node };
    });

    const controls = el('div.row.listcontrols');
    /* THE SAME RHYTHM AS THE PAGE ABOVE IT. Seven screens draw their
     * controls, then a container, then everything else into that
     * container — and the container was a bare div, so the gap the page
     * gives its own children stopped at its edge and the sections inside
     * stacked with nothing between them. Now that most of those sections
     * are panels with no border, nothing separated them at all. */
    const body = el('div.page-stack');
    mount(host, [controls, body]);
    drawControls();
    /*
     * "WHO HAS WHAT RIGHT NOW" IS THE ONE CLAIM ON THIS SCREEN, and it was
     * made once at load and then left standing. A manager looking at it
     * after lunch was reading who had what before lunch, with nothing to
     * say so. See `shared/live.js`: it says how old this is and offers the
     * new one rather than redrawing a screen somebody is reading down.
     */
    const live = liveSection({
      noun: 'workload',
      reload: () => { void draw(); },
      refetch: () => data.team.workload({ period: view.period }),
    });

    await draw();

    async function draw() {
      await loading(body, () => data.team.workload({ period: view.period }), (w) => {
        const t = w.totals;

        mount(body, [
          live.host,
          figures([
            /*
             * THE SAME UNIT AS THE COLUMN UNDER IT, said out loud. This read
             * "39 open right now \u2014 across everybody with a name on
             * something", and "something" is three different things on this
             * product. The number is direct chats and has always been direct
             * chats; the tags and stories are counted separately on every
             * row and deliberately never added in, which makes a tile that
             * does not say which it means a tile somebody quotes wrongly.
             */
            hero(count(t.open), 'direct chats open right now',
              'Tags and stories are counted separately, on each row \u2014 a chat and a tagged '
              + 'story are not the same unit and are never added together.'),
            /*
             * THE FINDING, AND THE REASON THE SCREEN EXISTS.
             *
             * A thread assigned to somebody who has left does not look
             * unowned anywhere else in the product — it has a name on it,
             * and the name is exactly what stops anybody picking it up.
             */
            hero(
              count(t.strandedOpen),
              t.strandedOpen === 1 ? 'of them on somebody who cannot sign in' : 'of them on people who cannot sign in',
              t.strandedOpen
                ? `${t.strandedPeople} ${t.strandedPeople === 1 ? 'person' : 'people'} with work still against their name. `
                  + 'It is not unowned, so nothing else here will ever mention it.'
                : 'Nobody has left work behind them.',
              t.strandedOpen ? 'warn' : null),
            hero(count(t.resolved), 'finished in this period', 'Direct chats somebody marked resolved.'),
          ]),

          card(
            'Everybody',
            'Ordered by what is still open, not by what anybody got through — this is a list of where '
            + 'the work is, not a ranking of the people doing it.',
            el('div.slatable', table(columns(w), [...w.people].sort((a, b) => b.open - a.open))),
          ),

          view.selected ? manage(w) : null,
        ].filter(Boolean));

        /* Named somebody who is not on this list \u2014 they have left, or the
         * link is old. Falling back to the whole table is right; silently
         * showing it as though nothing was asked for is not. */
        if (view.selected && !w.people.some((p) => p.employeeRefId === view.selected)) {
          view.selected = null;
        } else if (view.selected && !brought) {
          brought = true;
          setTimeout(() => {
            const cards = body.querySelectorAll('.card');
            cards[cards.length - 1]?.scrollIntoView({ block: 'center' });
          }, 0);
        }

        live.seen(w);
      });
    }

    /* The house period control — `.periods`, the same segmented group the
     * Dashboard uses. The first draft invented `.tabs`/`.tab`, which exist in
     * no stylesheet, so both buttons fell through to the default primary and
     * every period looked like the selected one. */
    function drawControls() {
      for (const { key, node } of periodButtons) {
        const on = view.period === key;
        node.classList.toggle('on', on);
        node.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      if (!controls.firstChild) {
        mount(controls, el('div.periods', periodButtons.map(({ node }) => node)));
      }
    }

    function columns(w) {
      return [
        {
          head: 'Who',
          cell: (p) => el('div', [
            el('strong', p.name),
            /* A badge is already a separate object on the line, so the
             * middot that used to sit in front of it bought nothing — and
             * in a narrow cell the badge wrapped and left the separator
             * hanging off the end of "no role ·". */
            el('div.hint', [
              (p.roles || []).length ? (p.roles).join(', ') : el('em', 'no role set'),
              p.status === 'active' ? null : ' ',
              p.status === 'active' ? null : badge(p.status, p.status === 'disabled' ? 'bad' : 'warn'),
            ].filter(Boolean)),
          ]),
        },
        {
          /*
           * THE COLUMN SAID "OPEN" AND COUNTED ONE KIND OF THING.
           *
           * Three kinds of work arrive on this product and the product has
           * three words for them: a direct message, a mention, a story
           * mention. This column has only ever counted the first — the
           * other two are deliberately kept out of it, for the reason set
           * out on the column beside it — and the header never said so. So
           * the biggest number on a row about a person was a bare count of
           * an unnamed unit, two columns away from a named count of a
           * different one, with nothing on the screen saying they were not
           * the same thing.
           *
           * Naming it costs a word and settles it. It also makes the pair
           * read as the pair they are: direct chats here, tags and stories
           * next door, never summed.
           */
          head: 'Direct chats',
          cell: (p) => {
            const load = queueLoad(p);
            return el('span', { style: 'display:flex;align-items:center;gap:8px' }, [
              el('span.bar', el('span', {
                style: `width:${Math.min(p.open / QUEUE_FULL, 1) * 100}%`,
                class: load.tone,
              })),
              el('span.tnum', { style: 'white-space:nowrap' },
                p.open ? `${p.open} open` : '—'),
              load.word ? el('span.hint', load.word) : null,
            ].filter(Boolean));
          },
        },
        {
          /*
           * WHAT IS ON FIRE, NOT HOW MUCH THERE IS.
           *
           * "Sam has 14 open" and "two of Sam's are P0" are different
           * questions and the second one is the one an owner opens this
           * screen to answer. The column to its left measures the pile; this
           * measures the part of it somebody decided cannot wait.
           *
           * BOTH LISTS, counted together, which is the only figure on this
           * screen that crosses them — see `bands` in the data layer for why
           * that is allowed here and nowhere else.
           *
           * AN EMPTY CELL IS AN ANSWER. A dash, not a zero: "nothing of
           * theirs is urgent" is good news and a column of noughts reads as
           * a column of failures.
           */
          head: 'Urgent',
          cell: (p) => {
            const lit = ['P0', 'P1'].filter((key) => (p.bands?.[key] ?? 0) > 0);
            if (!lit.length) return el('span.hint', '\u2014');
            return el('span.badge-wrap', lit.map((key) =>
              badge(`${key} \u00b7 ${count(p.bands[key])}`, key === 'P0' ? 'bad' : 'warn')));
          },
        },
        {
          head: 'Oldest',
          /*
           * The number that actually matters on this screen. A big pile
           * moving steadily is fine; one thread sitting for seventeen days
           * is the customer who has given up.
           *
           * AND IT WAS NEVER DRAWN. The cell asked for `class: 'bad'`, and
           * there is no bare `.bad` rule in any stylesheet in this product —
           * `.bad` only ever exists compounded onto something (`.note.bad`,
           * `.delta.bad`, `.chart-col.bad`). So the one signal on this
           * column rendered in the ordinary ink: "17 days" and "5h" came out
           * identical, and no checker caught it, because `.bad` is a string
           * that appears in the stylesheets dozens of times.
           *
           * `.expiry` is the product's own component for exactly this — "a
           * value in a table cell whose urgency is part of the value" — and
           * it brings tabular figures, the bad ink and a WEIGHT step, which
           * is a channel that survives greyscale and colour blindness both.
           *
           * NO EXTRA WORD HERE, AND THAT IS THE DIFFERENCE FROM THE COLUMN
           * BESIDE IT. "23 open" does not tell anybody the queue is heavy —
           * the threshold is the whole claim, so that cell says "heavy" out
           * loud. "17 days" under a header reading "Oldest" needs nothing
           * added: the value IS the word, which is exactly the case
           * `.expiry` was written for ("Lapsed", "Tomorrow"). Printing
           * "17 days waiting" was tried and measured: it is ~100px against
           * the column's natural ~55px, and the table paid for it by
           * wrapping "Sam Okafor" and "3 tags · 2 stories" two columns away.
           */
          cell: (p) => {
            if (!p.open) return el('span.hint', '—');
            return el(`span.expiry${p.oldestOpenHours > STALE_HOURS ? '.bad' : ''}`,
              hours(p.oldestOpenHours));
          },
        },
        {
          /*
           * TAGS AND STORIES, IN THEIR OWN COLUMN AND NEVER ADDED TO THE
           * DIRECT CHATS.
           *
           * They are work — somebody reads them, decides, answers or closes
           * them — and a person whose morning went on the mention grid looked
           * idle on this screen until they were counted. But a direct chat
           * and a tagged story are not the same unit: one is a conversation
           * that
           * can run for days, the other is usually a glance. Summing them
           * would produce a total that looks comparable between two people
           * doing completely different jobs, which is the exact failure this
           * screen is built to avoid.
           *
           * Reopened is called out because it is the one that means something
           * went wrong: closed, and back again.
           */
          head: 'Tags and stories',
          cell: (p) => {
            const i = p.interactions;
            if (!i || (!i.stories && !i.mentions)) return el('span.hint', '—');
            /* In the header's own order, and in the product's own words. The
             * cell read "2 stories · 4 mentions" under a header reading
             * "Tags and stories", so the two halves of one column disagreed
             * about which came first. */
            return el('span', { style: 'display:flex;flex-wrap:wrap;gap:8px' }, [
              el('span.tnum',
                `${i.mentions} tag${i.mentions === 1 ? '' : 's'} · `
                + `${i.stories} stor${i.stories === 1 ? 'y' : 'ies'}`),
              i.open ? badge(`${i.open} open`, i.open > 3 ? 'warn' : null) : null,
              i.reopened ? badge(`${i.reopened} reopened`, 'warn') : null,
            ].filter(Boolean));
          },
        },
        { head: 'Given', cell: (p) => count(p.assigned) },
        { head: 'Finished', cell: (p) => count(p.resolved) },
        {
          head: 'Median first reply',
          cell: (p) => (p.medianFirstReplyMinutes === null
            ? el('span.hint', 'nothing to measure')
            : hours(p.medianFirstReplyMinutes / 60)),
        },
        {
          head: 'In time',
          cell: (p) => (p.withinTarget === null ? el('span.hint', '—') : pct(p.withinTarget)),
        },
        {
          head: 'What kind',
          /* Context, not decoration: without it the person on the complaints
           * queue reads as the slow one. */
          cell: (p) => laneBar(p, w.lanes),
        },
        {
          head: '',
          /*
           * THE ONLY ACTION ON THE ROW STAYS ON THE SCREEN.
           *
           * Ten columns do not fit a card between the rail breakpoint and
           * about 1,340px, so this one sat outside the scroll port and read
           * "Mar" against the card's edge. The product already wrote down
           * what that costs — reachable is not the same as present, and
           * nobody scrolls a table sideways to find out there was a button
           * there. `.act` pins it to the right-hand edge of the scroller so
           * the columns slide under it instead.
           */
          class: 'tight act',
          cell: (p) => (canAssign
            ? button(view.selected === p.employeeRefId ? 'Close' : 'Manage', () => {
                view.selected = view.selected === p.employeeRefId ? null : p.employeeRefId;
                void draw();
              }, 'quiet')
            : null),
        },
      ];
    }

    /**
     * WHAT KIND OF WORK, NAMED — NOT FIVE COLOURS IN 120 PIXELS.
     *
     * This was a five-segment stacked bar with no key anywhere on the page:
     * needs-you amber, opportunities blue, complaints red, abuse red, praise
     * green. Two of the five shared a fill with another, so even a reader
     * who had somehow learnt the code could not tell abuse from complaints,
     * and at this width the smallest lane was a nine-pixel sliver.
     *
     * Five hues that stay apart under colour blindness do exist — they were
     * searched for, and the best semantic set lands at ΔE 8.8 — but only by
     * dragging complaints to brown and praise to olive. That is a code to
     * memorise, drawn in the wrong colours, to answer a question the column
     * never asked.
     *
     * The column asks one thing: is this person's queue harder than the
     * numbers to its left make it look? So the cell answers it. The biggest
     * lane is NAMED, its share is drawn against everything else, and the
     * full split stays in the hover. One fill and a grey remainder is a
     * comparison anyone can make at a glance and down a column, and the word
     * carries the identity — the colour is the third, redundant signal.
     */
    function laneBar(person, lanes) {
      const counts = lanes.map((lane) => ({ lane, n: person.byLane[lane.key] ?? 0 }));
      const total = counts.reduce((sum, c) => sum + c.n, 0);
      if (!total) return el('span.hint', 'nothing yet');

      const top = counts.reduce((a, b) => (b.n > a.n ? b : a));
      const share = top.n / total;
      /* THE REST OF THE BAR, said when asked. The cell names the biggest
       * lane and its share; the other four were drawn as a grey remainder
       * and listed in a `title`, so the only way to read a chart this
       * screen draws for every person was a tooltip nobody is shown. */
      return el('div.lanecell', [
        explain(el('span.lanebar', [
          el(`span.${laneTone(top.lane)}`, { style: `width:${share * 100}%` }),
          el('span.lanerest', { style: `width:${(1 - share) * 100}%` }),
        ]), counts.filter((c) => c.n).map((c) => `${c.lane.name} ${c.n}`).join(' · ')),
        el('div.lanecell-say', [el('strong', top.lane.name), ` ${top.n} of ${total}`]),
      ]);
    }

    /**
     * The move panel.
     *
     * ONE VERB NOW, AND IT IS THE ONE THIS SCREEN IS ABOUT. Changing what
     * somebody may do used to sit here beside moving their work, which hid
     * the business's permission model behind a button on a measurement
     * screen — reachable only by somebody who had already come to look at
     * how hard a colleague was working. It lives on Team, beside the roles
     * themselves, and the line at the foot of this panel says so.
     *
     * PICKED, OR ALL OF IT. The panel offered one button, "move everything",
     * because the case it was built for is somebody leaving. That case is
     * the rarer one. The ordinary one is a colleague buried under three
     * particular threads, and "move all 23" is not an answer to it — it
     * just moves the burial somewhere else. So the threads are listed and
     * ticked, and moving the lot stays as its own clearly counted action,
     * because the leaving case still has to be one press.
     */
    function manage(w) {
      const person = w.people.find((p) => p.employeeRefId === view.selected);
      if (!person) return null;
      const others = w.people.filter(
        (p) => p.employeeRefId !== person.employeeRefId && p.status === 'active');

      const tags = person.interactions?.items ?? [];

      return panel(`${person.name}’s open work`, null, el('div', [
        /*
         * BOTH KINDS, IN TWO LISTS.
         *
         * This panel is headed "open work" and listed direct chats alone, so
         * a person carrying four open tags had them counted in the row above
         * and missing from the list of what they are carrying — a count with
         * nothing behind it, which is the fault this product spends its time
         * avoiding everywhere else.
         *
         * Two lists rather than one, because the units are not comparable
         * and only one of them can be moved in bulk. Merging them would
         * invent a queue nobody works that way, and put a Move checkbox
         * against rows the verb does not reach.
         */
        person.open
          ? movePanel(person, others, w.lanes)
          : el('p.hint', { style: 'margin:0' }, 'No direct chat is open against their name.'),
        tags.length ? tagList(person, tags) : null,
        canSeeRoles
          ? el('p.hint', { style: 'margin:16px 0 0' }, [
              'Changing what they may do is on ',
              el('a', { href: '/app/team.html', text: 'the Team screen' }),
              ', beside the roles themselves.',
            ])
          : null,
      ].filter(Boolean)));
    }

    /**
     * THE TAGS AND STORIES AGAINST THEIR NAME, each one a way in.
     *
     * READ-ONLY, AND THAT IS NOT AN OVERSIGHT. A tag moves from the tag:
     * open it and hand it on, with the reading and the comment section in
     * front of you. A bulk mover here would be the one place in the product
     * where somebody reassigns a complaint without having read it.
     */
    function tagList(person, items) {
      const stories = items.filter((i) => i.story).length;
      const mentions = items.length - stories;
      return el('div', { style: 'margin-top:18px;padding-top:16px;border-top:1px solid var(--line)' }, [
        el('p.varbar-ask', { style: 'margin:0 0 4px' }, 'Tags and stories against their name'),
        el('p.hint', { style: 'margin:0 0 10px' },
          `${mentions} tag${mentions === 1 ? '' : 's'} and ${stories} `
          + `stor${stories === 1 ? 'y' : 'ies'} still open. These move one at a time, `
          + 'from the tag itself — the reading and the comments are the half of the '
          + 'decision that is not on this screen.'),
        el('ul.wltags', items.map((item) => el('li', [
          el('a', { href: item.link }, item.handle || 'Someone Instagram will not name'),
          el('span.badge-wrap', [
            badge(item.story ? 'story' : 'tag', null),
            priorityChip(item.priority),
            item.mood && MOOD_TONE[item.mood] ? badge(item.mood, MOOD_TONE[item.mood]) : null,
            item.reopened ? badge('reopened', 'warn') : null,
          ].filter(Boolean)),
          item.subject ? el('span.hint', `“${item.subject}”`) : null,
          el('span.hint', time(item.at)),
        ].filter(Boolean)))),
      ]);
    }

    /**
     * Pick threads, or take the lot.
     *
     * OLDEST FIRST, and that ordering is load-bearing twice over: the thread
     * that has waited longest is the one you most likely opened this panel
     * to hand on, and it is what makes "the oldest N" an honest heading when
     * the list is shorter than the count beside it. A queue long enough to
     * page is a queue you scroll — the list scrolls rather than growing the
     * panel past the table that sent you here.
     */
    function movePanel(person, others, lanes) {
      const threads = [...person.openThreads].sort(
        (a, b) => new Date(a.waitingSince) - new Date(b.waitingSince));
      const laneName = (key) => lanes.find((l) => l.key === key)?.name || key;
      const waited = (at) => hours((Date.now() - new Date(at).getTime()) / 3600000);
      const picked = new Set();

      const everything = el('input', { type: 'checkbox' });
      everything.setAttribute('aria-label', `Pick all ${threads.length}`);

      const rows = threads.map((thread) => {
        const box = el('input', { type: 'checkbox' });
        box.onchange = () => {
          if (box.checked) picked.add(thread.refId); else picked.delete(thread.refId);
          sync();
        };
        return { thread, box };
      });

      everything.onchange = () => {
        picked.clear();
        for (const { thread, box } of rows) {
          box.checked = everything.checked;
          if (everything.checked) picked.add(thread.refId);
        }
        sync();
      };

      /*
       * OPTIONAL, AND IT GOES ON EVERY THREAD THAT MOVES. Not a comment on
       * the person being relieved — a message to whoever opens the thread
       * next, who otherwise inherits work with no idea why it arrived. 280
       * characters, the same cap as every other note in the product.
       */
      const why = el('input', {
        type: 'text',
        maxlength: '280',
        placeholder: 'Why it is moving, or what the next person needs to know (optional)',
      });
      why.setAttribute('aria-label', 'Note to go with the move');

      const picker = select('to', [
        { value: '', text: 'Nobody — back into the open queue' },
        ...others.map((p) => ({ value: p.employeeRefId, text: `${p.name} (${p.open} open)` })),
      ], '');
      picker.setAttribute('aria-label', `Move ${person.name}’s work to`);

      /* RETURNED, NOT VOIDED. `run` confirms, reassigns and redraws, and
       * voiding it meant the button could be pressed again while the first
       * move was still out — two dialogs, two reassignments of the same
       * conversations. `button` disables itself for any handler that hands
       * it a promise, which is the whole of the fix. */
      const movePicked = button('Move the picked', () => run([...picked]));
      const moveAll = button(`Move everything open (${person.open})`, () => run(null), 'quiet');

      /* The primary button counts what is ticked, so the press and the thing
       * it does are described by the same number.
       *
       * BLOCKED BY A PRECONDITION, NOT DISABLED. Nothing is in flight here —
       * the button is waiting for the person to tick something, which is a
       * thing they can do. `disabled` took it out of the tab order and left
       * it unable to say why, so a keyboard operator tabbing through the
       * panel never met the button and was never told what it wanted.
       * `blockWhen` keeps it focusable, keeps it hoverable and answers on
       * the press. (A button disabled while its own request is out stays
       * `disabled`; that is a different state and it is handled by
       * `button()` itself.) */
      function sync() {
        const n = picked.size;
        movePicked.textContent = n ? `Move the ${n} picked` : 'Move the picked';
        blockWhen(movePicked, n === 0 ? 'Tick at least one conversation to move.' : null);
        everything.checked = n === rows.length && n > 0;
        everything.indeterminate = n > 0 && n < rows.length;
      }
      sync();

      async function run(refIds) {
        const to = others.find((p) => p.employeeRefId === picker.value);
        const n = refIds ? refIds.length : person.open;
        const many = Boolean(refIds) && n !== 1;
        const subject = refIds
          ? (n === 1 ? 'That conversation' : `Those ${n} conversations`)
          : `Everything open against ${person.name}`;
        const ok = await confirmDialog({
          title: `Move ${n} ${n === 1 ? 'conversation' : 'conversations'}?`,
          body: [
            to
              ? `${subject} ${many ? 'go' : 'goes'} to ${to.name}, who has ${to.open} already.`
              : `${subject} ${many ? 'go' : 'goes'} back to nobody, and ${many ? 'show' : 'shows'} `
                + 'up in the unowned count on Today.',
            why.value.trim()
              ? `Each one gets your note: “${why.value.trim()}”`
              : 'No note, so the conversation will record only that it moved.',
            'Nothing is sent and no customer is told anything by this.',
          ],
          confirmText: 'Move it',
          cancelText: 'Leave it',
        });
        if (!ok) return;
        try {
          const result = await data.team.reassign(
            person.employeeRefId, picker.value || null,
            { ...(refIds ? { refIds } : {}), note: why.value });
          /* The count, echoed back. A bulk action that says only "done" is
           * one people stop trusting the second time they use it. */
          toast(`Moved ${result.moved} to ${result.to ? result.to.name : 'nobody'}.`);
          void draw();
        } catch (error) {
          toast(error.message || 'That did not move.', 'bad');
        }
      }

      /* Work whose threads this screen cannot name one by one — the stranded
       * case, where somebody left months ago. There is nothing to tick, so
       * the list stays away rather than drawing an empty box above a button
       * that could never be pressed. Moving the lot still works, and it is
       * the only thing anybody wanted here anyway. */
      const pickable = rows.length > 0;

      return el('div', [
        el('p.hint', { style: 'margin:0 0 12px' },
          `${count(person.open)} open, the oldest waiting ${hours(person.oldestOpenHours)}. `
          + 'A conversation keeps its history wherever it goes, and the move is recorded.'),
        pickable
          ? el('div.picktop', [
              el('label.inline', [everything, el('span', 'Pick the ones to move')]),
              threads.length < person.open
                ? el('span.hint', `Showing the ${threads.length} oldest of ${person.open}`)
                : null,
            ].filter(Boolean))
          : null,
        pickable
          ? el('div.picklist', rows.map(({ thread, box }) => el('label', [
              box,
              el('span.pick-main', [
                /* The mood rides on the subject line rather than down in the
                 * grey meta, because "who is angry" is the question somebody
                 * handing work on is actually asking, and it should not be
                 * the smallest thing on the row. The word carries it; the
                 * colour is the second, redundant signal. */
                el('span.pick-line', [
                  el('strong', thread.subject),
                  /* BEFORE THE MOOD, and for the same reason the mood is up
                     here rather than in the grey meta: somebody picking
                     threads to move is choosing what to take off a person
                     first, and the band is the answer they were given by
                     hand. An angry P3 goes after a calm P0. */
                  priorityChip(thread.priority),
                  thread.mood ? badge(thread.mood, MOOD_TONE[thread.mood]) : null,
                ].filter(Boolean)),
                el('span.pick-meta', `${laneName(thread.lane)} · ${thread.handle} · waiting ${waited(thread.waitingSince)}`),
              ]),
            ])))
          : null,
        el('div.movenote', why),
        el('div.row.movebar', { style: 'gap:8px;flex-wrap:wrap' },
          [picker, pickable ? movePicked : null, moveAll].filter(Boolean)),
      ].filter(Boolean));
    }

    /**
     * One of the three figures at the top.
     *
     * THE GOLD RULE ACROSS THE TOP OF A FIGURE IS A REAL SYSTEM, NOT A
     * DECORATION, and this is the second screen that uses it (Today is the
     * other), so it is worth naming here rather than leaving somebody to
     * infer it from one tile. `tone` draws a 2px rule in the warning or
     * danger colour along the top of that figure's column and changes
     * nothing else — see `.fig.warn::before` in shared/css/editorial.css,
     * which carries the reasoning: a coloured RULE rather than a coloured
     * NUMBER, so the figure stays readable as a figure and the colour sits
     * on a mark beside it.
     *
     * It is the third signal and never the first. The word under the number
     * — "of them on people who cannot sign in" — is what settles it, and the
     * sentence under that says how many people and why nothing else in the
     * product will ever mention it. Pass a tone only where the FIGURE ITSELF
     * is the problem; a tile that is merely interesting does not get one,
     * which is why this row has exactly one.
     *
     * A DECLARATION, NOT A CONST — it is called above this line in the
     * same synchronous render, where a `const` arrow is a TDZ error.
     */
    function hero(value, unit, why, tone) { return fig({ n: value, k: unit, d: why, tone }); }
  },
);
