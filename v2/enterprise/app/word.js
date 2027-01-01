/**
 * A WATCHED WORD, AS A PAGE — the other half of the list on Signals.
 *
 * ═══════════════════════════════════════════════════════════════════════
 *  WHY THIS IS NOT `moment.js` WITH A DIFFERENT ROW BEHIND IT.
 * ═══════════════════════════════════════════════════════════════════════
 *
 * The two screens look alike on purpose — one list sends you to both, and
 * somebody arriving from a row should recognise where they landed. They are
 * not the same object underneath and the page must not pretend they are.
 *
 * A MOMENT IS A CLAIM THE PRODUCT MADE. It found a spike, decided it was
 * worth raising, and attached an explanation: who drove it, what they said,
 * the post it hangs off, and a case file for what was done about it. Every
 * one of those sections exists because the Eye had a finding to put in it.
 *
 * A WORD IS AN INSTRUCTION SOMEBODY GAVE. It is counted because a person
 * typed it, and the only things it honestly knows are how often it was
 * said, when we were listening, and who changed that. It has no drivers,
 * no mood, no post and no verdict — not "none yet", but no such field.
 *
 * SO THIS PAGE IS SHORTER, AND THAT IS THE HONEST SHAPE. The alternative
 * was to draw the moment page's ten sections and leave five of them empty,
 * which reads as a page that failed to load rather than as a smaller thing.
 * A heading over nothing is the product putting its own plumbing on the
 * customer's screen.
 *
 * THE FLAT LINE IS AN ANSWER HERE AND WOULD BE A BUG ON A MOMENT. Nobody
 * raised this word; somebody asked for it. "Thirty-one mentions a week,
 * every week, for a year" is exactly what a person who typed `refund` wants
 * to know, and a moment that said the same would never have been raised.
 */
import { page, param } from '/shared/page.js';
import { setTitle } from '/shared/shell.js';
import { data } from '/shared/data/index.js';
import { historyTrail } from '/shared/gallery.js';
import {
  el, mount, panel, count, delta, columns, loading, badge, time, note,
  emptyState, fig, figures, rangeControl, windowLabel, rangeDay,
} from '/shared/ui.js';

/** The same words the watchlist drawer uses, so one term reads one way. */
const MATCH_WORDS = {
  phrase: 'The exact phrase',
  all: 'All the words',
  any: 'Any of the words',
};

page({ portal: 'enterprise', title: 'A watched word', subtitle: null }, async ({ host }) => {
  const key = param('w');
  if (!key) {
    /* Same shape as a moment landed on cold: not an error, because arriving
     * here without a word is not a thing that went wrong. */
    mount(host, emptyState({
      mark: 'wh-signal',
      title: 'No word opened yet',
      body: 'A watched word is a term somebody here asked to be counted — how often it '
        + 'has been said, and who started or stopped the counting. Signals lists them.',
      action: el('a.btn.quiet', { href: '/app/signals.html' }, 'Go to Signals'),
    }));
    return;
  }

  /* The chart's own window, held outside the draw so changing the range
     does not reload the rest of the page — the same split the Signals
     chart makes, and for the same reason. */
  const chartView = { range: 'week', from: null, to: null };

  await loading(host, () => data.signals.word(key), (word) => {
    setTitle(`\u201c${word.term}\u201d`);

    const lift = word.baseline > 0
      ? Math.round((word.count / word.baseline) * 10) / 10
      : null;

    /* ── the chart, which ranges ──────────────────────────────────────── */
    const chartBody = el('div.wlchart');
    const chartNote = el('span');
    const loadChart = () => loading(chartBody, () => data.signals.watchSeries({
      range: chartView.range,
      from: chartView.range === 'custom' ? chartView.from : null,
      to: chartView.range === 'custom' ? chartView.to : null,
    }), (read) => {
      chartNote.textContent = windowLabel(read.from, read.to);
      const line = read.series.find((s) => s.key === key);
      if (!line) {
        mount(chartBody, note('info',
          `\u201c${word.term}\u201d was not being counted in this stretch.`));
        return;
      }
      mount(chartBody, columns(line.points, {
        days: read.buckets,
        tone: 'accent',
        unit: read.grain === 'week' ? 'mentions a week' : 'mentions a day',
      }));
    }, { skeleton: 4 });

    const { node: rangeset } = rangeControl({
      view: chartView,
      onChange: () => void loadChart(),
      label: 'How far back the count goes',
    });

    mount(host, [
      el('p.backlink', el('a', { href: '/app/signals.html' }, '\u2190 Signals')),

      /*
       * THE HEAD SAYS WHOSE IDEA THIS WAS, in the same slot a moment says
       * whether it is still rising. The two pages are read from one list
       * and the tag is the only thing that says which kind of thing you
       * opened — see `spotted` / `watched` in chip-meanings.js.
       */
      el('div.momenthead', [
        el('div.momenthead-top', [
          badge('Watched'),
          badge(word.state === 'watching' ? 'Counting now'
            : word.state === 'paused' ? 'Paused'
            : 'Off the list',
          word.state === 'watching' ? 'good' : null),
          el('span.hint', ['Added ', time(word.startedAt), ` by ${word.addedBy}`]),
        ]),
        /*
         * NO SECOND HEADLINE. The masthead already prints the term, via
         * `setTitle`, at 30px. Restating it here put the same string on the
         * page twice within 220px, the second time at 20px — SMALLER than
         * every section heading below it, which inverts the hierarchy on a
         * page that exists to be skimmed. The card carries what the
         * masthead cannot: whose word it is, whether it is still being
         * counted, and what it matches on.
         */
        el('p', [
          MATCH_WORDS[word.match] ?? word.match,
          word.stoppedAt
            ? [
                ' \u00b7 ',
                word.state === 'paused' ? 'Paused ' : 'Taken off the list ',
                time(word.stoppedAt),
                word.stoppedBy ? ` by ${word.stoppedBy}` : '',
                '. Nothing has been counted since.',
              ]
            : '. Counting every mention, story tag, comment and message.',
        ].flat()),
      ]),

      /*
       * TWO FIGURES, NOT THREE. A moment's third is the reach behind it —
       * the combined following of the accounts driving it, which is the
       * number that decides whether a spike is big or just loud. A word has
       * no drivers, so there is no such number, and inventing one from the
       * accounts that happened to say it would be a different claim wearing
       * the same label.
       */
      figures([
        fig({
          n: count(word.count ?? 0),
          k: word.window === 'final' ? 'in its last week counted' : 'in seven days',
          d: word.window === 'final'
            ? `Frozen where the counting stopped, ${rangeDay(word.days.at(-1))}.`
            : null,
        }),
        fig({
          n: lift ? `${lift}\u00d7` : '\u2014',
          k: 'the week before',
          d: word.baseline === null
            ? 'No earlier week to compare against yet.'
            : `It was ${count(word.baseline)} then.`,
        }),
      ]),

      panel(
        'How often it was said',
        {
          note: chartNote,
          hint: 'Every stretch this word was being counted in. Where the line stops, '
            + 'the counting stopped \u2014 a gap is nobody listening, not nobody talking.',
          action: rangeset,
        },
        chartBody,
      ),

      /*
       * THE WAY THROUGH TO WHAT SAID IT, as a section rather than a link in
       * the chrome: on a page this is the obvious next question and there is
       * room to say what the answer will and will not contain.
       */
      panel('Who said it', null, el('div.wordgo', [
        el('p', ['The inbox holds direct messages and story tags. A word is counted '
          + 'wherever it appears, so the list there will usually be shorter than the '
          + 'count above \u2014 that is a difference in what is held, not a disagreement.']),
        el('a.btn.quiet', {
          href: `/app/inbox.html?lane=all&q=${encodeURIComponent(word.term)}`,
        }, `Find \u201c${word.term}\u201d in the inbox`),
      ])),

      panel(
        'What was done to it',
        'Who started the counting, who stopped it, and when. Newest first.',
        word.history.length
          ? historyTrail(word.history)
          : el('p.hint', { style: 'margin:0' }, 'Nothing has been done to it since it was added.'),
      ),
    ]);

    void loadChart();
  });
});
