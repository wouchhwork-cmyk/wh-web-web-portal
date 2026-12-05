/**
 * A moment — one spike, with the explanation attached.
 *
 * THE EXPLANATION IS THE PRODUCT. "Mentions are up 340%" is an alarm, and an
 * alarm with no cause is just a worse mood. This screen answers the four
 * questions somebody actually has, in the order they have them: how big,
 * who drove it, what are they saying, and what hangs off it.
 *
 * WHO DROVE IT IS THE PART AN INBOX CANNOT TELL YOU, and on the brigading
 * moment it is the entire finding: twenty-three comments from accounts with
 * a combined nine hundred followers, fourteen of them made this month, is
 * not an audience turning on you. A community manager reading those
 * twenty-three one at a time has no way to see that, and will spend the
 * afternoon believing something false about their own customers.
 *
 * The quotes are a SAMPLE AND SAY SO. Three things somebody said is enough
 * to recognise a mood and not enough to be mistaken for the whole of it.
 */
import { page, param } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, count, compact, columns, meter, loading, badge, stamp, time,
  note, avatar, button, toast,
} from '/shared/ui.js';

const MOODS = [
  { key: 'happy', label: 'Happy', tone: 'good' },
  { key: 'neutral', label: 'Neutral', tone: 'flat' },
  { key: 'unhappy', label: 'Unhappy', tone: 'bad' },
  { key: 'unclear', label: 'Could not tell', tone: 'unknown' },
];

page({ portal: 'enterprise', title: 'A moment', subtitle: null }, async ({ host }) => {
  const refId = param('m');
  if (!refId) {
    mount(host, note('warn', 'No moment was asked for. Pick one from Signals.'));
    return;
  }

  await loading(host, () => data.signals.moment(refId), (moment) => {
    document.title = `${moment.title} · Signals`;
    const lift = moment.baseline > 0 ? Math.round((moment.count / moment.baseline) * 10) / 10 : null;
    const driverReach = moment.drivers.reduce((sum, d) => sum + d.followerCount, 0);

    mount(host, [
      el('p.backlink', el('a', { href: '/app/signals.html' }, '← Signals')),

      el(`div.momenthead.${moment.tone}`, [
        el('div.momenthead-top', [
          badge(moment.status === 'rising' ? 'Still rising' : moment.status === 'cooling' ? 'Cooling off' : 'Settled',
            moment.status === 'rising' ? (moment.tone === 'good' ? 'good' : 'bad') : null),
          el('span.hint', `Started ${stamp(moment.startedAt)}`),
        ]),
        el('h2', moment.title),
        el('p', moment.line),
      ]),

      el('div.grid.cols-3', [
        factTile(count(moment.count), 'in seven days'),
        factTile(lift ? `${lift}×` : '—', 'this business’s normal', `Normally ${count(moment.baseline)} a week.`),
        factTile(compact(driverReach), 'reach behind it',
          'The combined following of the accounts driving it — the number that decides whether this is big or just loud.'),
      ]),

      card('How it built', 'Daily count across the week. The axis starts at zero.',
        columns(moment.curve, { days: moment.days, tone: moment.tone === 'good' ? 'good' : 'bad', unit: 'mentions' })),

      card('How people felt about it', null, meter(MOODS.map((m) => ({ ...m, count: moment.mood[m.key] ?? 0 })))),

      /*
       * The driver table is sorted by reach and shows the follower count as a
       * first-class column rather than a footnote. On the brigading moment,
       * reading down that column IS the finding.
       */
      card('Who drove it', driverNote(moment),
        el('ul.drivers', moment.drivers.map(driverRow))),

      moment.quotes.length
        ? card('What they said', 'A sample — enough to recognise the mood, not the whole of it.',
            el('ul.quotes', moment.quotes.map(quoteRow)))
        : null,

      moment.related
        ? card('The post it hangs off', null, el('div.relpost', [
            el('p.relpost-caption', `“${moment.related.caption}”`),
            el('p.hint', `${count(moment.related.likeCount)} likes · ${count(moment.related.commentCount)} comments · published ${stamp(moment.related.publishedAt)}`),
          ]))
        : null,

      moment.sample.length
        ? card('Threads from this', null, el('ul.samplethreads', moment.sample.map(sampleRow)))
        : null,
    ].filter(Boolean));
  });
});

function factTile(value, unit, why) {
  return el('div.stat', [
    el('div.n', value),
    el('div.k', unit),
    why ? el('div.k', { style: 'color:var(--ink-faint);margin-top:4px' }, why) : null,
  ].filter(Boolean));
}

/* The sentence that turns a table into a finding. Said in words, because the
 * whole point is that the numbers alone were being misread. */
function driverNote(moment) {
  const reach = moment.drivers.reduce((sum, d) => sum + d.followerCount, 0);
  if (reach < 5000) {
    return 'Read the follower column before you read anything else. This is a handful of very small, '
      + 'very new accounts posting repeatedly — not your audience.';
  }
  return 'Ordered by reach. One account posting three times carries further than thirty posting once.';
}

function driverRow(driver) {
  return el('li.driver', [
    avatar(driver.handle),
    el('span.driver-who', [
      el('strong', driver.handle),
      driver.isVerified ? badge('verified', 'info') : null,
    ].filter(Boolean)),
    el('span.driver-reach', [el('strong', compact(driver.followerCount)), el('span', 'followers')]),
    el('span.driver-posts', `${driver.posts}×`),
  ]);
}

function quoteRow(quote) {
  const tone = MOODS.find((m) => m.key === quote.mood);
  return el('li.quote', [
    el('div.quote-head', [
      el('strong', quote.handle),
      el('span.hint', compact(quote.followerCount)),
      tone ? el('span.moodchip', [el(`span.meter-dot.${tone.tone}`), tone.label]) : null,
    ].filter(Boolean)),
    el('p', `“${quote.text}”`),
  ]);
}

function sampleRow(conversation) {
  return el('li', el('a.samplethread', { href: `/app/inbox.html?c=${conversation.refId}` }, [
    el('span.samplethread-who', [
      el('strong', conversation.customer.handle),
      el('span.hint', compact(conversation.customer.followerCount)),
    ]),
    el('span.samplethread-what', conversation.subject),
    el('span.hint', time(conversation.lastMessageAt)),
  ]));
}
