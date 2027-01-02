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
import { MOODS, moodTone } from '/shared/mood.js';
import {
  el, mount, panel, count, compact, delta, loading, badge, note, table,
  money, pct, hours, lineChart, stacked, label, fig, figures,
} from '/shared/ui.js';


/*
 * ══════════════════════════════════════════════════════════════════════════
 *  THE CHART RULES THIS SCREEN KEEPS, WRITTEN DOWN SO NOBODY "FIXES" THEM
 * ══════════════════════════════════════════════════════════════════════════
 *
 * NEVER A DUAL AXIS. Two measures of different scale become two charts — see
 * the long note above "The share that got an answer", which is this rule
 * already paid for once.
 *
 * EVERY AXIS STARTS AT ZERO, and the ceiling is rounded up to a number
 * somebody would say.
 *
 * A LEGEND WHENEVER THERE ARE TWO SERIES OR MORE, carrying the value; one
 * series needs none, because the card's title names it.
 *
 * NEVER A NUMBER ON EVERY POINT. One marker at the end of each line, one
 * figure inside the band, and the readout for everything else.
 *
 * COLOUR FOLLOWS THE ENTITY, NEVER ITS RANK. The tone is written against the
 * series by name here, so a chart that loses a series never repaints the
 * ones that survive.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * AND THE ACCENT IS NOT A SERIES COLOUR. The subject line of each trend is
 * drawn in `s1`, a categorical hue that means nothing in this product, and
 * the series it is read against stays in the neutral ink. The accent means
 * "you can press this" everywhere else here and a chart line cannot claim
 * that. The value, the measurements behind it and the reason there is no
 * `s2` live with --series-1 in tools/palette/emit.py.
 */

/*
 * THE CHART IS DRAWN AT THE SIZE IT WAS DESIGNED AT.
 *
 * `lineChart` is an 840×200 viewBox, and its axis labels are set at 11px and
 * its lines stroked at 2 — in VIEWBOX UNITS. Stretched across the 1,125px
 * content column those became 14.7px type and a 2.7px stroke: the chart was
 * quietly running its own type scale, one step and a third above the token
 * it was written with. Capping the box at the design width puts every number
 * on it back at 11px and every line back at 2px.
 *
 * It also takes the chart's right edge from x=1397 to x=1112, which is what
 * stops the fixed "Dummy data" pill sitting on top of the last date label.
 */
/*
 * 1,100 AND NOT 840, NOW THAT THE BOX TRAVELS WITH THE NUMBER.
 *
 * The cap was 840 because that is the width `lineChart` was authored at and
 * anything wider magnified its type. `lineChart` takes a width now and
 * draws its viewBox to match, so one unit is one pixel at any size and the
 * 11px labels stay 11px — which means the only question left is how wide
 * the column is. It is 1,125 at this breakpoint; 1,100 fills it and still
 * keeps the fixed "Dummy data" pill off the last date label.
 */
const CHART_W = 1100;

/**
 * One trend chart, at its design size. The colour is `s1`, threaded through
 * by `lineChart` to the line, the end marker, the legend swatch and the
 * swatches the readout builds on hover — all four resolve --series-1 from
 * their own rules now, so there is nothing to override here.
 */
function trend(series, options) {
  const node = lineChart(series, { ...options, width: CHART_W });
  node.style.maxWidth = `${CHART_W}px`;
  return node;
}

/*
 * WHAT A SHARE OF "WITHIN TARGET" MEANS, SAID IN WORDS.
 *
 * The bar in that column is drawn green, amber or red at 80% and 60%, and
 * those two thresholds were a judgement this product made and then never
 * stated anywhere. A reader who cannot separate the amber from the red — and
 * on our own shipped tokens that pair is ΔE 10.0 to a deuteranope, which is
 * better than most shipped systems and still not a lot — had no way at all
 * to tell "watch this" from "this lane is failing".
 *
 * Highest threshold first, so the lookup reads as the scale it is.
 */
const WITHIN_TARGET = [
  { from: 0.8, word: 'on target', tone: '' },
  { from: 0.6, word: 'behind', tone: 'warn' },
  { from: 0, word: 'well behind', tone: 'bad' },
];
const withinTarget = (share) => WITHIN_TARGET.find((step) => share >= step.from) ?? WITHIN_TARGET.at(-1);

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

    /* Build the buttons ONCE and mark the chosen one, rather than mounting a
     * fresh group on every press. A rebuild destroys the very button that was
     * pressed, so the keyboard lands on <body> and somebody tabbing through
     * the page loses their place mid-press. The click itself still fires —
     * which is why this went unseen — so only the keyboard breaks, silently.
     * Signals' range control had the same defect; this is the same cure. */
    const periodButtons = ['7d', '28d', '90d'].map((key) => {
      const text = { '7d': 'Last 7 days', '28d': 'Last 28 days', '90d': 'Last 90 days' }[key];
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
    await draw();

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

    async function draw() {
      await loading(body, () => data.brief.dashboard({ period: view.period }), (d) => {
        const t = d.totals;
        const replyRate = t.received ? t.answered / t.received : 0;
        /* The published figure as whole points, so it shares the ratio
         * chart's axis rather than needing one of its own. */
        const benchmarkPoints = Math.round(d.sla.benchmark.replyRate * 100);
        const replyRatePrev = t.receivedPrev ? t.answeredPrev / t.receivedPrev : 0;

        mount(body, [
          /* VOLUME LEADS, because every other figure on this screen is a
           * share or a speed and both only mean something against the
           * amount that arrived. The band is this screen's one break in
           * the column; the charts below it are the argument. */
          figures([
            tile(count(t.received), 'arrived', t.received, t.receivedPrev, 'up'),
            tile(count(t.answered), 'answered', t.answered, t.answeredPrev, 'up'),
            /* Not "followers answered": nobody answers a follower. It is the
             * combined following of the people who were answered, which is an
             * estimate of how far the answering carried. */
            tile(compact(t.reachAnswered), 'estimated reach answered', t.reachAnswered, t.reachAnsweredPrev, 'up'),
            tile(money(t.partnershipValue), 'came in as offers', t.partnershipValue, t.partnershipValuePrev, 'up'),
          ]),

          /*
           * THE BENCHMARK LINE. A rate on its own is a number; a rate beside
           * what everybody else manages is a judgement, and the second is
           * what somebody takes into a meeting.
           */
          panel('What arrived, and what got an answer',
            'Both lines on one axis, starting at zero. The gap is the thing this product exists to close.',
            el('div', [
              /* Arrived is the whole and Answered is the part of it we did,
               * so the whole is drawn in the neutral ink and the part takes
               * the one categorical colour on the screen. Two peer hues here
               * would say they are two independent quantities, which is the
               * one thing this chart is about them not being. */
              trend([
                { label: 'Arrived', values: t.series.received, tone: 'flat' },
                { label: 'Answered', values: t.series.answered, tone: 's1' },
              ], {
                days: t.dates,
                unit: 'messages',
                /* The band, not the lines, is what the subtitle promises — so
                 * it is shaded and it says what it is. */
                /* THE BAND IS THE SUBJECT, so it carries the subject's
                 * colour. It was 'flat' — the chart's whole point drawn in
                 * the same grey as its gridlines, while the smaller of the
                 * two lines had the only hue on the page. The series hue is
                 * categorical and means nothing in this product, which is
                 * exactly why it can hold a region this big without
                 * claiming to be an affordance. */
                gap: { tone: 's1', label: (arrived, answered) => `${count(arrived - answered)} unanswered that day` },
              }),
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

          /*
           * THE SAME DATA, ASKED THE OTHER WAY, AND THE CHART ABOVE NEEDS IT.
           *
           * Arrived (3,184) and answered (288) share one zero-based axis
           * because they are the same unit and the gap between them is the
           * product's reason to exist. That is right, and it has a cost: at
           * that ratio the answered line sits on the floor, so the one thing
           * the person on this screen is actually working on — whether their
           * answering is getting better — is invisible. The tile beside it
           * says +76% and the chart cannot show it.
           *
           * Truncating the first axis would fix the symptom by exaggerating
           * every wobble, which is the most criticised trick in charting.
           * Plotting the ratio is the honest version: it keeps its own zero,
           * it is the number quoted in the sentence underneath, and it is
           * the one that can be compared with the industry's seven per cent.
           */
          panel('The share that got an answer',
            'The same two lines as a ratio, against what the industry manages. This is the one that moves.',
            el('div', [
              trend([
                { label: 'You', values: replyRateSeries(t.series), tone: 's1', summary: 'last' },
                /* A reference line, not a series of readings — so `last`, or
                 * the legend adds seven identical sevens into "49". And
                 * neutral, for the same reason: a published benchmark is the
                 * ground this account is measured against, not a second
                 * thing being measured. */
                { label: 'Industry', values: t.series.received.map(() => benchmarkPoints), tone: 'flat', summary: 'last' },
              ], {
                days: t.dates,
                unit: 'per cent answered',
                /* Shaded rather than flooded: the old fill was the upper
                 * series washed down to zero, which painted over the very
                 * reference line it was being measured against.
                 *
                 * AND THE BAND IS NOT THE ACCENT. It was an accent wash
                 * roughly 800×90px — an accented surface many times the size
                 * of a button, which is the one thing the accent budget
                 * forbids outright.
                 *
                 * THAT OBJECTION WAS TO THE ACCENT, AND IT STILL STANDS. It
                 * was then read as "so the band is neutral", which is a
                 * different claim and a worse one: the band went to the same
                 * grey as the gridlines, so the region the chart is about
                 * stopped being distinguishable from the chart's furniture.
                 * Measured, `flat` at 13% composites to chroma 0.0121 —
                 * under the neutral ramp's own 0.016.
                 *
                 * The series hue costs nothing from that budget. It is
                 * categorical: it means nothing in this product, so it
                 * cannot claim an affordance however much of it there is.
                 * The words printed inside the band still carry the
                 * meaning; the colour now carries the extent. */
                gap: {
                  tone: 's1',
                  label: (you, industry) => {
                    const points = Math.round(you - industry);
                    if (points === 0) return 'level with industry';
                    return `${Math.abs(points)} ${Math.abs(points) === 1 ? 'point' : 'points'} ${points > 0 ? 'ahead' : 'behind'}`;
                  },
                },
              }),
              /*
               * NAME WHAT THE LEGEND IS SHOWING, because it is not the number
               * one card above it. The card above divides the week's answers
               * by the week's arrivals and gets 9%; this legend reads the last
               * point on the line and gets 11%. Both are right and they are
               * different questions — where you ended up, against how the week
               * went overall — and two unlabelled percentages a screen apart
               * read as one of them being broken.
               */
              el('p.hint', { style: 'margin:14px 0 0' },
                'Both lines are percentages on one axis starting at zero, so the distance between '
                + 'them is the distance it looks like. The legend reads the last day, not the whole '
                + `period — across the period it is ${pct(replyRate)}.`),
            ])),

          /*
           * THE ONLY BLOCK ON THIS SCREEN WITHOUT A HEADING, and it held
           * three figures.
           *
           * Seven sections on this page are `panel()`s with a title. This
           * was a bare `div.grid`, so the page's heading outline skipped
           * straight from "The share that got an answer" to "Speed, by
           * lane" over three statistics — and a reader moving by heading,
           * with a screen reader or with their eye, had nothing to attach
           * them to.
           *
           * Two of the three are speed, and the table directly below is
           * the same two facts per lane. So they are the overall version
           * of it and say so: blended first, then by lane, which is the
           * order somebody reads them in anyway.
           *
           * The third went elsewhere — see "What the reading was worth".
           */
          panel('How fast you answered', 'Across every lane at once. The table below is the same question per lane, because an hour is not the right target for all of them.',
            el('div.grid.cols-2', [
              stat(hours(d.sla.medianFirstReplyMinutes / 60), 'median first reply',
                d.sla.medianFirstReplyMinutes, d.sla.medianFirstReplyPrevious, 'down'),
              /* The hour, not the API window — see the note on `withinHour`
               * in the fixtures. The window is our limit; the hour is theirs. */
              stat(pct(d.sla.withinHour), 'answered inside the hour',
                Math.round(d.sla.withinHour * 100), Math.round(d.sla.withinHourPrevious * 100), 'up'),
            ])),

          /*
           * Per lane, because the lanes are not equally urgent and one
           * blended SLA is a number nobody believes.
           *
           * A PANEL AND NOT A CARD. `card()` is for a thing somebody would
           * call one item — a notification, a person, a post — and this is
           * a section of a page, which is what `panel()` is for. Drawn as a
           * card it was the only boxed object on a screen of seven
           * borderless sections, with its heading set at 15px while every
           * heading above and below it was 24px, so the one table on the
           * page read as an embedded widget from somewhere else rather than
           * as the next thing to read.
           */
          panel('Speed, by lane', 'Each lane sets its own target. An hour is right for a complaint and theatre for praise.',
            el('div.slatable', table(
              [
                { head: 'Lane', cell: (l) => el('strong', l.name) },
                { head: 'Target', cell: (l) => hours(l.sla.target / 60) },
                { head: 'Median', cell: (l) => hours(l.sla.median / 60) },
                {
                  head: 'Within target',
                  /* BAR, FIGURE, WORD — in that order, and the word is what
                   * settles it. The bar carries the magnitude, the figure
                   * carries the exact value, and the verdict the colour was
                   * making silently is now printed. Every lane says its
                   * verdict, including the ones doing well: this table is
                   * read in a meeting, and a lane that is on target is
                   * making a claim worth reading rather than an absence. */
                  cell: (l) => {
                    const verdict = withinTarget(l.sla.within);
                    return el('span', { style: 'display:flex;align-items:center;gap:8px' }, [
                      el('span.bar', el('span', {
                        style: `width:${Math.round(l.sla.within * 100)}%`,
                        class: verdict.tone,
                      })),
                      el('span.tnum', pct(l.sla.within)),
                      el('span.hint', verdict.word),
                    ]);
                  },
                },
                { head: 'Missed', class: 'num', cell: (l) => String(l.sla.breaches) },
              ],
              d.lanes.filter((l) => l.sla),
            ))),

          /* THE ROI LINE, AND IT IS COVERAGE RATHER THAN HOURS. The hours
           * figure is small and honest; the coverage figure is the real
           * claim, so it leads and the assumption behind the hours is
           * printed rather than buried. */
          panel('What the reading was worth',
            'Nothing here replies to anybody. The claim is that everything was read and sorted, and a person only had to open the ones that mattered.',
            el('div', [
              /*
               * FOUR, AND THE FOURTH IS THE ONE THAT WAS HOMELESS.
               *
               * This panel's own subtitle promises that "a person only had
               * to open the ones that mattered", and the figure that says
               * whether they DID matter — how many of the flagged ones
               * really needed a person — was seven hundred pixels above
               * it, in the block with no heading. Recall and precision of
               * the same reading, separated by three sections.
               *
               * In order they are one sentence: this much was read, this
               * much reached a person, this much never needed one, and of
               * what did reach one, this much was right to.
               */
              el('div.grid.cols-4', [
                stat(count(d.coverage.read), 'read and sorted'),
                stat(count(d.coverage.opened), 'a person had to open'),
                stat(pct(1 - d.coverage.opened / d.coverage.read), 'never needed anybody'),
                stat(pct(d.coverage.flaggedCorrectly), 'of those really needed a person'),
              ]),
              el('p.hint', { style: 'margin:14px 0 0' },
                `At a generous ${d.coverage.secondsEach} seconds each, reading the rest by hand would have taken about `
                + `${d.coverage.hoursSaved} hours. That is the small version of the claim. The large one is that `
                + 'nobody was ever going to read them at all, which is why the industry answers seven per cent.'),
            ])),

          panel('Questions nobody answered',
            'Counted by how often they were asked. Around 60% of people who go quiet go quiet after exactly one of these.',
            el('ul.questions', { id: 'questions' }, d.questions.map(questionRow))),

          el('div.grid.cols-2', [
            panel('What moved', 'The five topics furthest from this account’s own normal.',
              el('ul.signals', d.signals.map(signalRow))),
            panel('How the mood ran', 'Every message read, day by day.',
              stacked(d.moodByDay, MOODS, { unit: 'messages' })),
          ]),

          panel('What you did about it', 'Every moment opened in this period, and what came of it.',
            el('ul.findings', d.responses.map(outcomeRow))),

          /* A panel, for the same reason as "Speed, by lane" above: these
             are sections of one page, and the page's other seven say so
             with a 24px heading and a hairline rather than a box. */
          panel('Who carried it', 'Open work, the oldest thing in each queue, and what was finished today.', table(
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

/**
 * Answered over arrived, per day, as whole percentage points.
 *
 * WHOLE POINTS, NOT A FRACTION, because the series shares an axis with the
 * industry benchmark and a chart whose ceiling is 0.09 prints "0" on every
 * gridline. A day with nothing arriving is 0 rather than a divide-by-zero
 * gap — nothing arrived, so nothing went unanswered.
 */
function replyRateSeries(series) {
  return series.received.map((received, i) =>
    (received > 0 ? Math.round((series.answered[i] / received) * 100) : 0));
}

function tile(value, unit, now, before, goodWhen) {
  return fig({
    n: value,
    k: unit,
    delta: before === undefined || before === null
      ? null
      : el('span', [delta(now, before, { goodWhen }), ' on the period before']),
  });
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
      el('span', `asked · ${compact(q.reach)} estimated reach`),
    ]),
    el('div.qrow-fix', [
      q.savedReply
        ? badge('answer written', 'good')
        : el('a.btn-link', { href: '/app/replies.html' }, 'Write one answer →'),
      el('span.hint', `oldest ${hours(q.medianAgeHours)}`),
    ]),
  ]);
}

/**
 * One of the five topics furthest from normal.
 *
 * THE DIRECTION IS NOT THE VERDICT, AND THIS ROW USED TO SAY IT WAS.
 *
 * `goodWhen: 'down'` was written against every topic on this list, so every
 * rise was painted in the alarm red — and the list's own first row is "The
 * Bristol opening, up 850%", which is a shop opening going well drawn in the
 * colour of a fire. Signals fixed exactly this and this screen kept the bug,
 * which is worse than either: the same five topics, one click apart, with
 * different verdicts on them.
 *
 * The mood that dominates the topic decides, and where none does the number
 * moves without claiming anything about it.
 */
function signalRow(topic) {
  const tone = moodTone(topic.mood);
  return el('li.signal', [
    el('div.signal-main', [
      el('div.signal-head', [
        el('strong', topic.label),
        delta(topic.count, topic.previous, {
          goodWhen: tone === 'good' ? 'up' : tone === 'bad' ? 'down' : null,
        }),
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
