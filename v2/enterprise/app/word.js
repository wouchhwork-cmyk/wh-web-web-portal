/**
 * A WATCHED WORD, AS A PAGE — the other half of the list on Signals.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 *  THIS IS moment.html WITH ONE CHIP CHANGED, AND THE ARGUMENT THAT IT IS
 *  NOT WAS WRONG.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * The note that used to stand here was a careful case for keeping the two
 * pages different shapes, and the shape of it is worth keeping because the
 * mistake in it is a good one:
 *
 *     "A MOMENT IS A CLAIM THE PRODUCT MADE… A WORD IS AN INSTRUCTION
 *      SOMEBODY GAVE. It is counted because a person typed it, and the only
 *      things it honestly knows are how often it was said, when we were
 *      listening, and who changed that. It has no drivers, no mood, no post
 *      and no verdict — not 'none yet', but no such field. SO THIS PAGE IS
 *      SHORTER, AND THAT IS THE HONEST SHAPE."
 *
 * Every step of that is sound reasoning from a false premise. "No such
 * field" was a fact about OUR FIXTURES, not about a watched word. A word is
 * counted wherever it appears, and the things that say it are mentions,
 * story tags and messages — which have moods, which come from accounts with
 * followings, and which somebody has to pick up. The missing sections were a
 * gap in what we measured, and the page had been built to justify the gap.
 *
 * Which is the two-clocks failure written small: a product surface shaped
 * around one of our own constraints and presented as a property of the
 * customer's thing. Somebody watching "refund" wants exactly what somebody
 * reading a spike wants — how it sounded, who is saying it, what they said,
 * what is being done about it, and the interactions themselves so they can
 * do something about it. One list on Signals sends people to both pages.
 *
 * So the sections come out of `shared/finding.js` and there is one of each.
 * What stays here is what is genuinely about a WORD: the words on its chips,
 * what it matches on, that counting can be started and stopped, and who did
 * that.
 *
 * THE FLAT LINE IS STILL AN ANSWER HERE AND WOULD STILL BE A BUG ON A
 * MOMENT. Nobody raised this word; somebody asked for it. "Thirty-one a
 * week, every week, for a year" is exactly what a person who typed `refund`
 * wants to know, and a moment that said the same would never have been
 * raised.
 */
import { page, param } from '/shared/page.js';
import { setTitle } from '/shared/shell.js';
import { data } from '/shared/data/index.js';
import { historyTrail, partnerTags } from '/shared/gallery.js';
import {
  findingHead, findingFigures, findingChart, madeOf, caseFilePanel,
  driversPanel, placesPanel, interactionsPanel, tileBuilders, workStrip,
} from '/shared/finding.js';
import {
  el, mount, panel, count, loading, note, time,
  emptyState, rangeControl, windowLabel, rangeDay,
} from '/shared/ui.js';

/** The same words the watchlist drawer uses, so one term reads one way. */
const MATCH_WORDS = {
  phrase: 'The exact phrase',
  all: 'All the words',
  any: 'Any of the words',
};

const STATE_WORDS = {
  watching: 'Counting now',
  paused: 'Paused',
  removed: 'Off the list',
};

page({ portal: 'enterprise', title: 'A watched word', subtitle: null }, async ({ host, me }) => {
  const key = param('w');
  if (!key) {
    /* Same shape as a moment landed on cold: not an error, because arriving
     * here without a word is not a thing that went wrong. */
    mount(host, emptyState({
      mark: 'wh-signal',
      title: 'No word opened yet',
      body: 'A watched word is a term somebody here asked to be counted — how often it '
        + 'has been said, how it sounded, and who started or stopped the counting. '
        + 'Signals lists them.',
      action: el('a.btn.quiet', { href: '/app/signals.html' }, 'Go to Signals'),
    }));
    return;
  }

  /* The chart's own window, held outside the draw so changing the range does
     not reload the rest of the page — the same split the moment page makes,
     and for the same reason. */
  const chartView = { range: 'week', from: null, to: null };

  const canAssign = me.permissions.includes('conversations.assign');
  const canReply = me.permissions.includes('conversations.reply');
  const canHandle = canReply || canAssign;

  const [people, filterSet] = await Promise.all([
    data.team.employees({}), data.interactions.filters(),
  ]);

  const picked = new Set();
  const view = { filters: [], open: false };
  let strip = null;

  await draw();

  async function draw() {
    await loading(host, async () => {
      const [word, starred, tags] = await Promise.all([
        /* WITH THE NARROWING STILL ON. A redraw after somebody hands a card
           over must not quietly widen the list they were working through. */
        data.signals.word(key, { filters: view.filters }),
        data.starred.keys(), partnerTags(me),
      ]);
      return { word, starred: new Set(starred), tags };
    }, ({ word, starred, tags }) => {
      setTitle(`\u201c${word.term}\u201d`);

      strip = workStrip({
        picked, people: people.items, canAssign, canHandle, onDone: () => draw(),
      });
      picked.onChange = () => strip?.redraw();

      const tile = tileBuilders({
        /* The whole person, not the ref — `canPartner` reads the features
           and the permissions off it. See the note in `tileBuilders`. */
        me,
        starred,
        tags,
        people: people.items,
        canReply,
        canAssign,
        canHandle,
        filterSet,
        picked,
        reload: () => draw(),
      });

      mount(host, [
        el('p.backlink', el('a', { href: '/app/signals.html' }, '\u2190 Signals')),

        findingHead({
          kind: 'watched',
          /* No verdict colour on a word's rail. The state chip says whether
             it is still being counted, which is a fact about the WATCH and
             not about how the week went — the mood meter under the chart is
             where the verdict lives, the same as on a moment. */
          tone: null,
          statusLabel: STATE_WORDS[word.state] ?? 'Off the list',
          statusTone: word.state === 'watching' ? 'good' : null,
          since: 'Added',
          startedAt: word.startedAt,
          by: word.addedBy,
          line: [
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
          ].flat(),
        }),

        /*
         * THREE FIGURES, NOT TWO.
         *
         * The third used to be left off, on the argument that "a word has no
         * drivers, so there is no such number". It has drivers, and leaving
         * the figure off meant the one list on Signals sorted by count ×
         * estimated reach while one of its two destination pages refused to
         * print half the sort key — so a reader could not check the order
         * they were looking at.
         */
        findingFigures(word, {
          countLabel: word.window === 'final' ? 'in its last week counted' : 'in seven days',
          countDetail: word.window === 'final'
            ? `Frozen where the counting stopped, ${rangeDay(word.days.at(-1))}.`
            : null,
          liftLabel: 'the week before',
          liftDetail: word.baseline === null
            ? 'No earlier week to compare against yet.'
            : `It was ${count(word.baseline)} then.`,
        }),

        madeOf(word),

        chartPanel(word),

        caseFilePanel({ ...word, name: word.term }, {
          noun: 'word',
          act: (what) => data.signals.wordAct(key, what),
          close: (worked) => data.signals.wordClose(key, { worked }),
          redraw: draw,
        }),

        driversPanel(word),
        placesPanel(word),

        interactionsPanel(word, {
          me: me.employeeRefId,
          view,
          refilter: (filters) => data.signals.word(key, { filters }),
          filterSet,
          strip,
          tile,
          madeLine: 'Everything we hold that said it, as the cards it wears on every other '
            + 'screen. Narrow it by mood, by what it is, or down to what is still on '
            + 'nobody \u2014 and hand any of it over without leaving the page.',
          emptyLine: null,
          /*
           * A STOPPED WORD'S INTERACTIONS ARE NOT HERE AND THE PAGE SAYS WHY.
           *
           * Its counts, its mood and its reach are frozen at the stop and are
           * a record; the interactions themselves were weeks or months ago.
           * Borrowing a handful of this week's conversations to fill three
           * grids would put things in front of somebody that were never
           * counted under this word, on a page whose whole claim is that it
           * shows what was.
           */
          emptyBody: word.state === 'watching'
            ? 'Nothing that said it is held here. The count above is what was measured; '
              + 'what arrives in the inbox and the grids is a subset of it.'
            : 'The counting stopped, and what was said then is no longer held — only the '
              + 'counts are. The figures above are the record of its last week.',
        }),

        /*
         * THE ONE SECTION THAT IS A WORD'S ALONE, and the mirror of the
         * moment page's "post it hangs off". Counting a word can be started
         * and stopped by a person; the Eye's own topics cannot, so a moment
         * has nothing to put here. Named for the WATCH rather than the word,
         * so it is not read as a second case file — what was done about what
         * it found is the panel above.
         */
        panel(
          'What was done to the watch',
          'Who started the counting, who stopped it, and when. Newest first.',
          word.history.length
            ? historyTrail(word.history)
            : el('p.hint', 'Nothing has been done to it since it was added.'),
        ),
      ].filter(Boolean));
    });
  }

  /** The same chart the moment page draws, over any stretch somebody asks for. */
  function chartPanel(word) {
    const body = el('div.findingchart');
    const windowNote = el('span');

    const load = () => loading(body, () => data.signals.watchSeries({
      range: chartView.range,
      from: chartView.range === 'custom' ? chartView.from : null,
      to: chartView.range === 'custom' ? chartView.to : null,
    }), (read) => {
      windowNote.textContent = windowLabel(read.from, read.to);
      const line = read.series.find((s) => s.key === key);
      if (!line) {
        mount(body, note('info',
          `\u201c${word.term}\u201d was not being counted in this stretch.`));
        return;
      }
      /* A word is measured exactly as a topic is — the same four moods over
         the same window — so the two pages cannot be allowed to answer "how
         did it sound" in two different shapes. */
      mount(body, findingChart({ mood: line.mood, grain: read.grain }));
    }, { skeleton: 4 });

    const { node: rangeset } = rangeControl({
      view: chartView,
      onChange: () => void load(),
      label: 'How far back the count goes',
    });

    const node = panel(
      /* The same heading the moment page uses — see the note there. */
      'How it moved, and how it sounded',
      {
        note: windowNote,
        hint: 'Every stretch this word was being counted in, with each bar split by how '
          + 'the interactions in it sounded. Where the bars stop, the counting stopped '
          + '\u2014 a gap is nobody listening, not nobody talking.',
        action: rangeset,
      },
      body,
    );

    void load();
    return node;
  }
});
