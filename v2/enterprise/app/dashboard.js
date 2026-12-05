/**
 * Dashboard — the Monday page.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THIS IS NOT TODAY, AND THE DIFFERENCE IS THE READER.
 *
 *   TODAY      the person who runs the account, six times a day.
 *              "What needs me now." Every row is a door. Worthless tomorrow.
 *   DASHBOARD  the person who pays for the account, on a Monday.
 *              "Are we getting better, and can I show somebody?"
 *              Nothing on it needs doing today. It compares periods.
 *
 * Two screens because they are two jobs. The failure mode of this whole
 * category is one screen doing both: weekly trends sat next to an urgent
 * queue, so the trends are too slow to act on and the queue is too urgent to
 * measure, and after a month nobody opens either.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE FIRST CHART IS DELIBERATELY UNCOMFORTABLE.
 *
 * Received against answered, same axis, starting at zero. The gap between
 * those two lines is this product's entire reason to exist, and a dashboard
 * that hides it is flattering its customer instead of helping them. The
 * industry answers about 7% of what arrives; printing our own figure beside
 * that benchmark is the difference between a number and a judgement.
 *
 * And the honest framing of the saving is COVERAGE, not deflection. Nothing
 * here replies to anybody. The claim is narrower and, for this customer,
 * bigger: three thousand things arrived, every one was read and sorted, and
 * a person had to open under three hundred.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, count, compact, delta, loading, badge, note, table,
  money, pct, hours, lineChart, stacked, label,
} from '/shared/ui.js';

const MOODS = [
  { key: 'happy', label: 'Happy', tone: 'good' },
  { key: 'neutral', label: 'Neutral', tone: 'flat' },
  { key: 'unhappy', label: 'Unhappy', tone: 'bad' },
  { key: 'unclear', label: 'Could not tell', tone: 'unknown' },
];

const VERDICT = {
  worked: { label: 'It worked', tone: 'good' },
  moving: { label: 'Moving', tone: 'accent' },
  did_not: { label: 'It did not work', tone: 'bad' },
  unclear: { label: 'Could not tell', tone: null },
  untouched: { label: 'Nothing done yet', tone: 'warn' },
};

page(
  { portal: 'enterprise', title: 'Dashboard', subtitle: 'How the account is doing, and whether that is better than last time.' },
  async ({ host }) => {
    /* The period lives in the URL so a link to this page is a link to the
     * period somebody was looking at — which is the whole point of a screen
     * whose job is being shown to other people. */
    const url = new URL(location.href);
    const view = { period: url.searchParams.get('period') || '7d' };

    const controls = el('div.row.listcontrols');
    const body = el('div');
    mount(host, [controls, body]);
    drawControls();
    await draw();

    function drawControls() {
      mount(controls, el('div.periods', ['7d', '28d', '90d'].map((key) => {
        const label7 = { '7d': 'Last 7 days', '28d': 'Last 28 days', '90d': 'Last 90 days' }[key];
        const node = el(`button${view.period === key ? '.on' : ''}`, {
          type: 'button', text: label7, 'aria-pressed': view.period === key ? 'true' : 'false',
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

    async function draw() {
      await loading(body, () => data.brief.dashboard({ period: view.period }), (d) => {
        const t = d.totals;
        const replyRate = t.received ? t.answered / t.received : 0;
        const replyRatePrev = t.receivedPrev ? t.answeredPrev / t.receivedPrev : 0;

        mount(body, [
          el('div.heroes', [
            tile(count(t.received), 'arrived', t.received, t.receivedPrev, 'up'),
            tile(count(t.answered), 'answered', t.answered, t.answeredPrev, 'up'),
            tile(compact(t.reachAnswered), 'followers answered', t.reachAnswered, t.reachAnsweredPrev, 'up'),
            tile(money(t.partnershipValue), 'came in as offers', t.partnershipValue, t.partnershipValuePrev, 'up'),
          ]),

          /*
           * THE BENCHMARK LINE. A rate on its own is a number; a rate beside
           * what everybody else manages is a judgement, and the second is
           * what somebody takes into a meeting.
           */
          card('What arrived, and what got an answer',
            'Both lines on one axis, starting at zero. The gap is the thing this product exists to close.',
            el('div', [
              lineChart([
                { label: 'Arrived', values: t.series.received, tone: 'flat', fill: true },
                { label: 'Answered', values: t.series.answered, tone: 'accent', fill: true },
              ], { days: t.dates, unit: 'messages' }),
              el('p.hint', { style: 'margin:14px 0 0' }, [
                'You answered ', el('strong', pct(replyRate)), ' of what arrived, against ',
                el('strong', pct(d.sla.benchmark.replyRate)), ' industry-wide. ',
                delta(Math.round(replyRate * 10000), Math.round(replyRatePrev * 10000), { goodWhen: 'up' }),
                ' on the period before.',
              ]),
              note('info', `${pct(d.sla.benchmark.switchIfIgnored)} of people say they buy from a competitor when a brand `
                + `does not respond, and ${pct(d.sla.benchmark.expectWithinHour)} expect an answer inside the hour. `
                + 'That is the number this chart is really about.'),
            ])),

          el('div.grid.cols-3', [
            stat(hours(d.sla.medianFirstReplyMinutes / 60), 'median first reply',
              d.sla.medianFirstReplyMinutes, d.sla.medianFirstReplyPrevious, 'down'),
            /* The hour, not the API window — see the note on `withinHour`
             * in the fixtures. The window is our limit; the hour is theirs. */
            stat(pct(d.sla.withinHour), 'answered inside the hour',
              Math.round(d.sla.withinHour * 100), Math.round(d.sla.withinHourPrevious * 100), 'up'),
            stat(pct(d.coverage.flaggedCorrectly), 'of flagged threads really needed a person', null, null, 'up'),
          ]),

          /* Per lane, because the lanes are not equally urgent and one
           * blended SLA is a number nobody believes. */
          card('Speed, by lane', 'Each lane sets its own target. An hour is right for a complaint and theatre for praise.',
            el('div.slatable', table(
              [
                { head: 'Lane', cell: (l) => el('strong', l.name) },
                { head: 'Target', cell: (l) => hours(l.sla.target / 60) },
                { head: 'Median', cell: (l) => hours(l.sla.median / 60) },
                {
                  head: 'Within target',
                  cell: (l) => el('span', { style: 'display:flex;align-items:center;gap:8px' }, [
                    el('span.bar', el('span', {
                      style: `width:${Math.round(l.sla.within * 100)}%`,
                      class: l.sla.within >= 0.8 ? '' : l.sla.within >= 0.6 ? 'warn' : 'bad',
                    })),
                    el('span', { style: 'font-variant-numeric:tabular-nums' }, pct(l.sla.within)),
                  ]),
                },
                { head: 'Missed', class: 'num', cell: (l) => String(l.sla.breaches) },
              ],
              d.lanes.filter((l) => l.sla),
            ))),

          /* THE ROI LINE, AND IT IS COVERAGE RATHER THAN HOURS. The hours
           * figure is small and honest; the coverage figure is the real
           * claim, so it leads and the assumption behind the hours is
           * printed rather than buried. */
          card('What the reading was worth',
            'Nothing here replies to anybody. The claim is that everything was read and sorted, and a person only had to open the ones that mattered.',
            el('div', [
              el('div.grid.cols-3', [
                stat(count(d.coverage.read), 'read and sorted'),
                stat(count(d.coverage.opened), 'a person had to open'),
                stat(pct(1 - d.coverage.opened / d.coverage.read), 'never needed anybody'),
              ]),
              el('p.hint', { style: 'margin:14px 0 0' },
                `At a generous ${d.coverage.secondsEach} seconds each, reading the rest by hand would have taken about `
                + `${d.coverage.hoursSaved} hours. That is the small version of the claim. The large one is that `
                + 'nobody was ever going to read them at all, which is why the industry answers seven per cent.'),
            ])),

          card('Questions nobody answered',
            'Counted by how often they were asked. Around 60% of people who go quiet go quiet after exactly one of these.',
            el('ul.questions', { id: 'questions' }, d.questions.map(questionRow))),

          el('div.grid.cols-2', [
            card('What moved', 'The five topics furthest from this account’s own normal.',
              el('ul.signals', d.signals.map(signalRow))),
            card('How the mood ran', 'Every message read, day by day.',
              stacked(d.moodByDay, MOODS, { unit: 'messages' })),
          ]),

          card('What you did about it', 'Every moment opened in this period, and what came of it.',
            el('ul.findings', d.responses.map(outcomeRow))),

          card('Who carried it', null, table(
            [
              { head: 'Person', cell: (p) => el('strong', p.name) },
              { head: 'Open now', class: 'num', cell: (p) => String(p.open) },
              { head: 'Oldest', class: 'num', cell: (p) => hours(p.oldestHours) },
              { head: 'Done today', class: 'num', cell: (p) => String(p.handledToday) },
            ],
            d.team,
          )),
        ]);
      });
    }
  },
);

function tile(value, unit, now, before, goodWhen) {
  return el('div.hero.flat', [
    el('span.hero-n', value),
    el('span.hero-k', unit),
    el('span.hero-why', before === undefined || before === null
      ? ''
      : el('span', [delta(now, before, { goodWhen }), ' on the period before']),
    ),
  ]);
}

function stat(value, unit, now, before, goodWhen) {
  return el('div.stat', [
    el('div.n', value),
    el('div.k', unit),
    now !== undefined && now !== null && before !== undefined && before !== null
      ? el('div', { style: 'margin-top:6px' }, delta(now, before, { goodWhen }))
      : null,
  ].filter(Boolean));
}

function questionRow(q) {
  return el('li.qrow', [
    el('div.qrow-main', [
      el('strong', q.label),
      el('p', q.note),
    ]),
    el('div.qrow-n', [
      el('strong', count(q.count)),
      el('span', `asked · ${compact(q.reach)} followers`),
    ]),
    el('div.qrow-fix', [
      q.savedReply
        ? badge('Answer written', 'good')
        : el('a.btn-link', { href: '/app/alerts.html#replies' }, 'Write one answer →'),
      el('span.hint', `oldest ${hours(q.medianAgeHours)}`),
    ]),
  ]);
}

function signalRow(topic) {
  return el('li.signal', [
    el('div.signal-main', [
      el('div.signal-head', [
        el('strong', topic.label),
        delta(topic.count, topic.previous, { goodWhen: 'down' }),
      ]),
      el('div.signal-sub', `${count(topic.count)} this period · ${count(topic.previous)} the one before`),
    ]),
    el('div.signal-go', el('a.btn-link', { href: `/app/inbox.html?signal=${topic.key}` }, 'Read →')),
  ]);
}

function outcomeRow(response) {
  const v = VERDICT[response.verdict] || VERDICT.unclear;
  return el(`li.finding.${v.tone || 'info'}`, [
    el('div.finding-head', [
      badge(v.label, v.tone),
      el('span.finding-metric', [
        el('strong', count(response.countAtOpen)),
        el('span', '→'),
        el('strong', count(response.countNow)),
      ]),
    ]),
    el('p.finding-headline', response.moment ? response.moment.title : 'A moment'),
    el('p.finding-detail', response.verdictLine
      || (response.actions.length
        ? `${response.actions.length} recorded, not yet closed.`
        : 'Nothing has been recorded against this one.')),
    response.moment
      ? el('a.finding-action', { href: `/app/moment.html?m=${response.momentRefId}` },
          ['Open it', el('span', { 'aria-hidden': 'true' }, ' →')])
      : null,
  ].filter(Boolean));
}
