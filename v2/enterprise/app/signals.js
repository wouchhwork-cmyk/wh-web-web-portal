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
  form, input, toast, note, confirmDialog, time, lineChart, fitChart, compact, explain,
  focusAfterRemoval, rangeControl, windowLabel, rangeDay,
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

/**
 * THE EYE'S STANDING VERDICT ON A TOPIC, in the words the moment's own page
 * uses. It is about the TOPIC and not about the window the chart is showing:
 * a reader who drags the range to a year has not changed whether the thing
 * is still rising, and a chip that flipped with the date control would be
 * answering the range's question rather than the Eye's.
 */
const STATUS_WORDS = {
  rising: 'Rising',
  cooling: 'Cooling',
  settled: 'Settled',
};

/**
 * HOW A ROW NAMES ITS OWN WINDOW, AND THE ONE BEFORE IT.
 *
 * "140 this week · 31 the week before" is the sentence this screen was
 * built around, and it stops being true the moment the range control is
 * touched — a year's count under the words "this week" is the page lying
 * in its smallest type. Month is THIRTY DAYS and not a calendar month, so
 * it says thirty days; nobody reading this on the 4th means 1st–4th.
 */
const PERIODS = {
  week: { now: 'this week', before: 'the week before' },
  month: { now: 'in these 30 days', before: 'the 30 days before' },
  year: { now: 'in this year', before: 'the year before' },
  custom: { now: 'in this stretch', before: 'the stretch before' },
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
 * `watchSeries` in the fixtures for both. The control itself is
 * `rangeControl` in ui.js — three screens draw it now.
 */

/**
 * THE MARK A ROW WEARS, FOR AS LONG AS IT IS ON THE LIST.
 *
 * Four solved hues (see `SERIES` in tools/palette/tokens.py for what they
 * had to clear and why there is no fifth), then the same four dashed.
 * Eight marks.
 *
 * AND THE CHART DRAWS ELEVEN ROWS IN A WEEK AND FIFTEEN IN A YEAR, so they
 * repeat, and that is a deliberate trade rather than an oversight. The
 * alternative was to keep inventing stroke patterns until sixteen marks
 * existed — dotted, then dash-dot — which buys uniqueness and spends it on
 * two styles nobody can tell apart at 2px across 840px. The other
 * alternative, drawing only the loudest eight, hides the row this screen
 * most needs to show: the brigading spike is twenty-three against a ceiling
 * of fifty and ranks last, so it would be the first thing cut.
 *
 * So the mark is not the identity here and the chart does not pretend it
 * is. Identity is the legend, which names and counts every line, and FOCUS
 * — point at one and exactly one lifts while the rest drop back. A row that
 * is hard to pick out of eleven lines is read on its own card below, where
 * its sparkline is scaled to its own peak instead of to the loudest row on
 * the screen.
 *
 * `slot` is the row's place in the fixture and comes from the data layer —
 * NOT its position among the lines, which is sorted by how loud it was and
 * moves every time the range changes. A mark that moved would be the chart
 * saying something changed about the row when all that changed was a date.
 * `graph.probe.html` asserts exactly that and nothing stronger.
 */
const SERIES_SLOTS = 4;
function seriesMark(slot) {
  const at = ((slot % (SERIES_SLOTS * 2)) + SERIES_SLOTS * 2) % (SERIES_SLOTS * 2);
  return { tone: `s${(at % SERIES_SLOTS) + 1}`, dash: at >= SERIES_SLOTS };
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
 * MANUAL, BECAUSE HALF THE LIST IS NOT. The topics on the one list this
 * screen draws are what the product found on its own; the other rows are
 * the words a person typed in. The button names that difference, which is
 * also the only reason somebody would go looking for it.
 *
 * Declared out here because `page()` takes its masthead actions before there
 * is a `me` to gate them with, and reached through a reassignable binding —
 * the same shape the inbox uses for its pause toggle.
 */
let openManual = () => toast('Signals is still loading.', 'warn');
const manualButton = button('Configure manual signals', () => openManual(), 'quiet.btn-ico');
manualButton.prepend(icon('settings', { size: 15 }));

/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  THE RANGE IS THE PAGE'S, SO IT SITS IN THE PAGE'S MASTHEAD.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * It used to live in the chart panel's title bar, and the note over
 * `.wlchart` in styles.css said exactly why: "it changes what this one
 * panel shows and nothing else on the screen, so it belongs to the panel's
 * own title bar — the masthead is for things that change the page." That
 * was right, and it stopped being right when the range started governing
 * the page: which rows exist at all, what each of them counted, what it is
 * compared against, and the order they come in. A control with that much
 * reach, parked inside one of the two things it moves, reads as belonging
 * to that one thing.
 *
 * IT IS ALSO THE ONLY PLACE IT SURVIVES A REDRAW. Everything under the
 * masthead is rebuilt on every range change; a control inside that is
 * destroyed by its own press, which sends a keyboard user back to the top
 * of the document every time they change the window. Out here it is the
 * same node from first paint to last, so focus simply stays on it.
 *
 * `chartView` is module-level for the same reason `openManual` is: the
 * control is built before `page()` has run anything.
 */
const chartView = { range: 'week', from: null, to: null };
let reload = () => {};
const { node: rangeset } = rangeControl({
  view: chartView,
  onChange: () => void reload(),
  label: 'How far back this page goes',
});

page(
  {
    portal: 'enterprise',
    title: 'Signals',
    /*
     * NO EYEBROW, AND NOW FOR A BETTER REASON THAN BEFORE.
     *
     * It read "This week · Against the seven days before", which stopped
     * being true of the chart the day the chart got a range control, and
     * stopped being true of anything on the page the day the range control
     * started governing the page. A masthead saying "This week" over a
     * year is the page contradicting itself in the largest type on it.
     *
     * The window is not stated in words up here because it is SET up here:
     * the control beside this is the answer, and both panels under it date
     * themselves in their own headers, where the date sits next to the
     * thing it is true of.
     */
    subtitle: 'What is moving, and how far from normal.',
    actions: [rangeset, manualButton],
  },
  async ({ host, me }) => {
    /* The WRITE code, not the read one. A watchlist term and an alert rule
       both change what this business is told about, for everybody; they
       used to be gated on `conversations.view`. */
    const canWatch = me.permissions.includes('signals.manage');
    /* Which of the three the drawer is showing. Outside `render` because
       the drawer reloads in place after every change: pausing a word must
       not throw somebody back to Watching, where the word they just paused
       is no longer there to see. */
    let watchTab = 'watching';
    /* The range control is built before `page()` runs its callback, so it
       reaches the loader through a binding rather than a reference — the
       same shape `openManual` uses two screens over. */
    reload = draw;
    await draw();

    /*
     * ═════════════════════════════════════════════════════════════════════
     *  ONE FETCH, ONE WINDOW, TWO READINGS OF IT.
     * ═════════════════════════════════════════════════════════════════════
     *
     * The chart used to load separately from the lists under it, because
     * the range only governed the chart and reloading two static panels on
     * every press would have been waste. The range governs the page now —
     * what is counted, what is in the list at all, how it is ordered — so
     * there is one request and both panels are drawn from its answer. They
     * cannot be looking at different weeks, because there is only one.
     */
    async function draw() {
      await loading(host, () => data.signals.list({
        range: chartView.range,
        from: chartView.range === 'custom' ? chartView.from : null,
        to: chartView.range === 'custom' ? chartView.to : null,
      }), (read) => {
        mount(host, [chartPanel(read), listPanel(read)]);
      }, { skeleton: 8 });
    }

    /*
     * ═════════════════════════════════════════════════════════════════════
     *  THE CHART — everything that moved, on one pair of axes.
     * ═════════════════════════════════════════════════════════════════════
     *
     * IT USED TO DRAW ONLY THE WATCHED WORDS. The topics the Eye found on
     * its own — the larger half of what this screen is about — were a list
     * underneath with seven sparklines in it, so the one question a chart
     * answers better than a table ("did these two move together?") could
     * not be asked across the two kinds. They are one series set now.
     *
     * ELEVEN LINES, AND NOT ELEVEN COLOURS. The brief asked for a colour
     * per row, so it was solved rather than argued about: searching this
     * palette's own gamut for hues that clear every floor in both themes,
     * against the statuses and --ink-faint, at a lightness that lets them
     * read as one family, THREE clear the dataviz target and FOUR clear the
     * floor. Four hues, then the same four dashed, is eight marks — and the
     * week draws eleven lines, a year more. Cycling would give two rows the
     * same mark, which is worse than no mark, because it reads as a claim.
     *
     * So colour here is FOCUS, not identity: every line is the same ink and
     * the one being pointed at lifts into --series-1 while the rest drop
     * back. The name is in the legend and in the readout; the mark is the
     * third, redundant signal, exactly as everywhere else in this product.
     * See the block over `.lc-grab` in styles.css for the measurement.
     *
     * A ROW THAT STOPPED HALFWAY STOPS HALFWAY. `points` carries null for
     * every bucket a word was not being counted in, so a term added in
     * March starts in March instead of running along the floor since
     * January — a zero is a measurement, and nobody took it. Topics have no
     * nulls: nobody turned them on.
     */
    function chartPanel(read) {
      return panel(
        'How they moved',
        {
          note: windowLabel(read.from, read.to),
          hint: 'Every topic the Eye found and every word being counted in this stretch, '
            + 'including words since paused or taken off the list. Point at a line — or at a '
            + 'name under the chart — to lift it out of the rest; press either to open it.',
        },
        read.movers.length
          ? el('div.wlchart', fitChart((width) => lineChart(
              read.movers.map((row) => ({
                label: row.label,
                values: row.points,
                ...seriesMark(row.slot),
                key: row.key,
              })),
              {
                width,
                days: read.days,
                unit: read.grain === 'week' ? 'mentions a week' : 'mentions a day',
                onPick: (picked) => openMover(
                  read.movers.find((row) => row.key === picked.key),
                  read,
                ),
              },
            )))
          : el('div.wlchart', note('info', [
              'Nothing was being counted in this stretch. Try a longer range, or add a word under ',
              button('Configure manual signals', () => openManual(), 'link'),
              '.',
            ])),
      );
    }

    /*
     * ═════════════════════════════════════════════════════════════════════
     *  THE LIST — one list, two kinds of row, and every row says which.
     * ═════════════════════════════════════════════════════════════════════
     *
     * This was two panels. "Rising and falling" held the seven topics with
     * their sparklines and mood breakdowns; "What moved" held the three
     * moments and the four watched words as cards. Both were about the same
     * week, both were ordered differently, and three of the rows appeared
     * in both — so the one screen that exists to answer "what is moving"
     * answered it twice, in two shapes, and left the reader to join them.
     *
     * THE TAG IS NOT DECORATION. The two kinds are different CLAIMS and
     * they fail in opposite directions. "Spotted" is the product asserting
     * something moved, on its own reading, and it can be wrong about what
     * matters. "Watched" is counted because somebody asked, whether or not
     * it moved — so a flat line on a watched word is an answer, and a flat
     * line the Eye raised by itself would be a bug. Both words carry their
     * own sentence in chip-meanings.js, so the tag explains itself here and
     * on both pages it leads to.
     *
     * AND THE TWO ARE MEASURED IDENTICALLY, which is the other half of the
     * point. A watched word now carries a mood breakdown, a split by kind
     * and a reach, exactly as a topic does — see the note at the head of
     * WATCHLIST in eye.js. The row draws the same card either way.
     */
    function listPanel(read) {
      const n = read.movers.length;
      return panel(
        'What moved',
        {
          note: `${n} ${n === 1 ? 'row' : 'rows'} \u00b7 ${windowLabel(read.from, read.to)}`,
          hint: 'Spotted — the Eye found it on its own. Watched — a word somebody here asked '
            + 'to be counted, whether or not it moves. Ordered by how loud each was: how many '
            + 'there were, times how far those voices carry, which is not the same as how '
            + 'urgent it is. The change is coloured by whether it is good news rather than by '
            + 'which way it points — fewer refunds is green.',
        },
        n
          ? el('ul.movers', read.movers.map((row) => moverCard(row, read)))
          : el('p.hint', { style: 'margin:0' },
              'Nothing was being counted in this stretch.'),
      );
    }

    /**
     * ONE ROW, OPENED FROM ITS OWN LINE ON THE CHART.
     *
     * Two kinds of row reach this, and they are not the same object, so it
     * does not try to draw them with one renderer. What they share is the
     * rule: the chart beside the detail is the SAME RANGE the page is
     * showing, redrawn for one row alone — opening a line should answer
     * "what is that shape", and a detail that silently switched to its own
     * window would answer a different question than the one that was
     * pressed.
     */
    function openMover(row, read) {
      if (!row) return;
      if (row.kind === 'watched') openWatched(row, read);
      else openSpotted(row, read);
    }

    /** The mark and the mini chart both kinds of detail draw. */
    function detailChart(row, read, fill) {
      /* Inside a popup, which is narrower than the page on a phone and
         narrower again than the column on a desktop — so the width is
         measured rather than assumed. See `fitChart` in ui.js. */
      return fitChart((width) => lineChart([{
        label: row.label, values: row.points, fill, ...seriesMark(row.slot),
      }], {
        width,
        days: read.days,
        unit: read.grain === 'week' ? 'mentions a week' : 'mentions a day',
      }));
    }

    /**
     * A SPOTTED TOPIC, OPENED: what the Eye thinks happened, and who drove it.
     *
     * Pressing a topic's line used to be impossible, because topics were
     * not on the chart. Now that they are, the popup has to hold something
     * for them — and the honest something is the moment's own reading plus
     * the accounts behind it, with the way through to the full case file.
     * It is NOT the case file: a panel over a chart is a glance, and the
     * page it links to is the answer.
     */
    function openSpotted(row, read) {
      openDetail({
        label: `${row.label}, and what the Eye makes of it`,
        load: () => data.moments.get(row.momentRefId),
        /*
         * BOTH WAYS OUT, AND THE FIRST ONE IS THE PAGE.
         *
         * `?signal=` NAMES A TOPIC and it is the right parameter here —
         * unlike on a watched word, where the same link is a 422 because a
         * word's key is not a topic's. See the note in `openWatched`.
         * `lane=all` is load-bearing: the inbox defaults to `needs_you`.
         */
        bar: () => el('div.row', [
          el('a.btn.quiet.sm', {
            href: `/app/moment.html?m=${row.momentRefId}`,
            'aria-label': `See ${row.label} in detail`,
          }, 'See it in detail'),
          el('a.btn.quiet.sm', {
            href: `/app/inbox.html?lane=all&signal=${encodeURIComponent(row.key)}`,
            'aria-label': `Read what was said about ${row.label}`,
          }, 'Read them in the inbox'),
        ]),
        render: (moment) => [
          el('div.postleft', el('div.postmeta', [
            el('div.signal-head', [
              badge('Spotted'),
              badge(STATUS_WORDS[moment.status] ?? 'Settled',
                moment.tone === 'good' ? 'good' : moment.tone === 'bad' ? 'bad' : null),
              el('h3', moment.title),
            ]),
            el('p.hint', moment.line),
            detailChart(row, read, true),
            el('div.signal-mood', MOODS.filter((m) => row.mood[m.key] > 0).map((m) =>
              el('span.moodchip', [el(`span.meter-dot.${m.tone}`), `${m.label} ${row.mood[m.key]}`]))),
            el('p.hint',
              `${count(row.count)} between ${rangeDay(read.from)} and ${rangeDay(read.to)}, `
              + `with an estimated reach of ${compact(row.reach)}.`),
          ])),
          el('div.postright', [
            el('div.postright-head', 'Who drove it'),
            el('div.postright-body', el('div.postmeta',
              /*
               * THE FOLLOWER COUNTS ARE THE FINDING, not decoration. A
               * spike of 140 that is six big accounts is a different event
               * from a spike of 140 that is 140 people, and the answer to
               * each is different too.
               */
              el('ul.drivers', moment.drivers.map((d) => el('li.driver', [
                el('strong', d.handle),
                el('span.hint', `${compact(d.followerCount)} followers \u00b7 `
                  + `${d.posts} ${d.posts === 1 ? 'post' : 'posts'}`),
              ]))))),
          ]),
        ],
      });
    }

    /**
     * ONE WATCHED WORD, OPENED: what it did, and what was done to it.
     */
    function openWatched(row, read) {
      openDetail({
        label: `${row.label}, and what has been done to it`,
        load: () => data.signals.history({ key: row.key }),
        /*
         * ───────────────────────────────────────────────────────────────
         *  THE WAY THROUGH TO WHAT ACTUALLY SAID IT.
         *
         * This panel answers "how often" and "what was done to the word".
         * It does not answer "who said it" — which is the question
         * somebody who just pressed a spike is holding.
         *
         * IT SEARCHES; IT DOES NOT FILTER BY SIGNAL, and that distinction
         * is the whole reason this one line took reading to write.
         * `?signal=` names a TOPIC — the Eye's own reading, `packaging`,
         * `delivery` — and a spotted row in this same list links that way.
         * A watched word is a different object with its own keys
         * (`wat-1`), and handing one of those to `?signal=` is a 422:
         * "There is no signal called wat-1." The fixture's words and its
         * topics overlap in wording — "new packaging" and "The new
         * packaging" — which is exactly how that mistake would have
         * survived being looked at.
         *
         * `lane=all` IS LOAD-BEARING. The inbox defaults to `needs_you`,
         * so a bare `?q=` would search one lane and call it the answer.
         *
         * THE INBOX IS NOT EVERYTHING, AND THE LABEL SAYS WHERE IT LOOKS.
         * It holds direct messages and story tags; a word is counted
         * wherever it appears. "Find it in the inbox" names the place, so
         * a shorter list than the count one line above is an answer rather
         * than a contradiction.
         */
        bar: (result, close) => el('div.row', [
          el('a.btn.quiet.sm', {
            href: `/app/word.html?w=${encodeURIComponent(row.key)}`,
            'aria-label': `See \u201c${row.label}\u201d in detail`,
          }, 'See it in detail'),
          el('a.btn.quiet.sm', {
            href: `/app/inbox.html?lane=all&q=${encodeURIComponent(row.label)}`,
            'aria-label': `Find \u201c${row.label}\u201d in the inbox`,
          }, 'Find it in the inbox'),
          button('Configure manual signals', () => {
            close();
            openManual();
          }, 'quiet.sm'),
        ]),
        render: ({ items }) => [
          el('div.postleft', el('div.postmeta', [
            el('h3.deepterm', [
              el('span.watchquote', '\u201c'), row.label, el('span.watchquote', '\u201d'),
              badge(MATCH_WORDS[row.match] ?? row.match),
            ]),
            el('p.hint',
              `Counted ${count(row.count)} ${row.count === 1 ? 'time' : 'times'} `
              + `between ${rangeDay(read.from)} and ${rangeDay(read.to)}, `
              + `with an estimated reach of ${compact(row.reach)}.`),
            /* The same mark it wears on the chart it was opened from. A
               detail that repainted the line in a house colour would make
               somebody check twice that they opened the one they pressed. */
            detailChart(row, read, true),
            el('p.hint', row.stoppedAt
              ? [
                  row.state === 'paused' ? 'Paused, so nothing has been counted since ' : 'Off the list since ',
                  time(row.stoppedAt), '. The line stops where the counting stopped.',
                ]
              : ['Watching since ', time(row.startedAt), '.']),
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
     * ═════════════════════════════════════════════════════════════════════
     *  ONE ROW OF THE ONE LIST, WHICHEVER KIND IT IS.
     * ═════════════════════════════════════════════════════════════════════
     *
     * A card per line, with the week inside it: the two chips that say what
     * kind of claim this is, the name, the change, the counts it is
     * measured against, how it sounded, what it was made of, how far it
     * carried, and the shape of the window on the right.
     *
     * THE TONE COMES FROM THE MOOD AND FROM NOWHERE ELSE, on both kinds.
     * Watched words used to carry no tone at all, on the argument that "a
     * word has no verdict: the count went up, and whether that is good news
     * depends entirely on the word." That was true when a word carried only
     * a count. It carries a mood breakdown now, and a majority-unhappy word
     * is bad news for the same reason a majority-unhappy topic is — so one
     * rule, applied to the same field, drawn on the left rail AND deciding
     * which direction the change is good in. The rail and the arrow cannot
     * disagree, because there is one source for both.
     *
     * GREEN MEANS HAPPY, NOT "NOT ANGRY", and a mix without a majority gets
     * no verdict at all. `moodTone` in shared/mood.js holds the rule; the
     * dashboard prints some of these same rows and has to reach the same
     * answer.
     */
    function moverCard(row, read) {
      const tone = moodTone(row.mood);
      const period = PERIODS[read.range] ?? PERIODS.custom;
      const kinds = [
        ['dm', 'direct message', 'direct messages'],
        ['mentions', 'mention', 'mentions'],
        ['stories', 'story mention', 'story mentions'],
      ];

      return el('li', el(`a.mover.${tone}`, { href: row.href }, [
        el('div.mover-main', [
          el('div.signal-head', [
            /* Whose finding this is, first and in the same slot on both
               kinds of row, so the eye can run down one column to sort the
               list without reading it. */
            badge(row.kind === 'spotted' ? 'Spotted' : 'Watched'),
            row.kind === 'spotted'
              /* The Eye's standing verdict on the topic, which is about the
                 topic and not about the window the chart happens to show —
                 the same chip the moment's own page wears. */
              ? badge(STATUS_WORDS[row.status] ?? 'Settled',
                  tone === 'good' ? 'good' : tone === 'bad' ? 'bad' : null)
              /* Which of the three readings this word is counted under.
                 "new packaging" as a phrase and as either word are two
                 different watches with wildly different volumes. */
              : badge(MATCH_WORDS[row.match] ?? row.match),
            row.kind === 'watched'
              ? el('strong', [
                  el('span.watchquote', '\u201c'), row.label, el('span.watchquote', '\u201d'),
                ])
              : el('strong', row.label),
            /* The mood decides this too, so the number and the bar beside
               it can never disagree: a row nobody is happy or unhappy about
               moves without a verdict attached. */
            delta(row.count, row.previous, {
              goodWhen: tone === 'good' ? 'up' : tone === 'bad' ? 'down' : null,
            }),
          ]),
          row.line ? el('p', row.line) : null,
          el('div.signal-sub', row.previous === null
            ? `${count(row.count)} ${period.now} \u00b7 nothing counted ${period.before}`
            : `${count(row.count)} ${period.now} \u00b7 ${count(row.previous)} ${period.before}`),
          el('div.signal-mood', MOODS.filter((m) => row.mood[m.key] > 0).map((m) =>
            el('span.moodchip', [el(`span.meter-dot.${m.tone}`), `${m.label} ${row.mood[m.key]}`]))),
          /*
           * WHAT THE COUNT IS MADE OF, AND HOW FAR IT CARRIED.
           *
           * A count of 23 is not one thing: twenty-three comments under one
           * post and twenty-three direct messages are different events with
           * different answers, and neither is legible from the total. The
           * three kinds sum to the count exactly, so the line is a
           * breakdown rather than a second set of figures.
           *
           * ZEROES ARE PRINTED. The mood chips above drop theirs, because a
           * mood nobody registered is an absence; a kind that saw none of
           * this is a FACT about where the thing happened — "0 story
           * mentions" on a refunds row is the reason somebody stops looking
           * for it in stories.
           *
           * REACH IS NOT ONE OF THEM AND NO LONGER SITS ON THIS LINE. It
           * was the fourth item here, separated by a rule, which made it
           * look like a fourth kind of interaction — the one thing it is
           * not. It has its own corner now; see the block after the chart.
           */
          el('div.mover-made', [
            ...kinds.map(([key, one, many]) => explain(
              el('span.mover-stat', [el('strong', count(row.made[key])), ` ${row.made[key] === 1 ? one : many}`]),
              `${count(row.made[key])} of the ${count(row.count)} were ${row.made[key] === 1 ? one + 's' : many}`)),
          ]),
        ].filter(Boolean)),
        /*
         * THE WINDOW'S OWN SHAPE, beside the sentence that describes it.
         *
         * No per-row axis: the panel states the window once. A row is a
         * line of reading and the chart is the end of that line, not a
         * thing pinned to the far side of the panel — see the measurement
         * over `.signal` in styles.css, which is the same mistake this
         * layout is built to avoid.
         */
        el('div.mover-chart', columns(row.points, {
          days: read.days,
          tone,
          unit: read.grain === 'week' ? 'mentions a week' : 'mentions',
          axis: false,
        })),
        /*
         * HOW FAR IT CARRIED — THE CORNER OF THE CARD, AT FIGURE SIZE.
         *
         * It is the combined following of the distinct accounts behind
         * those interactions, counted once each, so it is not additive
         * down the column and two rows about the same week can share most
         * of their reach. The word "estimated" is on the screen because
         * that is what it is.
         *
         * IT IS SET LARGE BECAUSE IT IS HALF THE SORT ORDER. The list is
         * ranked by count × reach, and a list ordered by a number it
         * whispers is a list nobody can argue with. Twenty-three comments
         * from accounts with nine hundred followers between them and
         * twenty-three from accounts with three million are the same count
         * and not the same morning — the figure in the corner is the only
         * thing on the row that says which one this is.
         *
         * Number over name, the order they are read in: the reason to set
         * a figure large is that it carries across the page, and a 13px
         * line above it makes the eye find the small thing first.
         */
        explain(el('div.mover-reach', [
          el('span.fig-n', compact(row.reach)),
          el('span.fig-k', 'estimated reach'),
        ]), 'The combined following of the accounts behind these, counted once each \u2014 '
          + 'an estimate of how many people could have seen them, not how many did.'),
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

