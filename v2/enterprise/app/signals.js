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
  form, input, toast, note, confirmDialog, dayLabel, time, lineChart,
  calendarRange, focusAfterRemoval,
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
/**
 * HOW FAR BACK THE CHART GOES.
 *
 * THREE WINDOWS AND ONE THE BUSINESS PICKS, and the three are named rather
 * than counted: nobody asks for the last 365 days, they ask for the year.
 * The window becomes a number of days in the data layer, which also decides
 * whether the axis is read in days or in weeks — 365 points across 900px is
 * four pixels a point, which is a texture and not a reading. See
 * `watchSeries` in the fixtures for both.
 *
 * Custom is last because it is the one that asks a question back.
 */
const RANGES = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
  { key: 'custom', label: 'Custom' },
];

/**
 * THE MARK A WATCHED WORD WEARS, FOR AS LONG AS IT IS ON THE LIST.
 *
 * Four solved hues (see `SERIES` in tools/palette/tokens.py for what they
 * had to clear and why there is no fifth), then the same four dashed. Eight
 * marks, no repeats, and the fixture's longest range draws exactly eight
 * lines. Past that it wraps, and it says so here rather than pretending the
 * ninth word is distinguishable from the first.
 *
 * `slot` is the word's place in the watchlist and comes from the data layer
 * — NOT its position among the lines, which is sorted by size and moves
 * every time the range changes. A mark that moved would be the chart saying
 * something changed about the word when all that changed was a date.
 */
const SERIES_SLOTS = 4;
function seriesMark(slot) {
  const at = ((slot % (SERIES_SLOTS * 2)) + SERIES_SLOTS * 2) % (SERIES_SLOTS * 2);
  return { tone: `s${(at % SERIES_SLOTS) + 1}`, dash: at >= SERIES_SLOTS };
}

/**
 * A day as a `<input type="date">` wants it, in the READER'S timezone.
 *
 * `toISOString().slice(0, 10)` is the obvious way to write this and it is
 * wrong for half the planet for part of every day: it formats in UTC, so
 * anybody east of Greenwich after their own midnight gets yesterday, and the
 * "last 30 days" they then ask for is 31. The whole chart is built on local
 * days — see the same note over `startOfDay` in the fixtures — so this one
 * has to be as well.
 */
function isoDay(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * THE END OF A RANGE IS A DATE, NOT "15h AGO".
 *
 * `time()` is right on a row, where the question is how fresh something is,
 * and it turns the far end of a date range into nonsense: "counted between
 * 29 Dec 2025 and 15h ago" is one sentence with two different clocks in it.
 * `dayLabel()` drops the year, which a range spanning one does need. So:
 * the same shape as `dayLabel`, with the year, parsed as UTC and printed as
 * UTC — a bare `YYYY-MM-DD` has no zone and nothing may invent one for it.
 */
/**
 * The stretch a panel covers, said once: "29 Nov – 28 Dec 2026". The year
 * is printed once when both ends share one and twice when they do not,
 * which is the only time anybody needs it said twice.
 */
function windowLabel(from, to) {
  const a = String(from).slice(0, 4);
  const b = String(to).slice(0, 4);
  const short = (value) => rangeDay(value).replace(/ \d{4}$/, '');
  return a === b
    ? `${short(from)} \u2013 ${rangeDay(to)}`
    : `${rangeDay(from)} \u2013 ${rangeDay(to)}`;
}

function rangeDay(value) {
  const [year, month, date] = String(value).slice(0, 10).split('-').map(Number);
  if (!year || !month || !date) return String(value);
  return new Date(Date.UTC(year, month - 1, date))
    .toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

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
    /*
     * NO EYEBROW, BECAUSE THERE IS NO LONGER ONE WINDOW ON THIS PAGE.
     *
     * It read "This week · Against the seven days before", which was true
     * of everything here until the chart arrived. The chart's window is
     * the reader's — a week, a month, a year, or two dates they picked —
     * and a masthead saying "This week" over a chart showing a year is the
     * page contradicting itself in the largest type on it.
     *
     * The other two panels really are weekly, and that is a fact about
     * THEM: the ranking only means anything against the seven days before
     * it, which is the whole point of the screen. So each panel now states
     * its own window in its own header, where it is true, instead of one
     * of them being promoted to the top of the page and spoken for all.
     */
    subtitle: 'What is moving, and how far from normal.',
    actions: [manualButton],
  },
  async ({ host, me }) => {
    const canWatch = me.permissions.includes('conversations.view');
    /* Survives a redraw of the page, so pausing a term in the drawer does
       not quietly put the chart back to a week. */
    const chartView = { range: 'week', from: null, to: null };
    /* Which of the three the drawer is showing. Outside `render` because
       the drawer reloads in place after every change: pausing a word must
       not throw somebody back to Watching, where the word they just paused
       is no longer there to see. */
    let watchTab = 'watching';
    await draw();

    async function draw() {
      await loading(host, () => data.signals.list(), (signals) => {
        /* Built before the mount and filled after it: the chart fetches its
           own range, so it cannot be part of the page's one load without
           making every range change reload the two panels under it. */
        const chart = chartCard();
        mount(host, [
          chart.node,

          /* A LIST OF TOPICS IS A SECTION, NOT AN OBJECT. It was wrapped
           * in a card, which drew a box around seven rows that were
           * already separated by their own rules — a border around a
           * border. See `panel()` in ui.js for where the line is drawn. */
          panel(
            'Rising and falling',
            {
              /* The window the eyebrow used to carry for the whole page,
                 said by the panel it is actually true of. */
              note: `${signals.topics.length} ${signals.topics.length === 1 ? 'topic' : 'topics'}`
                + ` \u00b7 ${windowLabel(signals.days[0], signals.days.at(-1))}`,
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
              note: windowLabel(signals.days[0], signals.days.at(-1)),
              hint: 'A spike with the explanation attached. An alarm with no cause is just a worse mood. '
                + 'The colour says whether it is good news or bad; the word says which way it is going.',
            },
            signals.moments.length
              ? el('ul.moments', signals.moments.map(momentRow))
              : el('p.hint', { style: 'margin:0' }, 'Nothing has spiked this week.'),
          ),

          /*
           * AND NO THIRD COPY OF THE WATCHLIST.
           *
           * There used to be a read-only "Your watchlist" panel down here:
           * the watched words and their counts, with everything that could
           * change them one press away in the masthead. The chart took its
           * job. Its legend already names every word counted in the range
           * and prints the same total beside each, in the same order, and
           * the drawer holds the list itself — so the panel was the third
           * place on one screen saying the same four words, and the only
           * one of the three that could not be acted on.
           */
        ]);
        void chart.load();
      });
    }

    /*
     * ═════════════════════════════════════════════════════════════════════
     *  THE CHART — every word the business watches, on one pair of axes.
     * ═════════════════════════════════════════════════════════════════════
     *
     * EIGHT LINES, AND NOT EIGHT COLOURS. The brief asked for a colour per
     * word, so it was solved rather than argued about: searching this
     * palette's own gamut for hues that clear every floor in both themes,
     * against the statuses and --ink-faint, at a lightness that lets them
     * read as one family, THREE clear the dataviz target and FOUR clear the
     * floor. A year of this fixture draws eight lines. Cycling four hues
     * twice would give two different words the same colour, which is worse
     * than no colour, because it reads as a claim.
     *
     * So colour here is FOCUS, not identity: every line is the same ink and
     * the one being pointed at lifts into --series-1 while the rest drop
     * back. The word is in the legend and in the readout; the colour is the
     * third, redundant signal, exactly as everywhere else in this product.
     * See the block over `.lc-grab` in styles.css for the measurement.
     *
     * A WORD THAT STOPPED HALFWAY STOPS HALFWAY. `points` carries null for
     * every bucket a term was not being counted in, so a term added in
     * March starts in March instead of running along the floor since
     * January — a zero is a measurement, and nobody took it.
     */
    function chartCard() {
      const body = el('div.wlchart');
      const ranges = el('div.periods', {
        role: 'group', 'aria-label': 'How far back the chart goes',
      });
      /* Declared with the group it hangs off, not beside the functions that
         fill it: it is mounted into `ranges` further down, and a `const`
         below that point is a reference to a variable that does not exist
         yet — which is a blank screen with "Cannot access 'pop' before
         initialization" on it, not a warning. */
      const pop = el('div.rangepop', { hidden: true });
      /* A live node rather than a string, because `panel()` takes its note
         once and this one changes every time the range does. */
      const windowNote = el('span');
      let offClick = null;
      let offKey = null;

      const load = () => loading(body, () => data.signals.watchSeries({
        range: chartView.range,
        from: chartView.range === 'custom' ? chartView.from : null,
        to: chartView.range === 'custom' ? chartView.to : null,
      }), paint, { skeleton: 6 });

      function pick(key) {
        if (key !== 'custom') shutCustom();
        /*
         * PRESSING CUSTOM AGAIN SHUTS THE CALENDAR. Every other range
         * answers the question by being pressed; this one asks a second
         * one, so it is a toggle, and a toggle that only opens is a trap.
         */
        if (key === 'custom' && chartView.range === 'custom') {
          if (pop.hidden) openCustom(); else shutCustom({ focusBack: true });
          return;
        }
        if (chartView.range === key) return;
        chartView.range = key;
        /* Custom opens on the last thirty days rather than on nothing: a
           range control that answers nothing until it has been filled in
           twice is a form wearing a button's clothes. */
        if (key === 'custom' && !chartView.from) {
          const today = new Date();
          chartView.to = isoDay(today);
          chartView.from = isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29));
        }
        drawRanges();
        if (key === 'custom') openCustom();
        void load();
      }

      const rangeButtons = RANGES.map(({ key, label: text }) => el('button', {
        type: 'button', text, onclick: () => pick(key),
      }));
      mount(ranges, rangeButtons);
      /*
       * THE CALENDAR HANGS BESIDE THE GROUP, NOT INSIDE IT.
       *
       * It was a child of `.periods`, which is a selector that styles every
       * `button` under it — so sixty day cells became segmented tabs, and
       * `.periods button.on` (0,2,1) quietly beat `.calday.on` (0,2,0): the
       * two chosen ends of the range were drawn in the SELECTED TAB style
       * instead of the range style, which is white on white. A wrapper that
       * owns the positioning and nothing else ends it.
       */
      const rangeset = el('div.rangeset', [ranges, pop]);

      /*
       * MARKED, NOT REBUILT. The first cut re-rendered the whole group on
       * every press, which threw away the very button somebody had just
       * pressed — so a keyboard user chose Month and landed back at the top
       * of the document. Four buttons that exist once and change a class is
       * the same control with none of that.
       */
      function drawRanges() {
        rangeButtons.forEach((node, i) => {
          const on = RANGES[i].key === chartView.range;
          node.classList.toggle('on', on);
          node.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }

      /*
       * CUSTOM OPENS A CALENDAR WHERE IT WAS PRESSED.
       *
       * It used to drop two `<input type="date">` boxes into the panel
       * under the title: two controls to answer one question, in a format
       * neither of them showed, and nothing anywhere saying which days were
       * between the answers. `calendarRange` draws two months side by side
       * and the range is drawn ON them — see the block over it in ui.js.
       *
       * ANCHORED, NOT MODAL. A scrim over the page to pick a date would put
       * the chart the date is for behind a grey sheet. It hangs off the
       * right-hand end of the group, closes on Escape and on a press
       * outside it, and gives the keyboard back to the button that opened
       * it — the same contract the overflow menus have.
       */
      function shutCustom({ focusBack = false } = {}) {
        if (pop.hidden) return;
        pop.hidden = true;
        mount(pop);
        document.removeEventListener('click', offClick, true);
        document.removeEventListener('keydown', offKey, true);
        rangeButtons[RANGES.findIndex((r) => r.key === 'custom')]
          .setAttribute('aria-expanded', 'false');
        if (focusBack) rangeButtons[RANGES.findIndex((r) => r.key === 'custom')].focus();
      }

      function openCustom() {
        mount(pop, [
          calendarRange({
            from: chartView.from,
            to: chartView.to,
            onPick: (a, b) => {
              chartView.from = a;
              chartView.to = b;
              shutCustom({ focusBack: true });
              void load();
            },
          }),
          el('p.hint.rangepop-hint', 'Press a day to start, and another to finish.'),
        ]);
        pop.hidden = false;
        rangeButtons[RANGES.findIndex((r) => r.key === 'custom')]
          .setAttribute('aria-expanded', 'true');
        offClick = (event) => {
          if (!rangeset.contains(event.target)) shutCustom();
        };
        /* Capture, so Escape is answered HERE and does not carry on to
           whatever else on the page closes on it. */
        offKey = (event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          shutCustom({ focusBack: true });
        };
        document.addEventListener('click', offClick, true);
        document.addEventListener('keydown', offKey, true);
        pop.querySelector('.calday[tabindex="0"]')?.focus();
      }

      function paint(read) {
        /* Set before the early return: a range with nothing in it still
           has to say which range found nothing. */
        windowNote.textContent = windowLabel(read.from, read.to);
        if (!read.series.length) {
          mount(body, note('info', [
            'No word was being counted in this stretch. Try a longer range, or add one under ',
            button('Configure manual signals', () => openManual(), 'link'),
            '.',
          ]));
          return;
        }
        mount(body, lineChart(
          read.series.map((line) => ({
            label: line.term,
            values: line.points,
            ...seriesMark(line.slot),
            key: line.key,
          })),
          {
            days: read.buckets,
            unit: read.grain === 'week' ? 'mentions a week' : 'mentions a day',
            onPick: (picked) => openSignal(
              read.series.find((line) => line.key === picked.key),
              read,
            ),
          },
        ));
      }

      rangeButtons[RANGES.findIndex((r) => r.key === 'custom')]
        .setAttribute('aria-expanded', 'false');
      drawRanges();

      return {
        node: panel(
          'What your words did',
          {
            note: windowNote,
            hint: 'Every word counted in this stretch, including ones since paused or taken off the list. '
              + 'Each word keeps its own colour wherever it appears. Point at a line — or at a name '
              + 'under the chart — to lift it out of the rest; press either to see what it has done.',
            action: rangeset,
          },
          body,
        ),
        load,
      };
    }

    /**
     * ONE WORD, OPENED: what it did, and what was done to it.
     *
     * The chart beside it is the SAME RANGE the page is showing, redrawn for
     * one term alone — opening a line should answer "what is that shape",
     * and a detail that silently switched to its own window would answer a
     * different question than the one that was clicked.
     */
    function openSignal(line, read) {
      if (!line) return;
      openDetail({
        label: `${line.term}, and what has been done to it`,
        load: () => data.signals.history({ key: line.key }),
        /*
         * ───────────────────────────────────────────────────────────────
         *  THE WAY THROUGH TO WHAT ACTUALLY SAID IT.
         *
         * This panel answers "how often" and "what was done to the word".
         * It does not answer "who said it" — which is the question
         * somebody who just pressed a spike is holding — and until now the
         * only way out of it was back to the chart that raised it.
         *
         * IT SEARCHES; IT DOES NOT FILTER BY SIGNAL, and that distinction
         * is the whole reason this one line took reading to write.
         * `?signal=` names a TOPIC — the Eye's own reading, `packaging`,
         * `delivery` — and the topic strip further down THIS VERY SCREEN
         * links that way. A watched word is a different object with its
         * own keys (`wat-1`), and handing one of those to `?signal=` is a
         * 422: "There is no signal called wat-1." The fixture's words and
         * its topics happen to overlap in wording — "new packaging" and
         * "The new packaging", "refund" and "Refunds" — which is exactly
         * how that mistake would have survived being looked at.
         *
         * `lane=all` IS LOAD-BEARING. The inbox defaults to `needs_you`,
         * so a bare `?q=` would search one lane and call it the answer.
         *
         * THE INBOX IS NOT EVERYTHING, AND THE LABEL SAYS WHERE IT LOOKS.
         * It holds direct messages and story tags; a word is counted
         * wherever it appears. "Find it in the inbox" names the place, so
         * a shorter list than the count one line above is an answer rather
         * than a contradiction — the same split `signal.counted` versus
         * `signal.holding` is already drawn over in the fixtures.
         *
         * An `<a>`, not a button: it goes to another page, so the middle
         * click, the new tab and the status bar all have to work. `.btn` so
         * it does not read as the lighter of the two — it is the one this
         * panel was missing, and `Configure manual signals` beside it is a
         * second copy of a control already in the page masthead. Both quiet,
         * with first position carrying the difference: a solid fill in a
         * panel's chrome bar shouts over the panel.
         */
        bar: (result, close) => el('div.row', [
          el('a.btn.quiet.sm', {
            href: `/app/inbox.html?lane=all&q=${encodeURIComponent(line.term)}`,
            /* The visible words stay short and fixed because a term can be
               sixty characters and `.btn-link` does not wrap. The spoken
               label carries the word, since the heading naming it is below
               this bar and "it" has nothing to point at yet. */
            'aria-label': `Find \u201c${line.term}\u201d in the inbox`,
          }, 'Find it in the inbox'),
          button('Configure manual signals', () => {
            close();
            openManual();
          }, 'quiet.sm'),
        ]),
        render: ({ items }) => [
          el('div.postleft', el('div.postmeta', [
            el('h3.deepterm', [
              el('span.watchquote', '\u201c'), line.term, el('span.watchquote', '\u201d'),
              badge(MATCH_WORDS[line.match] ?? line.match),
            ]),
            el('p.hint',
              `Counted ${count(line.total)} ${line.total === 1 ? 'time' : 'times'} `
              + `between ${rangeDay(read.from)} and ${rangeDay(read.to)}.`),
            /* The same mark it wears on the chart it was opened from. A
               detail that repainted the line in a house colour would make
               somebody check twice that they opened the one they pressed. */
            lineChart([{
              label: line.term, values: line.points, fill: true, ...seriesMark(line.slot),
            }], {
              days: read.buckets,
              unit: read.grain === 'week' ? 'mentions a week' : 'mentions a day',
            }),
            el('p.hint', line.stoppedAt
              ? [
                  line.state === 'paused' ? 'Paused, so nothing has been counted since ' : 'Off the list since ',
                  time(line.stoppedAt), '. The line stops where the counting stopped.',
                ]
              : ['Watching since ', time(line.startedAt), '.']),
          ])),
          el('div.postright', [
            el('div.postright-head', 'What was done to it'),
            el('div.postright-body', el('div.postmeta', historyTrail(items))),
          ]),
        ],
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
        bar: () => el('div.wlbar', el('strong', 'Manual signals')),
        render: (list, close, again) => {
          /* Every control in here redraws the drawer AND the page under it:
             the page's reading is derived from this list, and a reading
             that lags the thing it reads from is worse than no reading. */
          const after = async () => { await again(); void draw(); };
          const adder = el('div.wladd');
          let open = false;

          return el('div.wlwrap', [
            el('div.wlintro', [
              /*
               * THE PAST OF THE LIST SITS ON THE LIST'S OWN LINE.
               *
               * It was up in the drawer's bar beside "Manual signals",
               * which reads as a control over the whole panel — and what
               * it opens is the history of ONE thing in it, the watchlist.
               * On the heading's own row, at the far end of it, the button
               * says what it is the history OF without a word of help.
               */
              el('div.wlintro-h', [
                el('h2', 'Your watchlist'),
                button('History', () => showWatchHistory(), 'quiet.sm'),
              ]),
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
             * THREE STATES, AND THE MIDDLE ONE IS THE POINT.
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
             *
             * ONE AT A TIME, NOT THREE STACKED. They were three headed
             * sections down a 720px column, so the only state reachable
             * without scrolling was the one somebody was least likely to
             * have opened the drawer for — and the two below it were a
             * surprise rather than a choice. The same group the chart above
             * uses puts all three in view, says how many are in each, and
             * costs one press to switch. THE COUNT IS ON THE BUTTON for
             * exactly that reason: a tab somebody has to open to discover
             * it is empty is a tab that has not answered anything.
             */
            (() => {
              const bucketHost = el('div.wltabbody');
              const tabs = el('div.periods.wltabs', {
                role: 'group', 'aria-label': 'Which of your words to show',
              });
              const buckets = [
                {
                  key: 'watching',
                  label: 'Watching',
                  rows: list.watching,
                  empty: 'Nothing is being counted for this business\u2019s own words yet.',
                  why: null,
                  row: (row) => watchRow(row, after),
                },
                {
                  key: 'paused',
                  label: 'Paused',
                  rows: list.paused,
                  empty: 'Nothing is paused.',
                  why: 'Nothing is being counted for these. What they counted while they ran is kept.',
                  row: (row) => archiveRow('paused', row, after),
                },
                {
                  key: 'removed',
                  label: 'Off the list',
                  rows: list.removed,
                  empty: 'Nothing has been taken off the list.',
                  why: 'Still here, because what a word found is worth more than the row it sat in '
                    + '\u2014 and any of them can come back.',
                  row: (row) => archiveRow('removed', row, after),
                },
              ];
              const tabButtons = buckets.map((bucket) => el('button', {
                type: 'button',
                onclick: () => { watchTab = bucket.key; drawTabs(); },
              }, [bucket.label, el('span.wltab-n', String(bucket.rows.length))]));
              mount(tabs, tabButtons);

              /* Marked, not rebuilt — the same reason as the chart's range
                 group: re-rendering would drop the focus out of the button
                 that was just pressed. */
              function drawTabs() {
                const current = buckets.find((b) => b.key === watchTab) ?? buckets[0];
                tabButtons.forEach((node, i) => {
                  const on = buckets[i].key === current.key;
                  node.classList.toggle('on', on);
                  node.setAttribute('aria-pressed', on ? 'true' : 'false');
                });
                mount(bucketHost, [
                  current.why && current.rows.length ? el('p.hint.wlsec-why', current.why) : null,
                  current.rows.length
                    ? el('ul.watchlist', current.rows.map(current.row))
                    : el('p.hint.wlsec-empty', current.empty),
                ].filter(Boolean));
              }
              drawTabs();

              return el('section.wlsec', [tabs, bucketHost]);
            })(),
          ].filter(Boolean));
        },
      });
    };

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
        /* The family of titles this belongs to is "What happened to this
           <noun>" \u2014 interaction, conversation, partnership. This one had
           drifted to "What has happened", which is the same sentence in a
           different tense on the one screen nobody would compare it on. */
        title: 'What happened to this list',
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
      return el('li.watchrow', { 'data-key': row.key }, [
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
          ? (() => {
              const stop = button('Pause', () => pause(row, after, stop), 'quiet.sm');
              return stop;
            })()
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

      return el('li.watchrow.watchrow-off', { 'data-key': row.key }, [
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
              (() => {
                const again = button(kind === 'paused' ? 'Resume' : 'Watch it again',
                  () => resume(row, after, again), 'quiet.sm');
                return again;
              })(),
              /* Retiring is a move, not a deletion \u2014 so it is offered only
                 where there is somewhere to move to. */
              kind === 'paused'
                ? (() => {
                    const off = button('Take off the list', () => remove(row, after, off), 'ghost.sm');
                    return off;
                  })()
                : null,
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

    /*
     * ═════════════════════════════════════════════════════════════════════
     *  WHERE THE KEYBOARD GOES WHEN THE ROW IT WAS STANDING ON LEAVES.
     * ═════════════════════════════════════════════════════════════════════
     *
     * Pausing a word reloads the whole drawer, which destroys the Pause
     * button that was pressed — so focus fell to `<body>` and the next Tab
     * started at the top of the document. Somebody stopping three words in
     * a row had to find their way back into the drawer each time.
     *
     * The landing is the row that took its place, which is what somebody
     * doing this repeatedly is reaching for next; then the row above it, if
     * it was the last one; then the tab group, which is at least still
     * inside the drawer. `focusAfterRemoval` does all three, and tries the
     * trigger first for the cases where it survived.
     */
    function watchlistPlace(key) {
      const list = document.querySelector('.wltabbody .watchlist');
      const rows = list ? [...list.querySelectorAll('.watchrow')] : [];
      const at = rows.findIndex((node) => node.dataset.key === key);
      return at < 0 ? 0 : at;
    }

    function landAfter(index, trigger) {
      focusAfterRemoval({
        list: document.querySelector('.wltabbody .watchlist'),
        rowSel: '.watchrow',
        index,
        trigger,
        colSel: 'button',
        fallback: document.querySelector('.wltabs button[aria-pressed="true"]'),
      });
    }

    async function pause(row, after, trigger = null) {
      const at = watchlistPlace(row.key);
      try {
        await data.signals.pause(row.key);
        toast(`Paused “${row.term}”. It is in the paused list, with what it counted.`);
        await after();
        landAfter(at, trigger);
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }

    async function resume(row, after, trigger = null) {
      const at = watchlistPlace(row.key);
      try {
        await data.signals.resume(row.key);
        toast(`Watching “${row.term}” again. Nothing was counted while it was off.`);
        await after();
        landAfter(at, trigger);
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
    async function remove(row, after, trigger = null) {
      const at = watchlistPlace(row.key);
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
        landAfter(at, trigger);
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }
  },
);

