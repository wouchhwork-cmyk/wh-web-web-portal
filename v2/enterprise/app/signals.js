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
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE DELTA COLOUR ON THIS SCREEN ENCODES SENTIMENT, NOT DIRECTION.
 * IT IS DELIBERATE. DO NOT "FIX" IT.
 *
 * "Refunds ▼ −10%" is printed in GREEN and "Delivery and tracking ▲ +221%"
 * in RED, and both of those look wrong for about a second to anybody who
 * has read a stock ticker. They are right, and the reason is what this
 * screen is for: it ranks topics by how far they are from this business's
 * own normal, so the only useful question about a movement is WHETHER IT IS
 * GOOD NEWS — and for a topic that is mostly angry, fewer is good news.
 *
 * A direction-coloured delta would paint every rise the same colour,
 * which would make the screen say that more complaints and more praise are
 * the same event. They are not, and the ranking that puts them next to each
 * other is precisely what makes the difference worth drawing.
 *
 * Three guards keep it honest, and all three have to stay:
 *
 *   1. THE VERDICT COMES FROM THE MOOD, NOT FROM A CONSTANT. `signalRow`
 *      derives it from the mood that dominates the topic, which is the same
 *      thing the row's bar is coloured by — so the number and the bar beside
 *      it can never disagree. (The Dashboard prints the same five topics and
 *      had this wired to a flat `goodWhen: 'down'`, so "The Bristol opening,
 *      up 850%" was drawn in the colour of a fire. Same rule, both screens.)
 *   2. A TOPIC WITH NO DOMINANT MOOD GETS NO VERDICT. `goodWhen: null`
 *      prints the movement in the plain ink: it still says which way, it
 *      just stops claiming the direction is news.
 *   3. THE WORD IS ALWAYS THERE. `delta()` prints a signed percentage and an
 *      arrow, the mood chips under the title print the counts by name, and
 *      the section hint says the colour code out loud. A reader who sees no
 *      colour at all loses nothing but the glance.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { MOODS, moodTone } from '/shared/mood.js';
import {
  el, mount, panel, count, delta, columns, loading, button, badge,
  form, input, toast, note, confirmDialog, dayLabel, time,
} from '/shared/ui.js';

/**
 * HOW THE TYPED WORDS ARE READ, and why the screen asks.
 *
 * TWO WORDS ARE A QUESTION, NOT A TERM. “new packaging” can mean the phrase,
 * or both words anywhere in the same message, or either word on its own, and
 * those are three different watches with wildly different volumes. A product
 * that picks one silently either misses what the business asked for or buries
 * them in what they did not — and they cannot tell which, because nothing on
 * the screen ever said which reading it took.
 *
 * NARROWEST FIRST, AND NARROWEST BY DEFAULT. Of the two ways to be wrong,
 * catching too little is fixed by widening it; catching everything teaches
 * somebody to stop opening the screen, and that one is not fixed at all.
 *
 * ONE WORD IS NOT A QUESTION, so the chooser does not appear for one. A
 * question whose only honest answer is already selected is furniture.
 */
const MATCH_WORDS = {
  phrase: 'The exact phrase',
  all: 'All the words',
  any: 'Any of the words',
};

/** The reading, said back in the business's own typed words. */
function matchLine(match, words) {
  const q = (word) => `“${word}”`;
  if (match === 'phrase') return `${q(words.join(' '))} — those words together, in that order.`;
  if (match === 'all') return `${words.map(q).join(' and ')}, anywhere in the same message, in any order.`;
  return `${words.map(q).join(' or ')} — whichever of them turns up.`;
}


page(
  {
    portal: 'enterprise',
    title: 'Signals',
    eyebrow: ['This week', 'Against the seven days before'],
    subtitle: 'What is moving this week, and how far from normal.',
  },
  async ({ host, me }) => {
    const canWatch = me.permissions.includes('conversations.view');
    await draw();

    async function draw() {
      await loading(host, async () => {
        const [signals, watchlist] = await Promise.all([data.signals.list(), data.signals.watchlist()]);
        return { signals, watchlist };
      }, ({ signals, watchlist }) => {
        mount(host, [
          /* A LIST OF TOPICS IS A SECTION, NOT AN OBJECT. It was wrapped
           * in a card, which drew a box around seven rows that were
           * already separated by their own rules — a border around a
           * border. See `panel()` in ui.js for where the line is drawn. */
          panel(
            'Rising and falling',
            {
              note: `${signals.topics.length} ${signals.topics.length === 1 ? 'topic' : 'topics'}`,
              /* THE COLOUR CODE, SAID ON THE SCREEN RATHER THAN LEARNED.
               * The last sentence is the one that stops somebody "fixing"
               * a green fall: see the note at the head of this file. */
              hint: `Ordered by distance from normal rather than by size. `
                + `Every row runs ${dayLabel(signals.days[0])} to ${dayLabel(signals.days.at(-1))}, left to right, `
                + `coloured by the mood that dominates it and grey where none does. `
                + `The change is coloured by whether it is good news, not by which way it points — `
                + `fewer refunds is green.`,
            },
            el('ul.signals', signals.topics.map((topic) => signalRow(topic, signals.days))),
          ),

          panel(
            'Moments',
            {
              hint: 'A spike with the explanation attached. An alarm with no cause is just a worse mood. '
                + 'The colour says whether it is good news or bad; the word says which way it is going.',
            },
            signals.moments.length
              ? el('ul.moments', signals.moments.map(momentRow))
              : el('p.hint', { style: 'margin:0' }, 'Nothing has spiked this week.'),
          ),

          panel(
            'Your watchlist',
            { hint: 'Your words, not our categories. Counted the same way, against the same baseline.' },
            el('div', [
              watchlist.watching.length
                ? el('ul.watchlist', watchlist.watching.map(watchRow))
                : note('info', 'Nothing watched yet. Add a product name, a campaign tag, or a word you are worried about.'),
              canWatch ? watchForm() : null,
              /*
               * TWO ARCHIVES, NOT ONE, because the two say different things.
               * Paused is "I will want this back"; removed is "I am done
               * with it" — and a business that cannot tell its stopped
               * terms from its finished ones has one list with two meanings
               * in it.
               */
              watchlist.paused.length
                ? archive('paused', watchlist.paused,
                    'Nothing is being counted for these. What they counted while they ran is kept.')
                : null,
              watchlist.removed.length
                ? archive('removed', watchlist.removed,
                    'Off the list. Still here, because what a term found is worth more '
                    + 'than the row it sat in — and any of them can come back.')
                : null,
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
      /* The bar takes the colour of the mood that dominates it, and where
         none does it is neutral rather than accent. Both halves of that,
         and why, are in `shared/mood.js` — the dashboard prints these same
         five topics and has to reach the same verdict. */
      const tone = moodTone(topic.mood);

      return el('li.signal', [
        el('div.signal-main', [
          el('div.signal-head', [
            el('strong', topic.label),
            /* The bar's tone decides this too, so the number and the bar
             * beside it can never disagree: a topic nobody is happy or
             * unhappy about moves without a verdict attached. */
            delta(topic.count, topic.previous, {
              goodWhen: tone === 'good' ? 'up' : tone === 'bad' ? 'down' : null,
            }),
          ]),
          el('div.signal-sub', [
            `${count(topic.count)} this week · ${count(topic.previous)} the week before`,
          ]),
          topic.mood
            ? el('div.signal-mood', MOODS.filter((m) => topic.mood[m.key] > 0).map((m) =>
                el('span.moodchip', [el(`span.meter-dot.${m.tone}`), `${m.label} ${topic.mood[m.key]}`])))
            : null,
        ].filter(Boolean)),
        /*
         * No per-row axis: the card header states the week once.
         *
         * AND THE WEEK SITS NEXT TO THE SENTENCE IT DESCRIBES.
         *
         * `.signal-chart` is `justify-self: end`, which pinned 200px of bars
         * to the far end of a flexible track. Measured at 1440px: the row's
         * text ran out at x=620 and the week it describes started at x=1092 —
         * four hundred and seventy pixels of nothing between two things that
         * can only be read together. The leftover width is better spent
         * before the links at the end of the row, where there is nothing to
         * bridge, than in the middle of one.
         *
         * `start` is also what the stacked layout under 1100px already asks
         * for, so this agrees with the narrow case rather than fighting it.
         */
        el('div.signal-chart', { style: 'justify-self:start' },
          columns(topic.spark, { days, tone, unit: 'mentions', axis: false })),
        el('div.signal-go', [
          topic.momentRefId
            ? el('a.btn-link', { href: `/app/moment.html?m=${topic.momentRefId}` }, 'Why →')
            : null,
          el('a.btn-link', { href: `/app/inbox.html?signal=${topic.key}` }, 'Read them →'),
        ].filter(Boolean)),
      ]);
    }

    /**
     * One moment, as a card.
     *
     * TWO FACTS, AND ONLY ONE OF THEM HAD A WORD.
     *
     * A moment carries a NATURE — is this good news or bad — and a
     * DIRECTION — rising, cooling, settled. The card drew the nature as a
     * 3px coloured edge and the direction as a worded badge, and then toned
     * the badge only when the status happened to be `rising`. So a cooling
     * bad-news moment came out as a red edge beside a colourless chip: the
     * one piece of colour on the card had no word anywhere near it, which is
     * the exact failure the house rule exists to stop.
     *
     * The badge now takes the moment's nature in every state, so every mark
     * of colour on this card sits beside a word, and the edge and the chip
     * can no longer say different things. The card's hint names the
     * convention out loud: the colour is whether it is good news, the word
     * is which way it is going.
     */
    function momentRow(moment) {
      return el('li', el(`a.moment.${moment.tone}`, { href: `/app/moment.html?m=${moment.refId}` }, [
        el('div.moment-head', [
          badge(moment.status === 'rising' ? 'Rising' : moment.status === 'cooling' ? 'Cooling' : 'Settled',
            moment.tone === 'good' ? 'good' : moment.tone === 'bad' ? 'bad' : null),
          el('strong', moment.title),
        ]),
        el('p', moment.line),
        el('span.moment-n', `${count(moment.count)} against a normal of ${count(moment.baseline)}`),
      ]));
    }

    function watchRow(row) {
      return el('li.watchrow', [
        el('span.watchterm', [
          el('span.watchquote', '“'), row.term, el('span.watchquote', '”'),
          /* THE READING IS PART OF THE TERM. The same word watched two ways
           * is two rows counting two different things, and without this they
           * are the same row printed twice. */
          badge(MATCH_WORDS[row.match] ?? row.match),
        ]),
        el('span.watchn', row.count === null
          /*
           * A term added today has no history, and so does one resumed today.
           * Printing 0 would read as "nobody has ever said this" rather than
           * "we started looking an hour ago", which are opposite facts.
           */
          ? el('span.hint', row.lastCount === null
              ? 'watching from today'
              : `watching from today · last reached ${count(row.lastCount)}`)
          : [el('strong', count(row.count)), ' ', delta(row.count, row.previous, { goodWhen: 'up' })]),
        el('span.watchwho', `${row.addedBy}`),
        canWatch
          /* No confirmation: pausing destroys nothing and the row is one
           * click from coming back. Asking before a reversible thing is how
           * a product teaches people to click through its questions. */
          ? button('Pause', () => pause(row), 'quiet')
          : null,
      ].filter(Boolean));
    }

    /**
     * AN ARCHIVE, FOLDED AWAY. Paused and removed are the same shape.
     *
     * Neither is live work and neither belongs in the live list, but throwing
     * either out was worse: the old version deleted the row, and with it the
     * only record that the business ever watched the word, what it counted
     * while it ran, and who stopped it. Folded shut, an archive costs one
     * line; opened, it is the whole history.
     *
     * NATIVE DISCLOSURE, NOT A BUILT ONE. `details` is open and shut by
     * keyboard, announced as expandable, findable by the browser's own
     * in-page search even while closed, and survives the redraw without this
     * screen holding a flag for it.
     */
    function archive(kind, rows, why) {
      return el(`details.paused.arch-${kind}`, [
        el('summary', `${kind === 'paused' ? 'Paused' : 'Off the list'} (${rows.length})`),
        el('p.hint.paused-why', why),
        el('ul.watchlist.watchlist-paused', rows.map((row) => archiveRow(kind, row))),
      ]);
    }

    function archiveRow(kind, row) {
      const stoppedAt = kind === 'paused' ? row.pausedAt : row.removedAt;
      const stoppedBy = (kind === 'paused' ? row.pausedBy : row.removedBy) ?? 'somebody';

      return el('li', el('details.pausedterm', [
        el('summary', [
          el('span.watchterm', [
            el('span.watchquote', '“'), row.term, el('span.watchquote', '”'),
            badge(MATCH_WORDS[row.match] ?? row.match),
          ]),
          /*
           * DATED, NOT CALLED "THIS WEEK". The count froze when the term did,
           * so presenting it the way a live row presents its number would be
           * the screen asserting something it stopped being able to know.
           */
          el('span.hint.pausedlast', row.count === null
            ? 'never counted'
            : [`last counted ${count(row.count)} in the week to `, time(row.lastCountedAt)]),
        ]),
        el('div.pausedbody', [
          el('p', ['Added by ', el('strong', row.addedBy), ' ', time(row.addedAt), '.']),
          el('p', [
            kind === 'paused' ? 'Paused by ' : 'Taken off the list by ',
            el('strong', stoppedBy), ' ', time(stoppedAt),
            '. Nothing has been counted for it since.',
          ]),
          row.count === null
            ? null
            : el('p', [
                'In that last week it reached ', el('strong', count(row.count)),
                row.previous === null ? '.' : `, against ${count(row.previous)} the week before.`,
              ]),
          el('div.pausedacts', [
            button(kind === 'paused' ? 'Resume' : 'Watch it again', () => resume(row)),
            /* Removing is a move, not a deletion — so it is offered only
             * where there is somewhere to move to. */
            kind === 'paused' ? button('Take off the list', () => remove(row), 'quiet') : null,
          ].filter(Boolean)),
        ].filter(Boolean)),
      ]));
    }

    /**
     * ADD A TERM, AND SAY HOW IT SHOULD BE READ.
     *
     * THE CHOOSER IS REDRAWN ON EVERY KEYSTROKE AND THE INPUT IS NOT. A form
     * rebuilt under a typing cursor loses the caret, and the caret is where
     * the person is looking — so the preview owns one node of its own and
     * nothing else on this card is touched until something is saved.
     */
    function watchForm() {
      const box = el('div.watchpreview');
      const term = input('term', {
        placeholder: 'A word, a tag, a product name',
        maxlength: 60, required: true, autocomplete: 'off',
        'aria-label': 'Term to watch',
      });

      /* The reading the person last chose, kept across keystrokes. Snapping
       * back to the default every time they typed another letter would undo
       * a decision they had already made. */
      let chosen = 'phrase';
      /*
       * TYPING OUTRUNS THE ROUND TRIP, so answers can land out of order. The
       * token means a slow answer for "new pack" cannot paint itself over a
       * fast one for "new packaging" — the preview would then describe a
       * term that is no longer in the box.
       */
      let seq = 0;
      let timer = null;

      async function refresh() {
        const mine = ++seq;
        const result = await data.signals.preview(term.value);
        if (mine !== seq) return;
        box.replaceChildren(...previewNodes(result));
      }

      function previewNodes(result) {
        if (!result.words.length) return [];
        if (result.problem) return [el('p.hint.watchproblem', result.problem)];

        const already = (match) => result.watching.some((row) => row.term === result.term
          && row.match === match && row.state === 'watching');

        /* One word reads the same all three ways. Nothing to ask. */
        if (result.words.length === 1) {
          const one = result.options[0];
          return [el('p.watchest', already('phrase')
            ? [`You already watch “${result.term}”.`]
            : [`About `, el('strong', count(one.count)), ` a week match “${result.term}”.`])];
        }

        if (!result.options.some((option) => option.match === chosen)) chosen = 'phrase';

        return [
          el('p.watchask', `How should “${result.term}” be read?`),
          el('ul.watchmatch', result.options.map((option) => {
            const id = `m-${option.match}`;
            const pick = el('input', {
              type: 'radio', name: 'match', id, value: option.match,
              checked: option.match === chosen,
              onchange: () => { chosen = option.match; void refresh(); },
            });
            return el(`li${already(option.match) ? '.taken' : ''}`, [
              pick,
              el('label', { for: id }, [
                el('span.watchmatch-h', MATCH_WORDS[option.match]),
                el('span.watchmatch-l', matchLine(option.match, result.words)),
              ]),
              /* The number is the whole reason this is a choice rather than
               * a setting: three readings of two words differ by an order of
               * magnitude, and nobody can guess by how much. */
              el('span.watchmatch-n', already(option.match)
                ? 'already watched'
                : [el('strong', count(option.count)), ' a week']),
            ]);
          })),
        ];
      }

      const node = form([
        el('div.row.narrow', { style: 'margin-top:14px' }, [
          term,
          el('button', { type: 'submit', text: 'Watch it' }),
        ]),
        box,
      ], async (values) => {
        try {
          const result = await data.signals.watch(values.term, { match: chosen });
          toast(result.alreadyWatched
            ? `You already watch “${result.term}”, read that way.`
            : result.resumed
              ? `Watching “${result.term}” again. Nothing was counted while it was paused.`
              : `Watching “${result.term}”.`);
          void draw();
        } catch (error) {
          toast(error.message || 'That did not save.', 'bad');
        }
      });

      /* Debounced, because the answer is worth one round trip per pause in
       * typing and not one per letter. */
      term.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => { void refresh(); }, 200);
      });

      return node;
    }

    async function pause(row) {
      try {
        await data.signals.pause(row.key);
        toast(`Paused “${row.term}”. It is in the paused list, with what it counted.`);
        void draw();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }

    async function resume(row) {
      try {
        await data.signals.resume(row.key);
        toast(`Watching “${row.term}” again. Nothing was counted while it was off.`);
        void draw();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }

    /**
     * It still asks, and what it asks about has changed.
     *
     * The question used to be "destroy this?" and the honest answer to the
     * new one is smaller: it moves out of the list of things waiting to come
     * back and into the list of things that are done. Saying "for good" when
     * nothing is lost would be the dialog lying to make itself sound
     * important, which is how people learn to click through dialogs.
     */
    async function remove(row) {
      const ok = await confirmDialog({
        title: `Take “${row.term}” off the list?`,
        body: [
          'It stops being something you are waiting to resume.',
          'Nothing is lost: it keeps what it counted and who added it, it stays readable '
          + 'under "Off the list", and you can put it back to work from there.',
        ],
        confirmText: 'Take it off',
        cancelText: 'Keep it paused',
        tone: '',
      });
      if (!ok) return;
      try {
        await data.signals.remove(row.key);
        toast(`“${row.term}” is off the list. It is still readable under "Off the list".`);
        void draw();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }
  },
);

