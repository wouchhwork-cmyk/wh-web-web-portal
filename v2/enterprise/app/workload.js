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
 * Hence the one verb on this screen: move it all to somebody else, in a
 * single action, because doing it a thread at a time means it gets half done.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, count, loading, badge, note, hours, pct, table, button,
  select, toast, confirmDialog,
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

page(
  { portal: 'enterprise', title: 'Workload', subtitle: 'What each person is carrying, and what came of it.' },
  async ({ host, me }) => {
    const canAssign = me.permissions.includes('conversations.assign');
    const canSetRoles = me.permissions.includes('roles.manage');
    const view = { period: new URL(location.href).searchParams.get('period') || '7d', selected: null };

    const controls = el('div.row.listcontrols');
    const body = el('div');
    mount(host, [controls, body]);
    drawControls();
    await draw();

    async function draw() {
      await loading(body, () => data.team.workload({ period: view.period }), (w) => {
        const t = w.totals;

        mount(body, [
          el('div.heroes', [
            hero(count(t.open), 'open right now', 'Across everybody with a name on something.'),
            /*
             * THE FINDING, AND THE REASON THE SCREEN EXISTS.
             *
             * A thread assigned to somebody who has left does not look
             * unowned anywhere else in the product — it has a name on it,
             * and the name is exactly what stops anybody picking it up.
             */
            hero(
              count(t.strandedOpen),
              t.strandedOpen === 1 ? 'on somebody who cannot sign in' : 'on people who cannot sign in',
              t.strandedOpen
                ? `${t.strandedPeople} ${t.strandedPeople === 1 ? 'person' : 'people'} with work still against their name. `
                  + 'It is not unowned, so nothing else here will ever mention it.'
                : 'Nobody has left work behind them.',
              t.strandedOpen ? 'warn' : null),
            hero(count(t.resolved), 'finished in this period', 'Threads somebody marked resolved.'),
          ]),

          card(
            'Everybody',
            'Ordered by what is still open, not by what anybody got through — this is a list of where '
            + 'the work is, not a ranking of the people doing it.',
            el('div.slatable', table(columns(w), [...w.people].sort((a, b) => b.open - a.open))),
          ),

          view.selected ? manage(w) : null,
        ].filter(Boolean));
      });
    }

    /* The house period control — `.periods`, the same segmented group the
     * Dashboard uses. The first draft invented `.tabs`/`.tab`, which exist in
     * no stylesheet, so both buttons fell through to the default primary and
     * every period looked like the selected one. */
    function drawControls() {
      mount(controls, el('div.periods', PERIODS.map(({ key, label: text }) => {
        const node = el(`button${view.period === key ? '.on' : ''}`, {
          type: 'button', text, 'aria-pressed': view.period === key ? 'true' : 'false',
        });
        node.onclick = () => {
          view.period = key;
          const next = new URL(location.href);
          next.searchParams.set('period', key);
          history.replaceState({}, '', next);
          drawControls();
          void draw();
        };
        return node;
      })));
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
          head: 'Open',
          cell: (p) => el('span', { style: 'display:flex;align-items:center;gap:8px' }, [
            el('span.bar', el('span', {
              style: `width:${Math.min(p.open / 25, 1) * 100}%`,
              class: p.status !== 'active' && p.open ? 'bad' : p.open > 20 ? 'warn' : '',
            })),
            el('span', { style: 'font-variant-numeric:tabular-nums' }, String(p.open)),
          ]),
        },
        {
          head: 'Oldest',
          /* The number that actually matters on this screen. A big pile
           * moving steadily is fine; one thread sitting for seventeen days
           * is the customer who has given up. */
          cell: (p) => (p.open
            ? el('span', { class: p.oldestOpenHours > 48 ? 'bad' : '' }, hours(p.oldestOpenHours))
            : el('span.hint', '—')),
        },
        {
          /*
           * STORIES AND MENTIONS, IN THEIR OWN COLUMN AND NEVER ADDED TO
           * "OPEN".
           *
           * They are work — somebody reads them, decides, answers or closes
           * them — and a person whose morning went on the mention grid looked
           * idle on this screen until they were counted. But a thread and a
           * tagged story are not the same unit: one is a conversation that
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
            return el('span', { style: 'display:flex;flex-wrap:wrap;gap:8px' }, [
              el('span', { style: 'font-variant-numeric:tabular-nums' },
                `${i.stories} stor${i.stories === 1 ? 'y' : 'ies'} · ${i.mentions} mention${i.mentions === 1 ? '' : 's'}`),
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
          cell: (p) => ((canAssign || canSetRoles)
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
      return el('div.lanecell', [
        el('span.lanebar', { title: counts.filter((c) => c.n).map((c) => `${c.lane.name} ${c.n}`).join(' · ') }, [
          el(`span.${laneTone(top.lane)}`, { style: `width:${share * 100}%` }),
          el('span.lanerest', { style: `width:${(1 - share) * 100}%` }),
        ]),
        el('div.lanecell-say', [el('strong', top.lane.name), ` ${top.n} of ${total}`]),
      ]);
    }

    /**
     * The edit panel.
     *
     * TWO VERBS, AND THEY ARE GATED SEPARATELY, because they are different
     * powers: moving work needs to be ordinary enough that a team lead does
     * it on a Tuesday, and changing what somebody may do should not be.
     */
    function manage(w) {
      const person = w.people.find((p) => p.employeeRefId === view.selected);
      if (!person) return null;
      const others = w.people.filter(
        (p) => p.employeeRefId !== person.employeeRefId && p.status === 'active');

      return card(`Managing ${person.name}`, null, el('div', [
        canAssign
          ? el('div', [
              el('h3', { style: 'font-size:14px;margin:0 0 4px' }, 'Move their open work'),
              el('p.hint', { style: 'margin:0 0 10px' }, person.open
                ? `${count(person.open)} open, the oldest waiting ${hours(person.oldestOpenHours)}. `
                  + 'Everything moves at once — the thread keeps its history and the move is recorded.'
                : 'Nothing open against their name.'),
              person.open ? moveRow(person, others) : null,
            ].filter(Boolean))
          : null,

        canSetRoles
          ? el('div', { style: 'margin-top:18px' }, [
              el('h3', { style: 'font-size:14px;margin:0 0 4px' }, 'What they may do'),
              el('p.hint', { style: 'margin:0 0 10px' },
                'A role is a set of permissions. Somebody has to keep the Owner role — the last one '
                + 'cannot give it up, because only we could put it back.'),
              rolesRow(person, w.roles),
            ])
          : null,

        !canAssign && !canSetRoles
          ? note('info', 'You can see this, but moving work needs the assign permission and changing '
              + 'roles needs the roles permission.')
          : null,
      ].filter(Boolean)));
    }

    function moveRow(person, others) {
      const picker = select('to', [
        { value: '', text: 'Nobody — back into the open queue' },
        ...others.map((p) => ({ value: p.employeeRefId, text: `${p.name} (${p.open} open)` })),
      ], '');
      picker.setAttribute('aria-label', `Move ${person.name}'s work to`);

      return el('div.row', { style: 'gap:8px;flex-wrap:wrap' }, [
        picker,
        button(`Move all ${person.open}`, async () => {
          const to = others.find((p) => p.employeeRefId === picker.value);
          const ok = await confirmDialog({
            title: `Move ${person.open} ${person.open === 1 ? 'thread' : 'threads'}?`,
            body: [
              to
                ? `Everything open against ${person.name} goes to ${to.name}, who has ${to.open} already.`
                : `Everything open against ${person.name} goes back to nobody, and shows up in the `
                  + 'unowned count on Today.',
              'Nothing is sent and no customer is told anything by this.',
            ],
            confirmText: 'Move it',
            cancelText: 'Leave it',
          });
          if (!ok) return;
          try {
            const result = await data.team.reassignAll(person.employeeRefId, picker.value || null);
            /* The count, echoed back. A bulk action that says only "done" is
             * one people stop trusting the second time they use it. */
            toast(`Moved ${result.moved} to ${result.to ? result.to.name : 'nobody'}.`);
            void draw();
          } catch (error) {
            toast(error.message || 'That did not move.', 'bad');
          }
        }),
      ]);
    }

    function rolesRow(person, roleNames) {
      const boxes = new Map();
      const list = el('div', { style: 'display:flex;gap:14px;flex-wrap:wrap;margin-bottom:10px' },
        roleNames.map((name) => {
          const box = el('input', { type: 'checkbox' });
          box.checked = (person.roles || []).includes(name);
          boxes.set(name, box);
          return el('label.inline', [box, el('span', name)]);
        }));

      return el('div', [
        list,
        button('Save roles', async () => {
          const wanted = [...boxes].filter(([, box]) => box.checked).map(([name]) => name);
          try {
            await data.team.setRoles(person.employeeRefId, wanted);
            toast(wanted.length ? `${person.name}: ${wanted.join(', ')}.` : `${person.name} now holds no role.`);
            void draw();
          } catch (error) {
            toast(error.message || 'That did not save.', 'bad');
          }
        }),
      ]);
    }

    function hero(value, unit, why, tone) {
      return el(`div.hero.flat${tone ? '.' + tone : ''}`, [
        el('span.hero-n', value),
        el('span.hero-k', unit),
        el('span.hero-why', why),
      ]);
    }
  },
);
