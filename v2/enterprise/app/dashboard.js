/**
 * The dashboard — the first thing you see after signing in.
 *
 * IT ANSWERS "WHAT NEEDS ME", NOT "HOW ARE WE DOING". The counts at the top
 * are all actionable: each one is a number you can drive to zero by doing
 * something. A dashboard of totals that only go up is a dashboard nobody
 * opens twice.
 *
 * THE TWO BARS ARE THE PRODUCT. Mood and trajectory are what the Eye adds on
 * top of an inbox, so they are on the first screen rather than buried in a
 * thread. Their values are the API's own enums — nothing is bucketed or
 * rounded into a prettier set.
 *
 * `unclear` IS SHOWN, NOT HIDDEN. It is the most common mood in real traffic
 * because most messages are too short to read, and a dashboard that quietly
 * dropped it would claim a confidence the product does not have. It is the
 * hatched segment: grey because it is the absence of a reading, hatched so it
 * survives a reader who sees no colour at all.
 */

import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, stat, table, badge, time, meter, loading } from '/shared/ui.js';

/* The enums, their order, and the tone each carries. Order is the one the bar
 * is drawn in, so it is also the order the colours sit next to each other. */
const MOODS = [
  { key: 'happy', label: 'Happy', tone: 'good' },
  { key: 'neutral', label: 'Neutral', tone: 'flat' },
  { key: 'unhappy', label: 'Unhappy', tone: 'bad' },
  { key: 'unclear', label: 'Could not tell', tone: 'unknown' },
];

const TRAJECTORIES = [
  { key: 'in_progress', label: 'In progress', tone: 'accent' },
  { key: 'closing', label: 'Closing', tone: 'good' },
  { key: 'escalating', label: 'Escalating', tone: 'bad' },
  /* Grey, not amber. Amber against the escalating red is ΔE 0.7 under
   * deuteranopia — the two states it matters most to tell apart would have
   * been the two nobody could. Grey also says the right thing: stalled is
   * nothing happening. */
  { key: 'stalled', label: 'Stalled', tone: 'flat' },
];

const tally = (rows, field, spec) =>
  spec.map((s) => ({ ...s, count: rows.filter((r) => r.reading?.[field] === s.key).length }));

page({ portal: 'enterprise', title: 'Dashboard', subtitle: 'What needs you today.', notices: true }, async ({ host }) => {
  await loading(host, async () => {
    const [inbox, products] = await Promise.all([data.inbox.list({}), data.enterprise.products()]);
    return { inbox, products };
  }, ({ inbox, products }) => {
    const rows = inbox.items;
    const open = rows.filter((c) => c.status === 'open');
    const needsHuman = rows.filter((c) => c.customer?.assistant?.needsHuman);
    const unassigned = rows.filter((c) => !c.assignedTo && c.status === 'open');
    const escalating = open.filter((c) => c.reading?.trajectory === 'escalating');

    mount(host, [
      el('div.grid.cols-4', [
        stat('Open threads', open.length),
        stat('Waiting on a person', needsHuman.length),
        stat('Unassigned', unassigned.length),
        stat('Going badly', escalating.length),
      ]),

      el('div.grid.cols-2', [
        card(
          'How people are feeling',
          'One reading per thread, from the Eye.',
          meter(tally(open, 'mood', MOODS)),
        ),
        card(
          'Where the threads are heading',
          'Read from a run of turns, not the last message.',
          meter(tally(open, 'trajectory', TRAJECTORIES)),
        ),
      ]),

      /*
       * Handoffs first, and never cleared by this screen. A customer saying
       * "all sorted" closes their subject, not the colleague's — so this is
       * a reason to go and look, and a person decides it is done.
       */
      card(
        'Asked for a person',
        'Raised by the assistant. Only a colleague clears one.',
        table(
          [
            { head: 'Customer', cell: (c) => c.customer?.displayName || 'Unnamed' },
            { head: 'Why', cell: (c) => c.customer.assistant.needsHumanReason || '—' },
            { head: 'Since the ask', cell: (c) => c.customer.assistant.settledSince
                ? badge(`"${c.customer.assistant.settledSince.subject}" closed`, 'info')
                : '—' },
            { head: 'Last message', cell: (c) => time(c.lastMessageAt) },
          ],
          needsHuman,
          { empty: 'Nobody is waiting on a person.', onRow: (c) => (location.href = `inbox.html?c=${c.refId}`) },
        ),
      ),

      card(
        'Nobody has picked these up',
        null,
        table(
          [
            { head: 'Subject', cell: (c) => c.subject || '—' },
            { head: 'Customer', cell: (c) => c.customer?.displayName || 'Unnamed' },
            { head: 'Kind', cell: (c) => badge(c.conversationKind) },
            { head: 'Mood', cell: (c) => badge(moodLabel(c), moodTone(c)) },
            { head: 'Last message', cell: (c) => time(c.lastMessageAt) },
          ],
          unassigned,
          { empty: 'Everything is assigned.', onRow: (c) => (location.href = `inbox.html?c=${c.refId}`) },
        ),
      ),

      /*
       * PRODUCTS, NOT FEATURES. Nobody bought "Inbox, Assistant,
       * Understanding and Media analysis" — they bought the Eye. The feature
       * switches behind it are ours, and listing them here invites a question
       * we do not sell an answer to.
       */
      card(
        'Your products',
        'What you have with us, and what is on the way.',
        el('div.prodlist', products.map((product) =>
          el(`div.prodrow${product.status === 'live' ? '.on' : ''}`, [
            el('div.prodrow-main', [
              el('strong', product.name),
              el('p', product.line),
            ]),
            badge(...statusBadge(product)),
          ]))),
      ),
    ]);
  });
});

/**
 * A product's state in words first.
 *
 * `partial` is not a rounding error worth hiding: it means somebody started
 * provisioning and stopped, and the screens that product owns will be half
 * empty until it is finished. Saying so here is cheaper than the support
 * conversation that starts "the dashboard says I have it".
 */
function statusBadge(product) {
  if (product.status === 'live') return ['Active', 'good'];
  if (product.status === 'partial') return ['Partly set up', 'warn'];
  if (product.status === 'coming_soon') return ['Coming soon', null];
  return ['Not on', null];
}

/* The badge carries a word as well as a colour, for the same reason the meter
 * has a legend: a row read by hue alone is a row some people cannot read. */
function moodLabel(conversation) {
  const mood = MOODS.find((m) => m.key === conversation.reading?.mood);
  return mood ? mood.label : 'No reading';
}

function moodTone(conversation) {
  const mood = MOODS.find((m) => m.key === conversation.reading?.mood);
  return mood?.tone === 'good' ? 'good' : mood?.tone === 'bad' ? 'bad' : 'info';
}
