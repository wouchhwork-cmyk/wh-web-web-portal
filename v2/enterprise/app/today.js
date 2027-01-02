/**
 * Today — the first screen, and the only one that has to earn the tab.
 *
 * IT IS A BRIEFING, NOT A DASHBOARD, and that distinction is now load-bearing
 * because there is a Dashboard next door. This screen is for the person who
 * runs the account and opens it six times a day; it changes hourly and is
 * worthless tomorrow. The Dashboard is for the person who pays for it, on a
 * Monday. Collapsing them is how this whole category ends up with numbers too
 * slow to act on sitting next to work too urgent to measure.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE FOUR NUMBERS AT THE TOP ARE DECISIONS, NOT WORKLOADS.
 *
 * The first draft had "28 threads need a person" up there and it was dead
 * weight: it restates what the inbox already says and asks nobody for
 * anything. A number earns the top of this screen only if somebody would do
 * something DIFFERENT for having read it. So the test each tile passes:
 *
 *   1. somebody waiting on an answer         (reach, and the longest wait)
 *   2. work with nobody's name on it         (unowned, not unanswered)
 *   3. money sitting still                   (the pipeline)
 *   4. a question being asked at scale and not answered
 *
 * THE FIRST ONE WAS WRONG ONCE AND THE CORRECTION IS WORTH KEEPING. It used
 * to count down Meta's 24-hour API window — "followers you can still reach"
 * — which is a limit on what THIS PRODUCT may send and not a limit on the
 * business at all. The account can open the Instagram app and reply at hour
 * thirty. We had put our own constraint at the top of the screen and dressed
 * it as the customer's emergency.
 *
 * What is left is the clock that was always the real one: a third of people
 * expect an answer inside the hour, and a day of silence is where most of the
 * rest give up. That is true of every brand on every platform and owes
 * nothing to an API. The window still exists in the product, on the thread,
 * where it answers a different and much smaller question — can this be sent
 * from here, or does somebody have to open the app.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { MOODS } from '/shared/mood.js';
import { liveSection } from '/shared/live.js';
import {
  el, mount, panel, count, compact, plural, delta, meter, loading, badge, note, button,
  money, hours, pct, fig, figures, lede, well, landOn,
} from '/shared/ui.js';
import { questionRow } from '/shared/finding.js';


/**
 * THE SENTENCE UNDER THE MOOD BAR SAYS WHAT THE BAR SAYS.
 *
 * It used to assert, in fixed copy, that “Could not tell” was “the biggest
 * slice in almost every week” — printed directly beneath a bar where it was
 * THIRD OF FOUR at 16%, with Happy more than three times its size.
 *
 * A sentence the chart beside it contradicts does not cost you the sentence,
 * it costs you the chart. Somebody who notices has no way to tell which of
 * the two is wrong, and the only safe reading is to trust neither. Spending
 * that on the one category whose whole job is to admit what we could not
 * read is the worst trade available on this screen.
 *
 * THE REASON IS THE PART WORTH KEEPING, and it is true at any size: we do
 * not hide what we could not read, because hiding it would claim a
 * confidence this does not have. The SIZE is measured and said, so the words
 * and the picture cannot drift apart again — and on a week where it really
 * is the biggest slice, the sentence says that too, because it checked.
 */
function unclearLine(mood) {
  const total = MOODS.reduce((sum, m) => sum + (mood[m.key] ?? 0), 0);
  const unclear = mood.unclear ?? 0;
  /* `>=`, so a tie reads as the biggest rather than silently as not. */
  const biggest = total > 0 && MOODS.every((m) => m.key === 'unclear' || (mood[m.key] ?? 0) <= unclear);
  return '“Could not tell” is the honest answer to most short messages'
    + (total
      ? ` — ${pct(unclear / total)} of this week’s reading${biggest ? ', and the biggest slice of it' : ''}. `
      : '. ')
    + 'Hiding it would claim a confidence this does not have.';
}

const VERDICT = {
  worked: { label: 'It worked', tone: 'good' },
  moving: { label: 'Moving', tone: 'accent' },
  did_not: { label: 'It did not work', tone: 'bad' },
  unclear: { label: 'Could not tell', tone: null },
  untouched: { label: 'Nothing done yet', tone: 'warn' },
};

/*
 * THE DATE IS THE EYEBROW, and it is the one piece of chrome on this screen
 * that is not about the account. A briefing is worthless tomorrow — that is
 * the first sentence of this file — so the screen says which day it is the
 * briefing FOR, the way every briefing that has ever been printed does.
 */
const todayLine = () => new Date().toLocaleDateString('en-GB', {
  weekday: 'long', day: 'numeric', month: 'long',
});

page(
  {
    portal: 'enterprise',
    title: 'Today',
    eyebrow: [todayLine(), 'The briefing'],
    subtitle: 'What happened, and what it needs from you.',
    notices: true,
  },
  async ({ host }) => {
    /*
     * THE SCREEN PEOPLE LEAVE OPEN ALL DAY, and the one where staleness is
     * least visible: a briefing is numbers, and numbers from nine o'clock
     * look exactly like numbers from now. See `shared/live.js` — it says
     * how old this is and offers the new one rather than swapping it in
     * under somebody reading it.
     *
     * The count is deliberately absent here. A briefing is one object that
     * got different; "4 new" would be a figure invented to fill a sentence.
     */
    const draw = () => loading(host, () => data.brief.today(), (brief) => {
      const h = brief.headline;

      mount(host, [
        live.host,
        /*
         * THE FOUR NUMBERS, RANKED AND SET INTO THE PAGE.
         *
         * They were four tiles of identical width, identical weight and
         * identical border — which told a reader the four were equally
         * important, and they are not. They are in priority order in the
         * file and always were; the layout simply never said so, and every
         * reader re-ranked them by hand on every visit.
         *
         * `figures()` makes the first one dominant. The band behind them
         * is the one element on this screen allowed to break the column,
         * and it recedes rather than rises: these are the ground the
         * briefing is read against, not another card stacked on it.
         */
        figures([
          /*
           * WHO IS WAITING, FIRST.
           *
           * THIS TILE USED TO BE THE API WINDOW and that was a mistake worth
           * recording. It counted the followers we could "still reach" before
           * Meta's 24-hour limit shut, which reads as a customer deadline and
           * is nothing of the sort: the limit is on what WE may send through
           * the API. The business can open the Instagram app and reply at hour
           * thirty. Leading with it put our own plumbing at the top of the
           * screen and dressed it as somebody else's emergency — and the first
           * person to test it would have caught us.
           *
           * The service clock survives the correction intact, because it never
           * depended on Meta: a person who messaged two days ago has been
           * waiting two days whatever any API permits. The window is still
           * here, on the thread, as an operational note about where a reply
           * can be sent from (see `windowChip`).
           *
           * Reach rather than threads, for the same reason as everywhere else:
           * two days of silence toward 2.1M followers and two days of silence
           * toward twelve are not the same two days.
           */
          hero(
            compact(h.waiting.reach),
            /*
             * WHOSE FOLLOWERS. The word "followers" unqualified reads as the
             * business's own, and this number is routinely several times
             * larger than their audience — 3M against an account with 487k,
             * which looks like a bug until you work out it is the combined
             * reach of the people waiting. Three screens said "waiting" and
             * meant three different populations; each now says which.
             */
            h.waiting.reach === 1
              ? 'follower behind the people waiting'
              : 'followers behind the people waiting',
            /*
             * ──────────────────────────────────────────────────────────────
             * THE RULE ACROSS THE TOP OF THIS TILE, AND WHAT IT COSTS.
             *
             * `fig({ tone })` draws a 2px rule along the top of the column
             * — the only mark on this screen that says "this one is the
             * problem" without using a word (`.fig.warn::before` /
             * `.fig.bad::before`, css/editorial.css). The rule that system
             * rests on, written at that CSS: "the word under it settles
             * what it means; this is the redundant third signal."
             *
             * THE WORD WAS NOT THERE. The tone was set from
             * `overdueCount` and nothing in the tile's own three lines ever
             * mentioned overdue — the only sentence that did was a separate
             * red note four hundred pixels down the page, in a DIFFERENT
             * tone. One fact, two marks, two colours, neither explaining
             * the other.
             *
             * So the sentence names it, in the tile, and the tone matches
             * the severity of what it says. `bad` rather than `warn`
             * because this is not something that might go wrong: it is a
             * day of silence that has already happened. The separate note
             * is gone — it was the same fact a second time.
             * ──────────────────────────────────────────────────────────────
             */
            h.waiting.count
              ? `${count(h.waiting.count)} ${h.waiting.count === 1 ? 'conversation' : 'conversations'}, the oldest waiting ${hours(h.waiting.longestHours)}. `
                + (h.waiting.overdueCount
                  ? `${count(h.waiting.overdueCount)} of them ${h.waiting.overdueCount === 1 ? 'has' : 'have'} been waiting more than `
                    + `${hours(h.waiting.overdueHours)}, with ${compact(h.waiting.overdueReach)} ${plural(h.waiting.overdueReach, 'follower')} between them `
                    + '\u2014 the point most people stop expecting an answer at all.'
                  : `About ${pct(h.waiting.expectWithinHour)} of people expect an answer inside the hour, `
                    + 'and most of the rest do not ask twice.')
              : 'Nobody is waiting on you. Everything that arrived has been answered.',
            '/app/inbox.html?lane=all&sort=waiting',
            h.waiting.overdueCount ? 'bad' : null,
          ),

          /* UNOWNED, NOT UNANSWERED. A thread somebody is working on is fine;
           * a thread with no name against it is the one that falls through. */
          hero(
            count(h.unowned.count),
            h.unowned.count === 1 ? 'conversation nobody owns' : 'conversations nobody owns',
            h.unowned.count
              ? `No name against them, and ${compact(h.unowned.reach)} followers between them. `
                + 'Assign them to somebody and they stop being everybody’s problem.'
              : 'Everything still open has somebody’s name against it.',
            '/app/inbox.html?lane=all&assigned=none',
          ),

          hero(
            money(h.pipelineValue, h.currency),
            'waiting in unanswered offers',
            h.pipelineCount
              ? `${h.pipelineCount} inbound ${h.pipelineCount === 1 ? 'offer' : 'offers'} not yet agreed or declined. `
                + 'The only screen here where being slow has a number attached.'
              : 'Every offer that came in has been agreed or declined. Nothing is sitting still.',
            '/app/partnerships.html',
          ),

          /*
           * THE TILE STAYS WHEN THERE IS NO QUESTION TO NAME.
           *
           * The four tiles are the screen's frame and the frame does not
           * move: somebody who glances at the fourth position every morning
           * must find the same question there, or they have to read the
           * screen instead of scanning it. A tile that disappears on a quiet
           * week is also unreadable in the other direction — you cannot tell
           * "nothing is being asked twice" from "I have lost the permission"
           * or "it broke". So zero is stated, in words, in place.
           */
          hero(
            count(h.topQuestion.count),
            'asked the same thing, unanswered',
            h.topQuestion.label
              ? `“${h.topQuestion.label}” — asked by accounts with ${compact(h.topQuestion.reach)} followers between them. `
                + 'Most of these are a fact somebody already knows and nobody wrote down.'
              : 'Nothing is being asked repeatedly and left. The week one question starts repeating, '
                + 'it appears here and one saved reply answers all of it.',
            '/app/dashboard.html#questions',
          ),
        ]),

        /*
         * THE TEACHING, ONCE, AND THEN NEVER AGAIN.
         *
         * "Read top to bottom. They are in the order they matter." was the
         * subtitle of the findings section and it was printed every time
         * this screen was opened — which, for the person this screen is
         * written for, is six times a day for as long as they are a
         * customer. An instruction is read once and is furniture after
         * that, and furniture on a briefing is the thing the briefing is
         * competing with.
         *
         * So it is said once, properly, with everything somebody needs to
         * be told about how this screen is arranged — and then it is gone,
         * by their hand, for good.
         *
         * DIRECTLY UNDER WHAT IT IS ABOUT, and not further down. It was
         * below the well for one draft and read as a third caveat about the
         * figures in the sentence above it: a well and an info note are the
         * same slab in two rule colours, deliberately, and stacking them
         * made one object out of two unrelated ones. Up here it sits under
         * the four numbers it names, and the well stays next to the
         * sentence it qualifies.
         */
        firstRun('arrangement',
          'The four numbers above are the decisions, in the order they matter: who is '
          + 'waiting, what has nobody\u2019s name on it, what money is sitting still, and what '
          + 'is being asked over and over. They stay in those four places on a quiet week '
          + 'too, so a nought there means nought rather than nothing to report. Everything '
          + 'below them is in the order it matters as well, and every line of it is a door.'),

        /*
         * WHO, NOT HOW MUCH — and it belongs under the tiles rather than in
         * them, because it reframes all four rather than adding a fifth.
         *
         * Every number above counts items: threads, offers, repeats. This
         * one counts PEOPLE, and the two are routinely far apart — one
         * person with four open items is four threads and one
         * disappointment. It is the useful half of a customer directory this
         * product deliberately does not offer: knowing there are ten of
         * them, and how big they are between them, is the part that changes
         * what you do this morning.
         *
         * AND IT IS A SUM OF FOLLOWER COUNTS, SO IT SAYS FOLLOWERS. Every
         * one of these lines used to read "reaching 2.4M people between
         * them", which is a claim about who saw something and is not a
         * thing anybody can know — not us, and not Instagram's reporting on
         * somebody else's post. What we hold is how many people follow each
         * of these accounts, added up. Saying that is both shorter and
         * true, and it keeps the word "reach" for the one figure in the
         * product that is honestly named an estimate. A browsable list of everybody who has ever spoken to
         * you is not.
         *
         * THE REACH IS A FLOOR and says so. Instagram tells us nothing about
         * somebody who has never messaged us, follower count included, so
         * every unknown counts as nought in that sum. A figure that quietly
         * treats unknown as zero gets trusted and is then wrong.
         */
        lede([
          el('strong', `${count(h.people.count)} ${h.people.count === 1 ? 'person' : 'people'}`),
          ' have come to you, with ',
          el('strong', `${compact(h.people.reach)}+`),
          ' followers between them. ',
          h.people.waitingCount
            ? el('span', [
                el('strong', String(h.people.waitingCount)),
                h.people.waitingCount === 1 ? ' is waiting on an answer' : ' of them are waiting on an answer',
                `, with ${compact(h.people.waitingReach)}+ followers between them.`,
              ])
            : el('span', 'None of them is waiting on an answer.'),
        ].filter(Boolean)),

        /* THE CAVEAT IS NOT PART OF THE SENTENCE. It was a `.hint` span
         * inside the paragraph above, which put a 13px grey clause in the
         * middle of a line somebody is meant to read aloud. It belongs to
         * that sentence but it is not in it — which is exactly what a well
         * is for. */
        h.people.unknownReach
          ? well(`Instagram will not size ${h.people.unknownReach === 1
              ? 'one of them' : `${h.people.unknownReach} of them`}, so both figures are a floor.`)
          : null,

        /*
         * THE OVERDUE NOTE WAS DELETED, AND IT IS WORTH SAYING WHY.
         *
         * It carried a true and important sentence — those people have been
         * waiting past the point most of them stop expecting anything — and
         * it carried it a second time. The lead figure above already had a
         * coloured rule drawn across it for exactly this fact and no words
         * to go with it; a note four hundred pixels lower, in a different
         * tone, was not a second reader's chance to see it, it was the same
         * alarm ringing in two places and disagreeing with itself about how
         * bad it was. The sentence now lives under the number it is about.
         *
         * Nothing was lost in the move: the count, the threshold, the reach
         * and the consequence are all in the tile's own detail line.
         */

        panel('What we found', null,
          /* `.twocol`, which is what turns this into two columns — see the
             note at it. It was `.spread` until that name turned out to be
             two unrelated things. The list of outcomes below is NOT two
             columns: it is two rows, and a grid holding a full-width lead
             and one half-width row beside a hole is worse than a column. */
          el('ul.findings.twocol', brief.findings.map(finding))),

        /* THE LOOP, ON THE FIRST SCREEN. The published post-mortems on this
         * category all land in the same place: tools raise alarms and never
         * say what came of them, so people stop reading the alarms. */
        brief.responses.length
          ? panel('What you did about it', { hint: 'Last week’s findings, and whether what you did moved them.' },
              el('ul.findings', brief.responses.map(outcomeRow)))
          : null,

        panel('Questions nobody answered', { hint: 'The three with the largest estimated reach behind them. Every one is answerable.' },
          el('ul.questions', brief.questions.map(questionRow))),

        el('div.grid.split', [
          panel('Where it all went', { hint: 'Every lane carries its own normal, so a count means something.' },
            el('ul.lanes', brief.lanes.map(laneRow))),

          panel('How the week felt', { hint: 'Every message read, including the ones too short to read.' },
            el('div', [
              meter(MOODS.map((m) => ({ ...m, count: brief.mood[m.key] ?? 0 }))),
              el('p.hint', { style: 'margin:12px 0 0' }, unclearLine(brief.mood)),
            ])),
        ]),

        panel('Who is carrying what', null, el('ul.loadlist', loadRows(brief.team))),
      ].filter(Boolean));

      live.seen(brief);
    });

    /* DECLARED AFTER THE DRAW IT RELOADS. `draw` is a `const` arrow, and a
     * helper built above it that could fire its callback early would read
     * it before it exists — the class of bug that paints this screen red
     * and points the error at a line that looks fine. */
    const live = liveSection({
      noun: 'briefing',
      reload: () => { void draw(); },
      refetch: () => data.brief.today(),
    });

    await draw();
  },
);

/*
 * NO `title` ATTRIBUTE. It carried the same sentence the detail line prints
 * two rows down — the identical string, set twice, one copy invisible. On a
 * link it is worse than redundant: a tooltip over a thing whose whole job is
 * to be clicked.
 */
function hero(value, unit, why, href, tone) {
  return fig({ n: value, k: unit, d: why, href, tone });
}

/**
 * ══════════════════════════════════════════════════════════════════════════
 * SOMETHING SAID ONCE, TO A PERSON WHO HAS NOT SEEN THIS SCREEN BEFORE.
 *
 * NOT A NOTICE AND NOT A TOAST. The notice bar above is the API's business —
 * a permission lapsing, work with nobody on it — and those rows come and go
 * with the account's actual state. This is about the SCREEN, it is true on
 * the quietest week of the year, and it stops being worth reading the moment
 * it has been read once.
 *
 * LOCAL, NOT SESSION, AND THAT IS THE ONE REAL DECISION HERE. The notice bar
 * keeps its dismissals in `sessionStorage` on purpose, because an API will
 * eventually own which notices a person has dealt with and a prototype must
 * not pretend to have settled that. Nothing will ever own this one: it is a
 * preference belonging to a browser and a person, there is nothing on a
 * server to reconcile it with, and a teaching note that comes back every
 * time a tab is closed is a teaching note that has not been dismissed. So it
 * is `localStorage`, under a versioned key, and the version is how the copy
 * gets to change its mind later without re-teaching everybody.
 *
 * IT RETURNS `null` RATHER THAN AN EMPTY BOX once it has been seen, so the
 * surrounding `.filter(Boolean)` drops it and the page closes up with no gap
 * where it was.
 * ══════════════════════════════════════════════════════════════════════════
 */
const TAUGHT = 'v2.today.taught.1.';

function firstRun(key, text) {
  /*
   * A BROWSER THAT REFUSES STORAGE MUST NOT TAKE THE SCREEN WITH IT.
   * `localStorage` throws rather than returning null in a locked-down or
   * private context, and this is called while the briefing is being built.
   * Swallowed deliberately: the worst case is a teaching note that cannot
   * remember it was dismissed, which is the state it is in today anyway.
   */
  const read = () => { try { return localStorage.getItem(TAUGHT + key); } catch { return null; } };
  if (read() === '1') return null;

  const box = note('info', '');
  const dismiss = button('Got it', () => {
    try { localStorage.setItem(TAUGHT + key, '1'); } catch { /* see above */ }
    /* Taking the note away takes this button with it, so the keyboard would
     * land on <body> — at the top of the document, from a control halfway
     * down it. It goes to whatever the note was sitting in instead, which
     * is where the reader was. */
    const around = box.parentNode;
    box.remove();
    landOn(around);
  }, 'quiet.sm');
  /* Named for somebody who cannot see which box the button belongs to. */
  dismiss.setAttribute('aria-label', 'Got it \u2014 do not show this again');
  mount(box, [el('p', { style: 'margin:0 0 8px' }, text), dismiss]);
  return box;
}

/**
 * One finding. The tone carries a WORD as well as a colour, because a brief
 * read by hue alone is a brief some people cannot read, and this is the
 * screen somebody skims fastest.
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
              ? delta(100 + item.metric.change, 100, {
        goodWhen: item.tone === 'good' ? 'up' : item.tone === 'bad' ? 'down' : null,
      })
              : null,
          ].filter(Boolean))
        : null,
    ].filter(Boolean)),
    el('p.finding-headline', item.headline),
    el('p.finding-detail', item.detail),
    el('a.finding-action', { href: item.action.href }, [item.action.text, el('span', { 'aria-hidden': 'true' }, ' →')]),
  ]);
}

/**
 * A closed loop, said as a before-and-after.
 *
 * The number at open and the number now are MEASURED; the verdict is a
 * person's. Keeping both is the point — the numbers say what changed, the
 * person says whether that was them.
 */
function outcomeRow(response) {
  const v = VERDICT[response.verdict] || VERDICT.unclear;
  return el(`li.finding.${v.tone || 'info'}`, [
    el('div.finding-head', [
      badge(v.label, v.tone),
      el('span.finding-metric', [
        el('strong', count(response.countAtOpen)),
        el('span', '→'),
        el('strong', count(response.countNow)),
      ]),
    ]),
    el('p.finding-headline', response.moment ? response.moment.title : 'A moment'),
    /*
     * The fallback, for a closed finding nobody wrote a verdict on. Nought
     * gets a sentence rather than "0 things recorded against it", which is
     * the shape of line that tells somebody the screen is counting rather
     * than reading. Not the Dashboard's wording: that one says "not yet
     * closed", which is true there and false here — this list is closed
     * findings only.
     */
    el('p.finding-detail', response.verdictLine
      || (response.actions.length
        ? `${count(response.actions.length)} ${response.actions.length === 1 ? 'thing' : 'things'} recorded against it.`
        : 'Closed with nothing recorded against it.')),
    response.moment
      ? el('a.finding-action', { href: `/app/moment.html?m=${response.momentRefId}` },
          ['See what was done', el('span', { 'aria-hidden': 'true' }, ' →')])
      : null,
  ].filter(Boolean));
}

/**
 * One unanswered question.
 *
 * THE FIX IS NAMED ON THE ROW. A list of problems with no verb against any of
 * them is precisely what this category gets criticised for — "even when
 * meaningful observations surface, the tools rarely provide guidance on what
 * to do with the information."
 */

function laneRow(lane) {
  return el('li', [
    el('a.lanerow', { href: `/app/inbox.html?lane=${lane.key}` }, [
      el('span.lanerow-main', [
        el('strong', lane.name),
        el('span', lane.line),
      ]),
      el('span.lanerow-n', [
        el('strong', count(lane.count)),
        /* A lane with no good or bad about it moves without a verdict,
         * rather than defaulting into the alarm colour. */
        delta(lane.count, lane.previous, {
          goodWhen: lane.tone === 'good' ? 'up' : lane.tone === 'bad' ? 'down' : null,
        }),
      ]),
    ]),
  ]);
}

/*
 * SCALED TO THE BUSIEST PERSON IN THE LIST, NOT TO A NUMBER NOBODY CHOSE.
 *
 * `person.open / 25` was a magic ceiling with two faults. It is arbitrary —
 * nothing on this screen or in the data says 25 — and it collapses exactly
 * when the screen matters most: the week everybody is over 25, every bar is
 * full, and the panel headed "Who is carrying what" answers "all the same
 * amount". The comment above it says the point is the COMPARISON between
 * colleagues, and a comparison has to be against the people being compared.
 *
 * The busiest person's bar is full and everybody else is a fraction of it.
 * A team with nothing open gets no bars rather than a row of full ones,
 * because dividing by nought is how an empty queue comes out looking like
 * a crisis.
 */
function loadRows(team) {
  const busiest = Math.max(0, ...team.map((p) => p.open || 0));
  return team.map((person) => loadRow(person, busiest));
}

function loadRow(person, busiest) {
  /* A bar rather than a number, because the point is the comparison
   * between colleagues and not any one person's total. */
  const share = busiest > 0 ? (person.open || 0) / busiest : 0;
  return el('li.loadrow', [
    el('span.loadrow-name', person.name),
    /*
     * HIDDEN FROM THE READER WHO IS NOT LOOKING AT IT. The bar is a second
     * drawing of the number sitting immediately to its right, so announcing
     * it would read the same fact twice with no way to tell which was which.
     */
    el('span.loadrow-bar', { 'aria-hidden': 'true' },
      el('span', { style: `width:${(share * 100).toFixed(1)}%` })),
    el('span.loadrow-n', [
      el('strong', String(person.open)),
      el('span', ` open · oldest ${person.oldestHours}h · ${person.handledToday} done today`),
    ]),
  ]);
}
