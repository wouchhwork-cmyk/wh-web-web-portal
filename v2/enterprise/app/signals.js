/**
 * Signals — what is moving, measured against this business's own normal.
 *
 * A COUNT IS NOT A SIGNAL. Forty mentions of "oat milk" is a Tuesday; forty
 * mentions of "refund" is a fire. The difference is the baseline, so every
 * row here carries the same window immediately before it and is RANKED BY
 * HOW FAR FROM NORMAL rather than by size. Sorting by volume would put the
 * thing that always happens at the top of a screen whose entire job is to
 * show you the thing that does not.
 *
 * TWO VOCABULARIES, SIDE BY SIDE AND NOT MIXED. Our categories are a closed
 * list, chosen so things can be counted across every business. That makes
 * them useless for "tell me when anybody mentions the Bristol shop", which is
 * the question a marketing team has the week it opens. The watchlist is the
 * business's own words, counted the same way, against the same baseline.
 *
 * Charts follow the house rules: a single series gets no legend because the
 * card's title names it, a stack always gets one because identity would
 * otherwise be colour alone, and every axis starts at zero.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, count, delta, columns, stacked, loading, button, badge,
  form, field, input, toast, note, confirmDialog, dayLabel,
} from '/shared/ui.js';

const MOODS = [
  { key: 'happy', label: 'Happy', tone: 'good' },
  { key: 'neutral', label: 'Neutral', tone: 'flat' },
  { key: 'unhappy', label: 'Unhappy', tone: 'bad' },
  { key: 'unclear', label: 'Could not tell', tone: 'unknown' },
];

page(
  { portal: 'enterprise', title: 'Signals', subtitle: 'What is moving this week, and how far from normal.' },
  async ({ host, me }) => {
    const canWatch = me.permissions.includes('conversations.view');
    await draw();

    async function draw() {
      await loading(host, async () => {
        const [signals, watchlist] = await Promise.all([data.signals.list(), data.signals.watchlist()]);
        return { signals, watchlist };
      }, ({ signals, watchlist }) => {
        mount(host, [
          card(
            'Rising and falling',
            `Against the seven days before, ordered by distance from normal rather than by size. `
            + `Every row runs ${dayLabel(signals.days[0])} to ${dayLabel(signals.days.at(-1))}, left to right, `
            + `coloured by the mood that dominates it and grey where none does.`,
            el('ul.signals', signals.topics.map((topic) => signalRow(topic, signals.days))),
          ),

          card(
            'How the week felt, day by day',
            'Every message on the account this week, inbound and outbound.',
            stacked(signals.moodByDay, MOODS, { unit: 'messages' }),
          ),

          card(
            'Moments',
            'A spike with the explanation attached. An alarm with no cause is just a worse mood.',
            signals.moments.length
              ? el('ul.moments', signals.moments.map(momentRow))
              : el('p.hint', { style: 'margin:0' }, 'Nothing has spiked this week.'),
          ),

          card(
            'Your watchlist',
            'Your words, not our categories. Counted the same way, against the same baseline.',
            el('div', [
              watchlist.length
                ? el('ul.watchlist', watchlist.map(watchRow))
                : note('info', 'Nothing watched yet. Add a product name, a campaign tag, or a word you are worried about.'),
              canWatch ? watchForm() : null,
            ].filter(Boolean)),
          ),
        ]);
      });
    }

    /**
     * One rising topic.
     *
     * The sparkline is seven columns and no axis labels beyond the ends: at
     * this size the SHAPE is the message, and seven dates under seven columns
     * is a row of noise nobody reads.
     */
    function signalRow(topic, days) {
      /*
       * A rising topic that is mostly unhappy is a different object from a
       * rising topic that is mostly delighted, and the row says which without
       * making anybody read the mood breakdown.
       *
       * GREEN MEANS HAPPY, NOT "NOT ANGRY". The first version coloured
       * anything under 15% unhappy green, which drew oat milk — 20 neutral
       * against 19 happy — as a delight. Blue is the honest answer for a
       * topic people simply talk about.
       */
      const total = topic.mood ? Math.max(sum(topic.mood), 1) : 1;
      const unhappy = topic.mood ? topic.mood.unhappy / total : 0;
      const happy = topic.mood ? topic.mood.happy / total : 0;
      /*
       * THE BAR TAKES THE COLOUR OF THE MOOD THAT DOMINATES IT, and where
       * none does it is neutral — not accent.
       *
       * It used to fall back to the accent blue, which put a FOURTH hue on
       * a chart whose legend sits two inches below it listing three. Blue
       * means "you can press this" everywhere else in the product and means
       * nothing at all in a mood legend, so a row like Oat milk — 19 happy,
       * 20 neutral, 3 unhappy — was drawn in a colour the key could not
       * explain. Neutral grey is in the key, and is what a mix with no
       * majority actually is.
       */
      const tone = unhappy > 0.5 ? 'bad' : happy > 0.5 ? 'good' : 'flat';

      return el('li.signal', [
        el('div.signal-main', [
          el('div.signal-head', [
            el('strong', topic.label),
            delta(topic.count, topic.previous, { goodWhen: tone === 'good' ? 'up' : 'down' }),
          ]),
          el('div.signal-sub', [
            `${count(topic.count)} this week · ${count(topic.previous)} the week before`,
          ]),
          topic.mood
            ? el('div.signal-mood', MOODS.filter((m) => topic.mood[m.key] > 0).map((m) =>
                el('span.moodchip', [el(`span.meter-dot.${m.tone}`), `${m.label} ${topic.mood[m.key]}`])))
            : null,
        ].filter(Boolean)),
        /* No per-row axis: the card header states the week once. */
        el('div.signal-chart', columns(topic.spark, { days, tone, unit: 'mentions', axis: false })),
        el('div.signal-go', [
          topic.momentRefId
            ? el('a.btn-link', { href: `/app/moment.html?m=${topic.momentRefId}` }, 'Why →')
            : null,
          el('a.btn-link', { href: `/app/inbox.html?signal=${topic.key}` }, 'Read them →'),
        ].filter(Boolean)),
      ]);
    }

    function momentRow(moment) {
      return el('li', el(`a.moment.${moment.tone}`, { href: `/app/moment.html?m=${moment.refId}` }, [
        el('div.moment-head', [
          badge(moment.status === 'rising' ? 'Rising' : moment.status === 'cooling' ? 'Cooling' : 'Settled',
            moment.status === 'rising' ? (moment.tone === 'good' ? 'good' : 'bad') : null),
          el('strong', moment.title),
        ]),
        el('p', moment.line),
        el('span.moment-n', `${count(moment.count)} against a normal of ${count(moment.baseline)}`),
      ]));
    }

    function watchRow(row) {
      return el('li.watchrow', [
        el('span.watchterm', [el('span.watchquote', '“'), row.term, el('span.watchquote', '”')]),
        el('span.watchn', row.count === null
          /* A term added today has no history. Printing 0 would read as
           * "nobody has ever said this" rather than "we started looking an
           * hour ago", which are opposite facts. */
          ? el('span.hint', 'watching from today')
          : [el('strong', count(row.count)), ' ', delta(row.count, row.previous, { goodWhen: 'up' })]),
        el('span.watchwho', `${row.addedBy}`),
        canWatch
          ? button('Stop watching', () => stopWatching(row), 'quiet')
          : null,
      ].filter(Boolean));
    }

    function watchForm() {
      return form([
        el('div.row', { style: 'margin-top:14px' }, [
          input('term', { placeholder: 'A word, a tag, a product name', maxlength: 60, required: true, 'aria-label': 'Term to watch' }),
          el('button', { type: 'submit', text: 'Watch it' }),
        ]),
      ], async (values, formNode) => {
        try {
          const result = await data.signals.watch(values.term);
          toast(result.alreadyWatched ? `You already watch “${result.term}”.` : `Watching “${result.term}”.`);
          formNode.reset();
          void draw();
        } catch (error) {
          toast(error.message || 'That did not save.', 'bad');
        }
      });
    }

    async function stopWatching(row) {
      const ok = await confirmDialog({
        title: `Stop watching “${row.term}”?`,
        body: ['The counts stop here. What was already matched stays on the conversations it was found in.'],
        confirmText: 'Stop watching',
        cancelText: 'Keep watching',
      });
      if (!ok) return;
      try {
        await data.signals.unwatch(row.key);
        toast('Stopped.');
        void draw();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }
  },
);

const sum = (moods) => Object.values(moods).reduce((total, n) => total + n, 0);
