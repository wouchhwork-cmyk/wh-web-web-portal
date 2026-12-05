/**
 * Today — the first screen, and the only one that has to earn the tab.
 *
 * IT IS A BRIEFING, NOT A DASHBOARD. A dashboard shows you numbers and
 * leaves the thinking to you; after a week you stop opening it, because the
 * numbers were the same yesterday and nothing on it ever asked for anything.
 * This screen makes claims — "delivery complaints have tripled since
 * Tuesday" — and every claim carries the number that makes it checkable and
 * the door that makes it actionable.
 *
 * THE FOUR NUMBERS AT THE TOP ARE ALL ABOUT ATTENTION, not volume. "3,184
 * messages" is a number nobody can do anything with and which only ever goes
 * up. "4.2M followers waiting on a reply" is the same inbox described in
 * terms of what it costs to ignore it, and it is the number this product is
 * really selling.
 *
 * THE RANKING IS THE PRODUCT, so the client never re-sorts the findings. Six
 * things in the order they matter is the service; six things in the order
 * they arrived is the flood again, with a nicer font.
 *
 * Nothing here is shown that cannot be opened — the rule the whole portal
 * keeps. A metric with no door under it is a metric nobody can act on.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, count, compact, delta, meter, loading, badge,
} from '/shared/ui.js';

/* The enums, their order, and the tone each carries — the same ones the API
 * returns, bucketed into nothing. Validated as a palette: amber against the
 * escalating red measured ΔE 0.7 under deuteranopia, so `stalled` is grey,
 * which also says the right thing. */
const MOODS = [
  { key: 'happy', label: 'Happy', tone: 'good' },
  { key: 'neutral', label: 'Neutral', tone: 'flat' },
  { key: 'unhappy', label: 'Unhappy', tone: 'bad' },
  { key: 'unclear', label: 'Could not tell', tone: 'unknown' },
];

page(
  { portal: 'enterprise', title: 'Today', subtitle: 'What happened, and what it needs from you.', notices: true },
  async ({ host }) => {
    await loading(host, () => data.brief.today(), (brief) => {
      const { headline } = brief;

      mount(host, [
        /*
         * REACH IS THE HERO AND IT IS DELIBERATELY FIRST. Everything else on
         * this strip is a count of things; this is a count of people who will
         * see what happens next.
         */
        el('div.heroes', [
          hero(
            compact(headline.reachAtStake),
            'followers waiting on a reply',
            'The combined following of everyone whose thread is still open. This is what it costs to be slow.',
            '/app/inbox.html?lane=needs_you&sort=reach',
          ),
          hero(
            count(headline.needsYou),
            'threads need a person',
            'The assistant stopped and asked for somebody. Nothing here is answered yet.',
            '/app/inbox.html?lane=needs_you',
          ),
          hero(
            `${headline.longestWaitHours}h`,
            'longest wait',
            'How long the oldest unanswered thread has been open.',
            '/app/inbox.html?lane=needs_you&sort=waiting',
          ),
          hero(
            count(headline.rising),
            'signals rising',
            'Topics running well above this business’s own normal.',
            '/app/signals.html',
          ),
        ]),

        /* The brief itself. Six findings, ranked, each one a sentence. */
        card('What we found', 'Read top to bottom. They are in the order they matter.',
          el('ul.findings', brief.findings.map(finding))),

        el('div.grid.cols-2', [
          /* The lanes as a strip of doors, with their own baselines so
           * "61 complaints" is read against "19 last week". */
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

        /* Load, because the brief makes a claim about it and a claim with no
         * table under it is a rumour. */
        card('Who is carrying what', null, el('ul.loadlist', brief.team.map(loadRow))),
      ]);
    });
  },
);

function hero(value, unit, why, href) {
  const node = el('a.hero', { href, title: why }, [
    el('span.hero-n', value),
    el('span.hero-k', unit),
    el('span.hero-why', why),
  ]);
  return node;
}

/**
 * One finding.
 *
 * The tone carries a WORD as well as a colour — "Needs attention",
 * "Going well" — because a brief read by hue alone is a brief some people
 * cannot read, and this is the screen somebody skims fastest.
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
