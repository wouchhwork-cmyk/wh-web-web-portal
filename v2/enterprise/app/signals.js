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
import { icon } from '/shared/icons.js';
import { openDetail, historyTrail } from '/shared/gallery.js';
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


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  THE LIST IS A SETTING. THE NUMBERS ARE THE SCREEN.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * The watchlist used to be the third panel of this page, and everything you
 * could DO to it was in there with it: a bare text box and a "Watch it"
 * button hanging under the last row, then two folded archives under that.
 * So the bottom third of a screen about what is moving this week was a form,
 * and the form had no heading, no frame and nothing above it saying what it
 * was for — it read as something left behind rather than something offered.
 *
 * The split that fixes it is the one the product already makes everywhere
 * else: WHAT IS TRUE goes on the page, WHAT YOU CHANGE goes in a layer you
 * open. The page keeps the four live terms and their counts, because a term
 * the business asked to be told about is a signal and belongs beside ours.
 * Adding, pausing, resuming, retiring and the two archives are configuration
 * and live behind one control in the masthead.
 *
 * MANUAL, BECAUSE THE OTHER TWO PANELS ARE NOT. "Rising and falling" and
 * "Moments" are what the product found on its own; this list is the words a
 * person typed in. The button names that difference, which is also the only
 * reason somebody would look for it.
 *
 * Declared out here because `page()` takes its masthead actions before there
 * is a `me` to gate them with, and reached through a reassignable binding —
 * the same shape the inbox uses for its pause toggle.
 */
let openManual = () => toast('Signals is still loading.', 'warn');
const manualButton = button('Configure manual signals', () => openManual(), 'quiet.btn-ico');
manualButton.prepend(icon('settings', { size: 15 }));

page(
  {
    portal: 'enterprise',
    title: 'Signals',
    eyebrow: ['This week', 'Against the seven days before'],
    subtitle: 'What is moving this week, and how far from normal.',
    actions: [manualButton],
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

          /*
           * THE READING, AND ONLY THE READING. No form, no archives, no
           * per-row control: four numbers the business asked for, set
           * beside the ones we found, which is what makes them worth being
           * on this screen at all. Everything that CHANGES the list is one
           * press away in the masthead and says so here.
           */
          panel(
            'Your watchlist',
            {
              note: `${watchlist.watching.length} ${watchlist.watching.length === 1 ? 'word' : 'words'}`,
              hint: 'Your words, not our categories. Counted the same way, against the same baseline. '
                + 'Add, pause or retire them under Configure manual signals.',
            },
            watchlist.watching.length
              ? el('ul.watchlist', watchlist.watching.map(watchReading))
              : note('info', [
                  'Nothing watched yet. ',
                  button('Add the first word', () => openManual(), 'link'),
                  ' — a product name, a campaign tag, or a word you are worried about.',
                ]),
          ),
        ]);
      });
    }

    /*
     * ═════════════════════════════════════════════════════════════════════
     *  THE DRAWER — the whole list, and everything you can do to it.
     * ═════════════════════════════════════════════════════════════════════
     *
     * It reloads in place on every change rather than closing: somebody
     * pausing three terms in a row should not have to reopen the drawer
     * twice, and the page behind it is redrawn at the same time so its
     * reading never disagrees with the list that produced it.
     */
    openManual = () => {
      openDetail({
        side: true,
        label: 'Manual signals',
        load: () => data.signals.watchlist(),
        bar: () => el('div.wlbar', [
          el('strong', 'Manual signals'),
          button('History', () => showWatchHistory(), 'quiet.sm'),
        ]),
        render: (list, close, again) => {
          /* Every control in here redraws the drawer AND the page under it:
             the page's reading is derived from this list, and a reading
             that lags the thing it reads from is worse than no reading. */
          const after = async () => { await again(); void draw(); };
          const adder = el('div.wladd');
          let open = false;

          return el('div.wlwrap', [
            el('div.wlintro', [
              el('h2', 'Your watchlist'),
              el('p.hint',
                'Words this business asked to be counted, against the same baseline as '
                + 'everything else on the screen behind this.'),
              canWatch
                ? el('div.wlacts', [
                    (() => {
                      /* THE WAY IN IS AT THE TOP, where somebody who opened
                         this to add a word is already looking. Underneath
                         the list it was found by scrolling past everything
                         they did not come here for. */
                      const add = button('Add a word', () => {
                        open = !open;
                        add.setAttribute('aria-expanded', String(open));
                        add.textContent = open ? 'Cancel' : 'Add a word';
                        adder.replaceChildren(...(open ? [watchForm(after)] : []));
                        if (open) adder.querySelector('input')?.focus();
                      });
                      add.setAttribute('aria-expanded', 'false');
                      return add;
                    })(),
                  ])
                : note('info', 'You can read this list but not change it.'),
            ].filter(Boolean)),
            adder,
            /*
             * THREE SECTIONS, AND THE MIDDLE ONE IS THE POINT.
             *
             * Paused is "I will want this back"; off the list is "I am done
             * with it". A business that cannot tell its stopped words from
             * its finished ones has one list with two meanings in it, and
             * the only time anybody needs the difference is the month they
             * are asking why a word stopped being counted.
             *
             * NOT "COMPLETED", which was the obvious third word and is
             * wrong: a watched word is never finished, it is retired. The
             * product has said "off the list" on this screen, in its
             * dialogs and in its audit lines for as long as the state has
             * existed, and a fourth name for it here would be a vocabulary
             * nobody else uses.
             */
            section('Watching', list.watching, {
              empty: 'Nothing is being counted for this business\u2019s own words yet.',
              row: (row) => watchRow(row, after),
            }),
            section('Paused', list.paused, {
              empty: 'Nothing is paused.',
              why: 'Nothing is being counted for these. What they counted while they ran is kept.',
              row: (row) => archiveRow('paused', row, after),
            }),
            section('Off the list', list.removed, {
              empty: 'Nothing has been taken off the list.',
              why: 'Still here, because what a word found is worth more than the row it sat in '
                + '\u2014 and any of them can come back.',
              row: (row) => archiveRow('removed', row, after),
            }),
          ].filter(Boolean));
        },
      });
    };

    /** One section of the drawer: a heading, a count, a reason, a list. */
    function section(title, rows, { empty, why = null, row }) {
      return el('section.wlsec', [
        el('div.wlsec-h', [
          el('h3', title),
          el('span.wlsec-n', String(rows.length)),
        ]),
        why && rows.length ? el('p.hint.wlsec-why', why) : null,
        rows.length
          ? el('ul.watchlist', rows.map(row))
          : el('p.hint.wlsec-empty', empty),
      ].filter(Boolean));
    }

    /**
     * THE PAST OF THE LIST, NOT OF ONE WORD.
     *
     * "Why is this not being counted any more" is a question about a
     * sequence, and a row has one slot per kind of fact — who added it, who
     * stopped it — so the sequence was the one thing it could not hold. The
     * audit log has these events mixed in with everything else the account
     * has ever done, which answers a different question.
     */
    async function showWatchHistory() {
      let trail;
      try {
        trail = await data.signals.history();
      } catch (error) {
        toast(error.message || 'That could not be opened.', 'bad');
        return;
      }
      await confirmDialog({
        title: 'What has happened to this list',
        body: [historyTrail(trail.items)],
        confirmText: 'Close',
        cancelText: '',
        tone: '',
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

    /*
     * THE TERM, AS A NUMBER ON THE PAGE.
     *
     * No control on it. It is here for the same reason the five topics
     * above it are here — something moved — and the only honest thing to
     * do with a row on this screen is read it. The one place anything
     * changes is the drawer, so there is exactly one of each control in
     * the product rather than two that have to be kept in step.
     */
    function watchReading(row) {
      return el('li.watchrow.watchrow-read', [
        el('span.watchterm', [
          el('span.watchquote', '\u201c'), row.term, el('span.watchquote', '\u201d'),
          /* THE READING IS PART OF THE TERM. The same word watched two ways
           * is two rows counting two different things, and without this they
           * are the same row printed twice. */
          badge(MATCH_WORDS[row.match] ?? row.match),
        ]),
        el('span.watchn', watchCount(row)),
      ]);
    }

    /*
     * A term added today has no history, and so does one resumed today.
     * Printing 0 would read as "nobody has ever said this" rather than "we
     * started looking an hour ago", which are opposite facts.
     */
    function watchCount(row) {
      if (row.count !== null) {
        return [el('strong', count(row.count)), ' ', delta(row.count, row.previous, { goodWhen: 'up' })];
      }
      return el('span.hint', row.lastCount === null
        ? 'watching from today'
        : `watching from today \u00b7 last reached ${count(row.lastCount)}`);
    }

    /** The same row in the drawer, where it can be stopped. */
    function watchRow(row, after) {
      return el('li.watchrow', [
        el('span.watchterm', [
          el('span.watchquote', '\u201c'), row.term, el('span.watchquote', '\u201d'),
          badge(MATCH_WORDS[row.match] ?? row.match),
        ]),
        el('span.watchn', watchCount(row)),
        el('span.watchwho', `${row.addedBy}`),
        canWatch
          /* No confirmation: pausing destroys nothing and the row is one
           * click from coming back. Asking before a reversible thing is how
           * a product teaches people to click through its questions. */
          ? button('Pause', () => pause(row, after), 'quiet.sm')
          : null,
      ].filter(Boolean));
    }

    /**
     * A STOPPED TERM, ON ONE LINE, WITH WHAT CAN BE DONE TO IT.
     *
     * Both archives used to be a `<details>` holding a list of `<details>`,
     * so reading when a word was paused took two presses and the actions
     * were behind both of them. That was the right shape when this lived at
     * the bottom of a busy page and had to fold away to nothing. In a
     * drawer that exists for exactly this, a fold is a thing between
     * somebody and what they opened it for.
     *
     * DATED, NOT CALLED "THIS WEEK". The count froze when the term did, so
     * presenting it the way a live row presents its number would be the
     * screen asserting something it stopped being able to know.
     */
    function archiveRow(kind, row, after) {
      const stoppedAt = kind === 'paused' ? row.pausedAt : row.removedAt;
      const stoppedBy = (kind === 'paused' ? row.pausedBy : row.removedBy) ?? 'somebody';

      return el('li.watchrow.watchrow-off', [
        el('span.watchterm', [
          el('span.watchquote', '\u201c'), row.term, el('span.watchquote', '\u201d'),
          badge(MATCH_WORDS[row.match] ?? row.match),
        ]),
        el('span.watchn', row.count === null
          ? el('span.hint', 'never counted')
          : el('span.hint', [`last counted ${count(row.count)} in the week to `, time(row.lastCountedAt)])),
        el('span.watchwho.watchwho-when', [
          'Added by ', el('strong', row.addedBy), ' ', time(row.addedAt),
          kind === 'paused' ? ' \u00b7 paused by ' : ' \u00b7 taken off by ',
          el('strong', stoppedBy), ' ', time(stoppedAt),
        ]),
        canWatch
          ? el('span.watchacts', [
              button(kind === 'paused' ? 'Resume' : 'Watch it again', () => resume(row, after), 'quiet.sm'),
              /* Retiring is a move, not a deletion \u2014 so it is offered only
                 where there is somewhere to move to. */
              kind === 'paused' ? button('Take off the list', () => remove(row, after), 'ghost.sm') : null,
            ].filter(Boolean))
          : null,
      ].filter(Boolean));
    }

    /**
     * ADD A TERM, AND SAY HOW IT SHOULD BE READ.
     *
     * THE CHOOSER IS REDRAWN ON EVERY KEYSTROKE AND THE INPUT IS NOT. A form
     * rebuilt under a typing cursor loses the caret, and the caret is where
     * the person is looking — so the preview owns one node of its own and
     * nothing else on this card is touched until something is saved.
     */
    function watchForm(after) {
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
          await after();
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

    async function pause(row, after) {
      try {
        await data.signals.pause(row.key);
        toast(`Paused “${row.term}”. It is in the paused list, with what it counted.`);
        await after();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }

    async function resume(row, after) {
      try {
        await data.signals.resume(row.key);
        toast(`Watching “${row.term}” again. Nothing was counted while it was off.`);
        await after();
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
    async function remove(row, after) {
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
        await after();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }
  },
);

