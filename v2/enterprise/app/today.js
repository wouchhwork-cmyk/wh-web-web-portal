/**
 * Today — the first screen, and the only one that has to earn the tab.
 *
 * IT IS A BRIEFING, NOT A DASHBOARD, and that distinction is now load-bearing
 * because there is a Dashboard next door. This screen is for the person who
 * runs the account and opens it six times a day; it changes hourly and is
 * worthless tomorrow. The Dashboard is for the person who pays for it, on a
 * Monday. Collapsing them is how this whole category ends up with numbers too
 * slow to act on sitting next to work too urgent to measure.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE FOUR NUMBERS AT THE TOP ARE DECISIONS, NOT WORKLOADS.
 *
 * The first draft had "28 threads need a person" up there and it was dead
 * weight: it restates what the inbox already says and asks nobody for
 * anything. A number earns the top of this screen only if somebody would do
 * something DIFFERENT for having read it. So the test each tile passes:
 *
 *   1. a deadline that is about to pass      (the reply window)
 *   2. work with nobody's name on it         (unowned, not unanswered)
 *   3. money sitting still                   (the pipeline)
 *   4. a question being asked at scale and not answered
 *
 * The first is the one that makes this a daily habit rather than a weekly
 * one, and we did not invent it: Meta shuts the DM window 24 hours after the
 * customer's last message, and a third of people expect an answer inside the
 * hour. The service deadline and the technical deadline are the same
 * deadline. Everyone else lets their customers walk into it quietly.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, count, compact, delta, meter, loading, badge, note,
  money, hours, time,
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
  { portal: 'enterprise', title: 'Today', subtitle: 'What happened, and what it needs from you.', notices: true },
  async ({ host }) => {
    await loading(host, () => data.brief.today(), (brief) => {
      const h = brief.headline;
      const w = h.windows;

      mount(host, [
        el('div.heroes', [
          /*
           * THE DEADLINE, FIRST AND IN THE ACCENT COLOUR.
           *
           * Reach rather than threads, for the same reason as everywhere else
           * here: six hours to answer 2.1M followers and six hours to answer
           * twelve are not the same six hours.
           */
          hero(
            compact(w.closingReach),
            w.closingReach === 1 ? 'follower you can still reach' : 'followers you can still reach',
            w.soonestHours !== null
              ? `${w.closingCount === 1 ? 'One thread closes' : `${w.closingCount} threads close`} in about ${hours(w.soonestHours)}. `
                + `Instagram stops accepting a reply ${w.dmHours} hours after their last message.`
              : 'Nothing is about to close. Every open thread still has reply window left.',
            '/app/inbox.html?lane=all&sort=window',
            w.closingCount ? 'warn' : null,
          ),

          /* UNOWNED, NOT UNANSWERED. A thread somebody is working on is fine;
           * a thread with no name against it is the one that falls through. */
          hero(
            count(h.unowned.count),
            h.unowned.count === 1 ? 'thread nobody owns' : 'threads nobody owns',
            `No name against them, worth ${compact(h.unowned.reach)} followers between them. `
              + 'Assign them to somebody and they stop being everybody’s problem.',
            '/app/inbox.html?lane=all&assigned=none',
          ),

          hero(
            money(h.pipelineValue, h.currency),
            'waiting in unanswered offers',
            `${h.pipelineCount} inbound ${h.pipelineCount === 1 ? 'offer' : 'offers'} not yet agreed or declined. `
              + 'The only screen here where being slow has a number attached.',
            '/app/partnerships.html',
          ),

          hero(
            count(h.topQuestion.count),
            'asked the same thing, unanswered',
            `“${h.topQuestion.label}” — ${compact(h.topQuestion.reach)} followers between them. `
              + 'Most of these are a fact somebody already knows and nobody wrote down.',
            '/app/dashboard.html#questions',
          ),
        ]),

        /* The loss, stated plainly rather than hidden. A product that only
         * ever shows what you can still save is a product that never tells
         * you what it cost to be slow last week. */
        w.closedCount
          ? note('bad', `${w.closedCount} ${w.closedCount === 1 ? 'thread has' : 'threads have'} gone past the reply window `
              + `— ${compact(w.closedReach)} followers you can no longer message. A new message from them would open it again.`)
          : null,

        card('What we found', 'Read top to bottom. They are in the order they matter.',
          el('ul.findings', brief.findings.map(finding))),

        /* THE LOOP, ON THE FIRST SCREEN. The published post-mortems on this
         * category all land in the same place: tools raise alarms and never
         * say what came of them, so people stop reading the alarms. */
        brief.responses.length
          ? card('What you did about it', 'Last week’s findings, and whether what you did moved them.',
              el('ul.findings', brief.responses.map(outcomeRow)))
          : null,

        card('Questions nobody answered', 'The three with the most reach behind them. Every one is answerable.',
          el('ul.questions', brief.questions.map(questionRow))),

        el('div.grid.cols-2', [
          card('Where it all went', 'Every lane carries its own normal, so a count means something.',
            el('ul.lanes', brief.lanes.map(laneRow))),

          card('How the week felt', 'Every message read, including the ones too short to read.',
            el('div', [
              meter(MOODS.map((m) => ({ ...m, count: brief.mood[m.key] ?? 0 }))),
              el('p.hint', { style: 'margin:12px 0 0' },
                '“Could not tell” is the honest answer to most short messages, and the biggest slice '
                + 'in almost every week. Hiding it would claim a confidence this does not have.'),
            ])),
        ]),

        card('Who is carrying what', null, el('ul.loadlist', brief.team.map(loadRow))),
      ].filter(Boolean));
    });
  },
);

function hero(value, unit, why, href, tone) {
  return el(`a.hero${tone ? '.' + tone : ''}`, { href, title: why }, [
    el('span.hero-n', value),
    el('span.hero-k', unit),
    el('span.hero-why', why),
  ]);
}

/**
 * One finding. The tone carries a WORD as well as a colour, because a brief
 * read by hue alone is a brief some people cannot read, and this is the
 * screen somebody skims fastest.
 */
function finding(item) {
  return el(`li.finding.${item.tone}`, [
    el('div.finding-head', [
      badge(item.toneLabel, item.tone === 'info' ? null : item.tone),
      item.metric
        ? el('span.finding-metric', [
            el('strong', item.metric.value),
            el('span', item.metric.unit),
            item.metric.change !== null && item.metric.change !== undefined
              ? delta(100 + item.metric.change, 100, { goodWhen: item.tone === 'good' ? 'up' : 'down' })
              : null,
          ].filter(Boolean))
        : null,
    ].filter(Boolean)),
    el('p.finding-headline', item.headline),
    el('p.finding-detail', item.detail),
    el('a.finding-action', { href: item.action.href }, [item.action.text, el('span', { 'aria-hidden': 'true' }, ' →')]),
  ]);
}

/**
 * A closed loop, said as a before-and-after.
 *
 * The number at open and the number now are MEASURED; the verdict is a
 * person's. Keeping both is the point — the numbers say what changed, the
 * person says whether that was them.
 */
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
      || `${response.actions.length} ${response.actions.length === 1 ? 'thing' : 'things'} recorded against it.`),
    response.moment
      ? el('a.finding-action', { href: `/app/moment.html?m=${response.momentRefId}` },
          ['See what was done', el('span', { 'aria-hidden': 'true' }, ' →')])
      : null,
  ].filter(Boolean));
}

/**
 * One unanswered question.
 *
 * THE FIX IS NAMED ON THE ROW. A list of problems with no verb against any of
 * them is precisely what this category gets criticised for — "even when
 * meaningful observations surface, the tools rarely provide guidance on what
 * to do with the information."
 */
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
      el('a.btn-link', { href: '/app/alerts.html#replies' }, 'Write one answer →'),
      el('span.hint', `oldest ${hours(q.medianAgeHours)}`),
    ]),
  ]);
}

function laneRow(lane) {
  return el('li', [
    el('a.lanerow', { href: `/app/inbox.html?lane=${lane.key}` }, [
      el('span.lanerow-main', [
        el('strong', lane.name),
        el('span', lane.line),
      ]),
      el('span.lanerow-n', [
        el('strong', count(lane.count)),
        delta(lane.count, lane.previous, { goodWhen: lane.tone === 'good' ? 'up' : 'down' }),
      ]),
    ]),
  ]);
}

function loadRow(person) {
  return el('li.loadrow', [
    el('span.loadrow-name', person.name),
    /* A bar rather than a number, because the point is the comparison
     * between colleagues and not any one person's total. */
    el('span.loadrow-bar', el('span', { style: `width:${Math.min(person.open / 25, 1) * 100}%` })),
    el('span.loadrow-n', [
      el('strong', String(person.open)),
      el('span', ` open · oldest ${person.oldestHours}h · ${person.handledToday} done today`),
    ]),
  ]);
}
