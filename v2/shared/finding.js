/**
 * ══════════════════════════════════════════════════════════════════════════
 *  A FINDING, AND THE PARTS BOTH KINDS OF FINDING ARE MADE OF
 * ══════════════════════════════════════════════════════════════════════════
 *
 * There are two pages behind the one list on Signals — `moment.html` for a
 * topic the Eye spotted, `word.html` for a word somebody asked to be
 * counted — and they are the same page. A watched word is measured exactly
 * as a spotted topic is: the same four moods, the same window, the same
 * split by kind, the same accounts behind it, the same interactions. The
 * only real difference is WHO ASKED FOR IT TO BE COUNTED, and that is one
 * chip.
 *
 * They drifted anyway, because they were written apart. The moment page had
 * a mood breakdown, a case file, a driver table and a sample; the word page
 * had none of those and a button to the inbox instead. Somebody following
 * two rows out of one list landed on two different products.
 *
 * SO THE SECTIONS LIVE HERE AND THE PAGES COMPOSE THEM. Not in `ui.js`,
 * which is the generic kit and knows nothing about what this product sells;
 * not in `gallery.js`, which is the domain layer but is five thousand lines
 * and is loaded by screens that have no findings on them. A third file, the
 * way `mood.js` is a third file, and for the same reason: two page entry
 * modules cannot import each other without running each other's `page()`.
 *
 * Everything in here takes a plain object and returns a node. Nothing in
 * here fetches; the pages hand it what they read and hand it back the
 * callbacks for anything that writes.
 */
import {
  el, mount, stacked, meter, count, compact, plural, panel, explain, badge, time,
  button, form, input, toast, confirmDialog, fig, figures, avatar, hours,
} from '/shared/ui.js';
import { MOODS } from '/shared/mood.js';
import {
  mentionTile, storyTile, conversationTile, starButton, partnerControl, hasAccount,
  menuButton, handleActions, bulkStrip, bulkTick, filterBar,
} from '/shared/gallery.js';

/**
 * A HANDLE IS A WAY IN, and `.wholink` is the product's handle link. It
 * carries no padding on purpose: it is one of the two deliberate WCAG 2.5.8
 * exceptions, a link constrained by the line-height of the text beside it.
 * Padding it to 24px would push the follower column off the driver row and
 * break the one alignment that table is read down.
 */
function whoLink(handle, children) {
  return el('a.wholink', { href: `/app/person.html?h=${encodeURIComponent(handle)}` }, children);
}

/**
 * The verdicts a person may give. `unclear` is on the list deliberately — a
 * closing form that only offers "it worked" and "it did not" collects
 * optimism, because the honest answer to most of these is that something
 * else changed at the same time.
 */
const VERDICT = {
  worked: { label: 'It worked', tone: 'good' },
  /*
   * `tone: 'accent'` WAS A TONE THAT DOES NOT EXIST. The badge takes
   * good / warn / bad / info and there is no `.badge.accent` rule anywhere,
   * so "Moving" has been asking for a colour and silently rendering plain
   * since this table was written — a lie in the source that the next reader
   * would have trusted. The plain rendering is also the right one: "moving"
   * means somebody has started and the numbers have not settled, which is
   * not a status worth one of four reserved colours. The word says it.
   */
  moving: { label: 'Moving', tone: null },
  did_not: { label: 'It did not work', tone: 'bad' },
  unclear: { label: 'Could not tell', tone: null },
  untouched: { label: 'Nothing done yet', tone: 'warn' },
};

/* ═════════════════════════════════════════════════════════════════════════
   THE HEAD — whose finding this is
   ═════════════════════════════════════════════════════════════════════════ */

/**
 * THE CHIPS ABOVE THE NAME, AND THE ONE LINE UNDER THEM.
 *
 * `kind` is the whole difference between the two pages, said in one word in
 * the first slot on both. Everything after it is the same shape: a standing
 * verdict, when it started and whose it is, then the one sentence about
 * what this thing is.
 *
 * NO SECOND HEADLINE. The masthead already prints the name, via `setTitle`,
 * at 30px. Restating it here put the same string on the page twice within
 * 220px, the second time SMALLER than every section heading below it, which
 * inverts the hierarchy on a page that exists to be skimmed.
 */
export function findingHead({ kind, tone, statusLabel, statusTone, since, startedAt, by, line }) {
  return el(`div.momenthead${tone ? `.${tone}` : ''}`, [
    el('div.momenthead-top', [
      badge(kind === 'spotted' ? 'Spotted' : 'Watched'),
      badge(statusLabel, statusTone ?? null),
      el('span.hint', [since, ' ', time(startedAt), by ? ` by ${by}` : '']),
    ]),
    el('p', line),
  ]);
}

/* ═════════════════════════════════════════════════════════════════════════
   THE FIGURES — how big, how far from normal, how far it carried
   ═════════════════════════════════════════════════════════════════════════ */

/**
 * THREE FIGURES, RANKED, AND THE SAME THREE ON BOTH PAGES.
 *
 * The word page carried two, on the argument that "a word has no drivers,
 * so there is no reach". It has drivers now and always did — the accounts
 * that said it — and leaving the third off meant the one list on Signals
 * sorted by a number that one of its two destination pages refused to
 * print. A reader could not check the order they were looking at.
 *
 * THE THIRD IS ESTIMATED AND THE WORD IS ON IT. Nobody has a count of
 * people who saw this — not us, not Instagram's reporting for somebody
 * else's post. What we have is the combined following of the accounts
 * involved, counted once each, which is a CEILING. It is the one figure in
 * the row that is not measured, sitting between two that are, so it is the
 * one that has to carry the caveat.
 */
export function findingFigures(finding, { countLabel, countDetail = null, liftLabel, liftDetail }) {
  const lift = finding.baseline > 0
    ? Math.round((finding.count / finding.baseline) * 10) / 10
    : null;
  return figures([
    fig({
      n: count(finding.count ?? 0),
      k: countLabel,
      d: countDetail,
      /*
       * THE BREAKDOWN BELONGS TO THE FIGURE IT BREAKS DOWN.
       *
       * "64 mentions · 38 story mentions · 38 direct messages" used to sit
       * on its own line a hundred and sixty pixels BELOW this row, in 12px
       * grey, attached to nothing. It is the lead figure's own detail — the
       * three numbers sum to it exactly — and three things went wrong by
       * printing it apart.
       *
       * It read as a fourth, smaller statistic rather than as the inside of
       * the first one. The lead column, which is the widest on the row by
       * design, had NOTHING under its number while both of its neighbours
       * carried a sentence, so the row ran a hundred pixels of white down
       * its left third and the whole card sat lopsided to the right. And
       * the sum was unverifiable at a glance: nobody checks 64+38+38
       * against a number that is not beside it.
       *
       * Underneath it, all three of those fix themselves.
       */
      extra: madeOf(finding),
    }),
    fig({ n: lift ? `${lift}\u00d7` : '\u2014', k: liftLabel, d: liftDetail }),
    fig({
      n: finding.reach ? compact(finding.reach) : '\u2014',
      k: 'estimated reach',
      /* TRIMMED, NOT SOFTENED. The caveat is the reason this figure is
         allowed on the page at all, so every word of it that carries
         meaning stays; what went is the words that did not. Three lines of
         small print under one of three figures makes the row bottom-heavy
         at the end a reader arrives at last. */
      d: 'Combined following of the accounts behind it, counted once each \u2014 '
        + 'a ceiling on who could have seen it, not a count of who did.',
    }),
  ]);
}

/**
 * WHAT THE COUNT IS MADE OF — the same three kinds the row on Signals
 * carries, so a reader who pressed a row finds the figures they pressed
 * rather than a second set that almost matches. The three sum to the count
 * exactly, which is why this is a breakdown and not a second tally.
 *
 * ZEROES ARE PRINTED. A kind that saw none of this is a FACT about where
 * the thing happened — "0 story mentions" on a refunds finding is the
 * reason somebody stops looking for it in stories.
 */
function madeOf(finding) {
  const made = finding.made;
  if (!made) return null;
  const kinds = [
    ['mentions', 'mention', 'mentions'],
    ['stories', 'story mention', 'story mentions'],
    ['dm', 'direct message', 'direct messages'],
  ];
  return el('div.mover-made.madeof', kinds.map(([key, one, many]) => explain(
    el('span.mover-stat', [el('strong', count(made[key] ?? 0)), ` ${made[key] === 1 ? one : many}`]),
    `${count(made[key] ?? 0)} of the ${count(finding.count)} were ${made[key] === 1 ? `${one}s` : many}`)));
}

/* ═════════════════════════════════════════════════════════════════════════
   THE WINDOW — bars split by how they sounded
   ═════════════════════════════════════════════════════════════════════════ */

/**
 * Plain columns in one colour answered "how much", which is the question
 * the reader arrived already knowing the answer to — the list they came
 * from printed it, in the corner of the row they pressed. What a page is
 * for is the shape underneath: a week that doubled because people are
 * delighted and a week that doubled because people are furious are the same
 * seven columns in one colour and are not the same week.
 *
 * THE KEY IS A `meter()` AND NOT THE CHART'S OWN LEGEND, because the meter
 * is the same four labels WITH their totals, and generating a numberless
 * copy directly above it would be the same row of words printed twice. It
 * also means the two cannot disagree: the proportions in the bar and the
 * heights of the stacks are summed from the same buckets.
 *
 * AND THE TOTALS FOLLOW THE RANGE. They used to come off the finding
 * itself — the recorded week — which was right while the chart was also a
 * week and became a quiet lie the moment the chart could show a year: the
 * reader changes the window, the bars change, and a row of counts under
 * them does not. Summing the buckets is the only version of this that
 * cannot drift.
 */
export function findingChart(read) {
  const buckets = read.mood ?? [];
  const totals = Object.fromEntries(MOODS.map((m) => [m.key, 0]));
  for (const bucket of buckets) {
    if (!bucket) continue;
    for (const m of MOODS) totals[m.key] += bucket[m.key] ?? 0;
  }
  const whole = MOODS.reduce((sum, m) => sum + totals[m.key], 0);

  return el('div.findingbars', [
    stacked(buckets, MOODS, {
      unit: read.grain === 'week' ? 'that week' : 'that day',
      legend: false,
    }),
    /* Nothing counted in this window is its own state and does not get a bar
       of four zeroes, which draws as one flat grey slab and reads as "all
       neutral". */
    whole
      ? meter(MOODS.map((m) => ({ ...m, count: totals[m.key] })))
      : el('p.hint', 'Nothing was counted in this stretch.'),
  ]);
}

/* ═════════════════════════════════════════════════════════════════════════
   WHO DROVE IT
   ═════════════════════════════════════════════════════════════════════════ */

/**
 * EVERY HANDLE ON THIS SCREEN IS A WAY IN.
 *
 * "Who drove it" is the finding this page exists for, and the next question
 * a person has about any row of it — is this a regular, have they
 * complained before, did we ever answer them — is the whole of the person
 * page. Both lists printed the handle as a bare `<strong>`, so the one
 * screen in the product that NAMES twenty accounts was the one screen that
 * would not open any of them.
 */
function driverRow(driver) {
  return el('li.driver', [
    avatar(driver.handle),
    el('span.driver-who', [
      whoLink(driver.handle, el('strong', driver.handle)),
      /* NOT THE ACCENT. `badge(…, 'info')` paints the accent tint, and a
         driver table is up to twenty rows: I0.7 allows one accented element
         per region and this would have spent it twenty times on a platform
         fact nobody acts on. The word is the signal. */
      driver.isVerified ? badge('verified', null) : null,
    ].filter(Boolean)),
    el('span.driver-reach', [el('strong', compact(driver.followerCount)), el('span', 'followers')]),
    /* "3×" is shorthand for a unit the row never names. Three what — three
       posts, three times the baseline, three days? */
    el('span.driver-posts', `${driver.posts} ${driver.posts === 1 ? 'post' : 'posts'}`),
  ]);
}

/**
 * THE SENTENCE THAT TURNS A TABLE INTO A FINDING, said in words, because
 * the whole point is that the numbers alone were being misread. A table of
 * four accounts with two million followers between them and a table of
 * nineteen with nine hundred are the same table; the line over it is what
 * says which one somebody is looking at.
 */
function driverNote(drivers) {
  const reach = drivers.reduce((sum, d) => sum + (d.followerCount ?? 0), 0);
  if (reach < 5000) {
    return 'Read the follower column before you read anything else. This is a handful of very '
      + 'small, very new accounts posting repeatedly — not your audience.';
  }
  const most = drivers[0];
  if (most && reach > 0 && most.followerCount / reach > 0.6) {
    return `Ordered by following. ${most.handle} alone is more than half of it — one account, `
      + 'not a crowd, and one conversation rather than a campaign.';
  }
  return 'Ordered by following. One account posting three times carries further than thirty '
    + 'posting once.';
}

/*
 * AND WHAT THIS TABLE IS NOT, said once, under it.
 *
 * The section below lists places — somebody else's post, somebody's whole
 * account — and for a while it listed these same accounts instead, sorted
 * by volume rather than by reach. Two headings, one table. The fix was in
 * the data, but the line survives it: "who" and "where" are genuinely
 * different questions and a reader arriving at a page of lists is owed one
 * sentence saying which one they are looking at.
 */
function driverAside() {
  return el('p.hint.drivers-aside',
    'Who is saying it. Where it is landing is a different question \u2014 that is '
    + 'the section below, and the two rarely have the same answer at the top.');
}

/*
 * SIX ON THE PAGE AND THE REST A PRESS AWAY.
 *
 * The table used to print every account behind a finding, which was four
 * rows while the fixtures held four. The real shape of a finding is one or
 * two accounts that carry it and a long tail that does not: eighteen rows
 * on packaging, nine of them under a thousand followers. Printing all of
 * them puts fourteen rows nobody reads between the sentence that says what
 * the table means and the next section of the page.
 *
 * Six, because the cut has to be below the shape the note describes. The
 * line over the table says things like "@thecoffeearchive alone is more
 * than half of it" and "one account posting three times carries further
 * than thirty posting once" — claims about the HEAD of the distribution —
 * and a cut at two or three would leave the reader unable to check the
 * claim against the thing it is about. Six shows the shoulder as well as
 * the head.
 *
 * THE NOTE AND THE FIGURE ARE COMPUTED OVER ALL OF THEM, never over the six.
 * A table that says "more than half" about a sum of six rows when there are
 * eighteen is a lie that takes a week to notice.
 */
const DRIVERS_SHOWN = 6;
/* Eight in the dialog: it sits at a fixed width over a page that is still
   there, so it has to end well above the fold on a short laptop. */
const DRIVERS_PAGE = 8;

export function driversPanel(finding) {
  const all = finding.drivers ?? [];
  if (!all.length) return null;
  const head = all.slice(0, DRIVERS_SHOWN);
  const rest = all.length - head.length;
  return panel('Who drove it', driverNote(all), el('div', [
    el('ul.drivers', head.map(driverRow)),
    rest ? driverRest(all, rest) : null,
    driverAside(),
  ].filter(Boolean)));
}

function driverRest(all, rest) {
  const open = el('button.link', { type: 'button' }, `See all ${count(all.length)} \u2192`);
  open.onclick = () => allDrivers(all);
  return el('p.drivers-rest', [
    el('span.hint', `${count(rest)} more ${rest === 1 ? 'account' : 'accounts'} behind these, `
      + 'all of them smaller.'),
    open,
  ]);
}

/**
 * ALL OF THEM, A PAGE AT A TIME.
 *
 * A PAGE AND NOT A SCROLLING BOX, for the reason the list pager already
 * gives: "the second page" is a thing somebody can point at and a scroll
 * position is not. The verbs name the ORDER rather than the direction —
 * the rows are sorted by following, so the way back is to bigger accounts
 * and the way on is to smaller ones. "Newer"/"Older" would be borrowed
 * from a list sorted by time and would quietly teach the wrong thing about
 * how this one is sorted.
 *
 * It reuses `confirmDialog` rather than growing a second modal: the three
 * ways out, the focus handling and the backdrop are already right there and
 * are the part that is easy to get wrong. There is nothing to confirm, so
 * there is one button and it says Done.
 */
function allDrivers(drivers) {
  let from = 0;
  const list = el('ul.drivers');
  const foot = el('div.pager');

  /* Where the keyboard goes on a page turn, and why the caller has to say
     — see the note on `allPlaces`. */
  const paint = (want = null) => {
    const shown = drivers.slice(from, from + DRIVERS_PAGE);
    mount(list, shown.map(driverRow));

    const bigger = button('\u2190 Bigger', () => { from = Math.max(0, from - DRIVERS_PAGE); paint('bigger'); }, 'quiet');
    const smaller = button('Smaller \u2192', () => { from += DRIVERS_PAGE; paint('smaller'); }, 'quiet');
    bigger.disabled = from === 0;
    smaller.disabled = from + DRIVERS_PAGE >= drivers.length;
    mount(foot, [
      bigger,
      el('span.pager-at', `${count(from + 1)}\u2013${count(from + shown.length)} of ${count(drivers.length)}`),
      smaller,
    ]);
    if (want === 'bigger') (bigger.disabled ? smaller : bigger).focus();
    if (want === 'smaller') (smaller.disabled ? bigger : smaller).focus();
  };
  paint();

  return confirmDialog({
    title: 'Who drove it',
    body: [driverNote(drivers), list, foot],
    confirmText: 'Done',
    cancelText: '',
    tone: '',
    wide: true,
  });
}

/* ═════════════════════════════════════════════════════════════════════════
   WHERE IT IS PILING UP
   ═════════════════════════════════════════════════════════════════════════

   THE SECTION THAT TURNS A FINDING INTO A PLACE TO GO.

   What came before this was a block called "The post it hangs off": one
   post, its caption, its likes and its comments, as three lines of text.
   It was true and it was the wrong shape twice over. A finding rarely
   hangs off one post — the packaging change was a teaser, a reveal and a
   follow-up — and the post it hung off was printed exactly as loudly
   whether it was carrying the whole conversation or none of it. Three
   lines of prose cannot be scanned, cannot be ranked and cannot be acted
   on, so somebody reading it still had to open all three to find out which
   one needed them.

   THE OBJECTIVE, IN ONE SENTENCE: spot the post or the account carrying
   more of this than it should, without working it out by hand.

   Everything on these cards is something the business can check. The count
   is comments, or times said. The multiple is against an even share and
   the section says so in words. The unanswered figure is a count of
   comments with no reply from this product, and it is a chip and not the
   alarm — see the note on it below. */

/* How many of each kind stand on the page. Five, because this is a
   shortlist and not a table: it exists to be read at a glance and then
   acted on, and the sixth row is already past where a glance ends. */
const PLACES_SHOWN = 5;
/* Four in the dialog, which is two rows of two at the width a dialog can
   honestly take — see `.modal-wide`. Six stacked into one column and
   made a dialog taller than the window. */
const PLACES_PAGE = 4;

export function placesPanel(finding) {
  const places = finding.places;
  const posts = places?.posts ?? [];
  const elsewhere = places?.elsewhere ?? [];
  const dm = finding.made?.dm ?? 0;
  if (!posts.length && !elsewhere.length) return null;

  const host = el('div.findinggrids');
  mount(host, [
    posts.length
      ? placeGroup('On your posts', postsNote(posts), posts, postCard, 'posts')
      : null,
    elsewhere.length
      ? placeGroup('Off your posts', elseNote(elsewhere), elsewhere, elseCard, 'elsewhere')
      : null,
    /*
     * THE PART WITH NO PLACE, SAID IN A SENTENCE.
     *
     * On the collaboration finding ten of twelve are direct messages and on
     * refunds it is twenty-four of twenty-eight, so a section called "where
     * it is piling up" that only lists posts is, on those findings, leaving
     * out almost all of it. A message has no post to go and read, which is
     * a fact and not a gap — so it is a line, not an invented card, and it
     * says where the rest of it actually is.
     */
    dm ? placesRemainder(dm) : null,
  ].filter(Boolean));

  return panel('Where it is piling up', placesNote(places), host);
}

function placesRemainder(dm) {
  return el('p.hint.places-rest', [
    `${count(dm)} of these came in as ${dm === 1 ? 'a direct message' : 'direct messages'}. `
    + `${dm === 1 ? 'It has' : 'They have'} no post behind `
    + `${dm === 1 ? 'it' : 'them'} — `,
    el('a', { href: '/app/inbox.html?lane=all' }, 'the inbox'),
    ` is where ${dm === 1 ? 'it is' : 'they are'}.`,
  ]);
}

/**
 * THE SENTENCE THAT DEFINES "EXPECTED", ON THE PAGE AND NOT IN A TOOLTIP.
 *
 * A multiple with no stated baseline is a number somebody either trusts
 * blindly or ignores, and both are worse than not showing it. It is one
 * clause and it is exact, so nobody has to guess whether it is against
 * last week, against the account's own normal, or against a model.
 *
 * AND THE FIRST CLAUSE SAYS WHAT THIS SECTION IS NOT. Directly above it is
 * a table of accounts, and for a while this one was that table again under
 * a second heading. Saying "where, not who" in the first six words is the
 * cheapest possible guard against anybody reading it that way again.
 */
function placesNote(places) {
  const base = 'Where it is collecting \u2014 which is not the same question as who is '
    + 'saying it. Expected is an even share: if this landed on four places, each would '
    + 'be expected to carry about a quarter of it. Anything well past that is a place '
    + 'to go rather than a number to read.';
  if (!places?.hot) return base;
  return `${base} ${places.hot === 1 ? 'One place is' : `${count(places.hot)} places are`} `
    + 'past it right now.';
}

function postsNote(posts) {
  const open = posts.reduce((sum, post) => sum + (post.unanswered ?? 0), 0);
  if (!open) return 'Ranked by comments. Every one of them has been answered.';
  return `Ranked by comments. ${count(open)} of those comments have had no reply `
    + 'through this product — one typed in the Instagram app does not count here, '
    + 'so that is a floor and not a verdict.';
}

/**
 * THE NOTE THAT CARRIES THE WHOLE POINT OF THE SECTION.
 *
 * `voices` is in it deliberately and in words, because the number on the
 * card is meaningless without it: twenty-two mentions from one account is
 * that account having a day, and twenty-two from nine is a room. The first
 * is a person to answer and the second is a place to go, and they are told
 * apart nowhere else in this product.
 */
function elseNote(rows) {
  const top = rows[0];
  const lead = 'Posts and accounts that are not yours. Ranked by how much of this '
    + 'landed on each.';
  if (!top?.hot) return `${lead} Nothing out here is far out of line with the rest.`;
  const who = top.kind === 'account'
    ? `spread across ${count(top.across ?? 0)} of ${top.handle}\u2019s own posts and stories`
    : `under one post of ${top.handle}\u2019s, from `
      + `${count(top.voices ?? 0)} different ${top.voices === 1 ? 'account' : 'accounts'}`;
  return `${lead} ${count(top.count)} of them landed ${who} \u2014 `
    + `${top.times}\u00d7 what an even share would be, and nothing you publish moves it.`;
}

function placeGroup(head, line, rows, card, kind) {
  const shown = rows.slice(0, PLACES_SHOWN);
  const rest = rows.length - shown.length;
  return panel(`${head} (${count(rows.length)})`, line, el('div', [
    el('div.placegrid', shown.map(card)),
    rest ? placeRest(head, rows, rest, card, kind) : null,
  ].filter(Boolean)));
}

function placeRest(head, rows, rest, card, kind) {
  const open = el('button.link', { type: 'button' }, `See all ${count(rows.length)} →`);
  open.onclick = () => allPlaces(head, rows, card);
  const noun = kind === 'posts' ? 'of yours' : (rest === 1 ? 'place' : 'places');
  return el('p.drivers-rest', [
    el('span.hint', `${count(rest)} more ${noun} behind these, each carrying less.`),
    open,
  ]);
}

/* The same dialog the driver table opens, for the same reason: a shortlist
   that cannot be opened is a shortlist somebody has to leave the page to
   get past, and leaving the page loses the filter they set on the way in. */
function allPlaces(head, rows, card) {
  let from = 0;
  const grid = el('div.placegrid');
  const foot = el('div.pager');

  /*
   * THE PAGE TURNS UNDER THE BUTTON THAT TURNED IT, and the caller says
   * which one rather than this reading `document.activeElement` back.
   *
   * Reading it back was the obvious way and it does not work: `paint`
   * destroys the button that was pressed, and where focus lands when a
   * focused node is removed from inside an open `<dialog>` is not the
   * body — it is the dialog, or the dialog's default button. So the "has
   * focus been orphaned?" test came back false, nothing was refocused,
   * and every page turn quietly dropped the keyboard onto Done. A probe
   * reading `activeElement` after a real press caught it; nothing that
   * only checks what is on screen would have.
   */
  const paint = (want = null) => {
    const shown = rows.slice(from, from + PLACES_PAGE);
    mount(grid, shown.map(card));
    const back = button('← Busier', () => { from = Math.max(0, from - PLACES_PAGE); paint('back'); }, 'quiet');
    const on = button('Quieter →', () => { from += PLACES_PAGE; paint('on'); }, 'quiet');
    back.disabled = from === 0;
    on.disabled = from + PLACES_PAGE >= rows.length;
    mount(foot, [
      back,
      el('span.pager-at', `${count(from + 1)}–${count(from + shown.length)} of ${count(rows.length)}`),
      on,
    ]);
    /* The verb keeps the keyboard where it can keep pressing — and when
       the one that was pressed has run out, the other one takes it. */
    if (want === 'back') (back.disabled ? on : back).focus();
    if (want === 'on') (on.disabled ? back : on).focus();
  };
  paint();

  return confirmDialog({
    title: head,
    body: [grid, foot],
    confirmText: 'Done',
    cancelText: '',
    tone: '',
    wide: true,
  });
}

/**
 * THE FIGURE IN THE CORNER, the shape the Signals list uses: the number
 * over the word it is a number of. The multiple sits beside it only when
 * the place is over the line, because "1×" on every row in a flat
 * distribution is noise that makes the one row at 3.9× harder to see.
 *
 * `under` is the second line, and on an outside place it is the one that
 * stops the card reading as a person: "from 9 accounts" under a count of
 * 22 is the difference between a place and somebody having a day.
 */
function placeCount(row, noun, under = null) {
  return el(`div.place-n${row.hot ? '.hot' : ''}`, [
    el('strong', count(row.count)),
    el('span', noun),
    under ? el('span.place-by', under) : null,
    row.hot && row.times !== null ? el('span.place-x', `${row.times}× expected`) : null,
  ].filter(Boolean));
}

function postCard(post) {
  return el(`div.placetile${post.hot ? '.hot' : ''}`, [
    el('div.placetile-head', [
      el('span.placekind', post.mediaType === 'reel' ? 'Your reel' : 'Your post'),
      time(post.publishedAt),
    ]),
    /* The caption is the only way anybody recognises which post this is,
       so it is the line the card is read by and it is a way in, not a label. */
    el('p.placetile-cap.said.quoted',
      el('a.wholink', { href: `/app/posts.html?p=${post.refId}` }, `“${post.caption}”`)),
    /* LIKES ONLY. The comment count was on this line AND in the figure at
       the foot of the same card, nine lines apart — the same number twice
       on a card 280px wide, which makes a reader check whether they are
       the same number. The figure is the one the ranking is by, so the
       figure keeps it. */
    el('p.hint.placetile-stats', `${count(post.likeCount)} ${plural(post.likeCount, 'like')}`),
    /*
     * UNANSWERED IS A CHIP AND NOT THE ALARM, deliberately.
     *
     * `answered` is observed — it means a reply left through this product.
     * Somebody replying in the Instagram app is invisible to us, so a high
     * number here can mean "nobody has answered these" or can mean "they
     * answer on their phone". Those are opposite facts and we cannot tell
     * them apart, so it is shown as a number and is never what makes a
     * card say it is carrying more than its share. Flagging a business for
     * a gap that is our blind spot and not theirs would be putting our own
     * plumbing on their screen.
     */
    post.unanswered ? badge(`${count(post.unanswered)} with no reply from here`, 'warn') : null,
    el('div.placetile-foot', [
      placeCount(post, post.commentCount === 1 ? 'comment' : 'comments'),
      menuButton([
        { label: 'Read the comments', href: `/app/posts.html?p=${post.refId}` },
        post.permalink ? { label: 'See it on Instagram', href: post.permalink, external: true } : null,
      ], { drop: 'up' }),
    ]),
  ].filter(Boolean));
}

/**
 * A PLACE WE DO NOT OWN.
 *
 * One card shape for both kinds, because they answer the same question and
 * splitting them into two grids would put a three-card row above a two-card
 * row for no reason a reader could name. What differs is the middle: a post
 * is recognised by its caption, an account by how much of their stuff it is
 * spread over.
 *
 * NO "SEE IT ON INSTAGRAM". The platform hands over a mention under
 * somebody else's media without a link to that media, so the button would
 * have nowhere to go. The way in is the mentions we actually hold, and the
 * owner's page.
 */
function elseCard(place) {
  const post = place.kind === 'post';
  return el(`div.placetile${place.hot ? '.hot' : ''}`, [
    el('div.placetile-head', [
      avatar(place.handle),
      el('span.placetile-who', [
        whoLink(place.handle, el('strong', place.handle)),
        place.isVerified ? badge('verified', null) : null,
      ].filter(Boolean)),
    ]),
    el('div.placetile-head.placetile-sub', [
      el('span.placekind', post ? 'Their post' : 'Their account'),
      post && place.publishedAt ? time(place.publishedAt) : null,
    ].filter(Boolean)),
    post
      ? el('p.placetile-cap.said.quoted', `“${place.caption}”`)
      : el('p.placetile-cap.placetile-across',
          `Across ${count(place.across ?? 0)} of their own posts and stories — `
          + 'no single one of them is carrying it.'),
    el('p.hint.placetile-stats', place.followerCount
      ? `${compact(place.followerCount)} ${plural(place.followerCount, 'follower')}`
      : 'Following not shown by the platform'),
    place.unanswered
      ? badge(`${count(place.unanswered)} with no reply from here`, 'warn')
      : null,
    el('div.placetile-foot', [
      placeCount(place, place.count === 1 ? 'landed here' : 'landed here',
        post
          ? `from ${count(place.voices ?? 0)} ${place.voices === 1 ? 'account' : 'accounts'}`
          : null),
      menuButton([
        { label: 'Read what landed here',
          href: `/app/mentions.html?q=${encodeURIComponent(place.handle)}` },
        { label: `Everything from ${place.handle}`,
          href: `/app/person.html?h=${encodeURIComponent(place.handle)}` },
      ], { drop: 'up' }),
    ]),
  ].filter(Boolean));
}


/* ═════════════════════════════════════════════════════════════════════════
   THE LOOP — what was done, and whether it moved
   ═════════════════════════════════════════════════════════════════════════ */

/**
 * THE HALF OF THIS CATEGORY THAT IS MISSING EVERYWHERE, and the half that
 * gets a tool renewed.
 *
 * The post-mortems on social listening all land in the same place: tools
 * raise alarms and then "rarely provide guidance on what to do with the
 * information", so after a month the reports go unread. A finding that is
 * only ever a notification teaches people to stop looking at notifications.
 *
 * So this is a small case file. Somebody says what was done, in a sentence,
 * append-only. The before-and-after count is MEASURED; the verdict is a
 * person's. Keeping both is the point — the numbers say what changed, the
 * person says whether that was them.
 *
 * IT IS ON BOTH PAGES NOW. It used to be the moment page's alone, which
 * said that a topic the Eye found is worth recording a decision against and
 * a word somebody here asked to be counted is not. A word gets watched
 * BECAUSE somebody expects to act on it.
 */
export function caseFilePanel(finding, { noun, act, close, redraw }) {
  const r = finding.response;
  const v = VERDICT[r?.verdict ?? 'untouched'] || VERDICT.unclear;
  const closed = r?.state === 'closed';

  return panel(
    closed ? 'What was done about it' : 'What are you doing about it?',
    closed
      ? 'Closed. Kept so the next person can see what was tried.'
      : 'Record it in a sentence. It gets read back weeks later by somebody who was not in the room.',
    el(`div.outcome.${r?.verdict ?? 'untouched'}`, [
      el('div.outcome-head', [
        badge(v.label, v.tone),
        r && r.state !== 'open' ? el('span.hint', ['opened ', time(r.openedAt)]) : null,
        closed ? el('span.hint', ['closed ', time(r.closedAt)]) : null,
      ].filter(Boolean)),

      /* Before and after, side by side. This is the line nobody else in this
       * category can print. */
      r
        ? el('div.outcome-then', [
            el('strong', count(r.countAtOpen)),
            el('span.arrow', '\u2192'),
            el('strong', count(r.countNow)),
            el('span.hint', 'when it opened, and now'),
          ])
        : null,

      r?.verdictLine ? el('p', r.verdictLine) : null,

      /*
       * WHAT WE SAW, AND WHAT SOMEBODY TOLD US — MARKED APART.
       *
       * A `recorded` line went through this product: a reply sent, a comment
       * hidden or deleted. The system observed it, so the name on it is a
       * fact and not a claim.
       *
       * A `noted` line is somebody typing. Chasing a courier, deciding not
       * to respond, blocking an account in the Instagram app — Instagram has
       * no block endpoint and sends no event when one happens, so the only
       * route into this list is a person writing it down.
       *
       * Both belong here. Printing them identically does not: a log whose
       * reader cannot tell measurement from testimony is not evidence of
       * anything, and this page exists to be read back weeks later by
       * somebody who was not in the room.
       */
      r?.actions?.length
        ? el('ul.actions', r.actions.map((a) => el(`li.act-${a.kind ?? 'noted'}`, [
            el('span.when', time(a.at)),
            el('span', [
              a.kind === 'recorded' ? badge('done here', 'good') : badge('said so', null),
              ' ', a.what, el('span.who', a.by),
            ]),
          ])))
        : el('p.hint.outcome-none',
            'Nothing recorded yet. Even \u201cdecided to do nothing\u201d is worth writing down \u2014 '
            + 'it is the answer somebody will want in three weeks.'),

      /* The distinction is material — it is why the two columns differ — so
       * it stays. Told as what each column means, not as what our
       * integration can and cannot see. */
      el('p.hint.outcome-rule',
        'Done here was done through this portal and is recorded. Said so is somebody\u2019s own '
        + 'note \u2014 anything done in the Instagram app is not recorded here, blocking included.'),

      closed ? null : actionForm(finding, r, { noun, act, close, redraw }),
    ].filter(Boolean)),
  );
}

function actionForm(finding, response, { noun, act, close, redraw }) {
  return el('div.outcome-form', [
    form([
      el('div.row', [
        input('what', {
          placeholder: 'Chased the courier for every order from the 28th',
          maxlength: 280, required: true, 'aria-label': 'What was done',
        }),
        el('button', { type: 'submit', text: 'Write it down' }),
      ]),
      /* "Write it down", not "Record it". Everything typed here is
       * somebody's own account of what they did, and the button should not
       * imply the system watched it happen. */
      el('p.hint.outcome-rule',
        'This goes in as your note. Replies, hides and deletes made here are added on their own.'),
    ], async (values, formNode) => {
      try {
        await act(values.what);
        toast('Recorded.');
        formNode.reset();
        void redraw();
      } catch (error) {
        toast(error.message || 'That did not save.', 'bad');
      }
    }),

    /* Closing is gated on having recorded something, in the API as well as
     * here, because a finding closed with an empty record is exactly the
     * unread report this screen exists to replace. */
    response?.actions?.length
      ? el('div.row.outcome-close',
          button(`Close this ${noun}`, () => closeDialog(finding, { noun, close, redraw }), 'quiet'))
      : null,
  ].filter(Boolean));
}

async function closeDialog(finding, { noun, close, redraw }) {
  const picker = el('select', { 'aria-label': 'Did it work?' }, [
    el('option', { value: 'worked', text: 'It worked' }),
    el('option', { value: 'did_not', text: 'It did not work' }),
    el('option', { value: 'unclear', text: 'Could not tell \u2014 other things changed too' }),
  ]);
  const ok = await confirmDialog({
    title: `Close \u201c${finding.name}\u201d?`,
    body: [
      `It stops appearing as open and moves to the record. Nothing is sent to anybody, `
      + 'and the counts keep running either way.',
      picker,
    ],
    confirmText: 'Close it',
    cancelText: 'Leave it open',
    tone: null,
  });
  if (!ok) return;
  try {
    await close(picker.value);
    toast('Closed.');
    void redraw();
  } catch (error) {
    toast(error.message || 'That did not go through.', 'bad');
  }
}

/* ═════════════════════════════════════════════════════════════════════════
   THE INTERACTIONS THEMSELVES
   ═════════════════════════════════════════════════════════════════════════ */

/**
 * ══════════════════════════════════════════════════════════════════════════
 *  THE THINGS THIS IS MADE OF, AS THE CARDS THEY ARE EVERYWHERE ELSE.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * Both pages ended in a list of handles and subjects — a bespoke row shape
 * that existed nowhere else in the product, could not be starred, could not
 * be handed to anybody, could not be put in the partnerships pipeline, and
 * could not be read. On the one screen that exists to explain a spike, the
 * things the spike IS were the one thing you could only leave to go and
 * look at.
 *
 * They are the product's own cards now — `mentionTile`, `storyTile`,
 * `conversationTile` — with every control those cards carry on the grids
 * they came from. The rows are the same objects those grids draw, so a star
 * pressed here is the same star as on Mentions and a handover here shows up
 * in that person's queue.
 *
 * THREE GRIDS AND ONE BAR OVER THEM. The kinds are separated because they
 * are different things that can be done to — you can reply to a mention
 * under your own post and you cannot reply to a tag in somebody else's
 * story — but the question "which of these has nobody picked up" is asked
 * across all three at once, so the filter and the selection are shared.
 *
 * `unassigned` IS THE DEFAULT QUESTION, not a power feature. A finding is
 * read to decide what to do about it, and the first thing anybody needs is
 * which of the things behind it is still on nobody.
 */
export function interactionsPanel(finding, ctx) {
  const { view } = ctx;
  const counts = finding.interactionCounts ?? {};
  const held = finding.held ?? 0;

  if (!held) {
    return panel('What it is made of', ctx.emptyLine, el('p.hint', ctx.emptyBody));
  }

  /*
   * THE PRODUCT'S WHOLE FILTER VOCABULARY, NOT A LOCAL SUBSET.
   *
   * This bar shipped with two chips — mine, and nobody has it — on the
   * argument that "who still has this" is the question a finding is read
   * to answer. It is *a* question. It is not the only one, and a reader who
   * has just been shown a mood chart and a four-colour key immediately
   * above wants to press Unhappy, which is precisely what this bar could
   * not do. A screen that draws a breakdown and then refuses to filter by
   * it is teaching people that its own chart is decoration.
   *
   * So the options come from `interactions.filters()` — the same list the
   * mentions, story and inbox grids are filtered by, with the same words on
   * the same chips. The only ones dropped are the kind-specific ones
   * (`on_ours`, `in_caption`, `live`, `expired`, all of them carrying
   * `only`), because this list is three kinds at once and a chip that can
   * only ever be true of mentions would silently empty the other two grids.
   * They drop themselves: `filterBar` keeps a facet only if it has items.
   */
  const options = (ctx.filterSet?.items ?? []).filter((option) => !option.only);
  /*
   * AND MOOD LEADS HERE, which it does nowhere else.
   *
   * `primary` is a per-screen judgement about which question is asked most
   * often, and the default — who has it, how long it has waited, what it is
   * — is right for a queue somebody is working through. This is not a
   * queue. It is one finding, under a chart whose entire subject is the
   * mood split, and "show me the unhappy ones" is the first thing anybody
   * does after reading that chart. Behind "More filters" it is a control
   * nobody finds.
   */
  const facets = (ctx.filterSet?.groups ?? [])
    .map((group) => (group.key === 'mood' ? { ...group, primary: true } : group));

  const host = el('div.findingwork');
  const bar = el('div');
  /*
   * NOT `.page-stack`. The page stack's 64px gap is the largest empty space
   * on a page and is what says where one SECTION ends — and `editorial.css`
   * promotes any panel that is a direct child of one to a 24px heading. The
   * three grids here are parts of one section, so borrowing the stack made
   * "Mentions (1)" shout exactly as loudly as "What it is made of" directly
   * above it, and the page read as seven sections instead of four.
   */
  const body = el('div.findinggrids');

  /* What the rows on screen were narrowed by. Not the same thing as what
     the chips show while a fetch is in flight, and the difference is how a
     refused filter gets put back. */
  let applied = [...(view.filters ?? [])];
  let shown = {
    mentions: finding.mentions ?? [],
    stories: finding.stories ?? [],
    sample: finding.sample ?? [],
    matched: finding.matched ?? 0,
  };
  /* Only the newest press may paint. Chips are pressed faster than a
     request comes back, and two in flight land in the order they finish. */
  let turn = 0;

  const drawBar = () => {
    mount(bar, filterBar(options, facets, view.filters, counts, (next) => {
      view.filters = next;
      void refresh();
    }, {
      /*
       * THE TOTAL IS WHAT THE FINDING HOLDS, not what the filter left. The
       * bar reads "7 interactions" beside chips that narrow it, which is
       * the sentence the chips modify; swapping in the narrowed number
       * would make the total agree with itself and stop meaning anything.
       */
      total: held,
      noun: 'interactions',
      /*
       * NOT `compact`. The compact bar folds the facets away behind "More
       * filters", which is right for a comment section where filtering
       * three rows is absurd. It is wrong here: the questions this section
       * exists to answer are which of these nobody has picked up and which
       * of them are the unhappy ones, and a control for either behind a
       * disclosure is a control nobody finds.
       */
      compact: false,
      extra: ctx.strip,
      open: view.open,
      onToggle: (next) => { view.open = next; drawBar(); },
    }));
  };

  const drawBody = () => {
    mount(body, [
      shown.mentions.length
        ? section('Mentions', 'Where the word or the topic was said in somebody\u2019s caption or comment.',
            shown.mentions, (item) => ctx.tile.mention(item))
        : null,
      shown.stories.length
        ? section('Story mentions', 'Instagram drops these after a day. What is here is ours to keep.',
            shown.stories, (item) => ctx.tile.story(item))
        : null,
      shown.sample.length
        ? section('Direct messages', 'The conversations this showed up in.',
            shown.sample, (item) => ctx.tile.conversation(item))
        : null,
      shown.matched
        ? null
        : el('p.hint', { 'data-nothing-here': '' },
            'Nothing here matches that filter. The counts above are about all of them.'),
    ].filter(Boolean));
  };

  /*
   * NARROWED BY THE LAYER THAT OWNS THE FILTERS, not here.
   *
   * The rows are already in hand, so narrowing them in this function would
   * be two lines and no round trip — and a second implementation of
   * `matchesFilter`, which is the one thing the counts on those chips
   * cannot survive. The number on a chip is produced by running that
   * chip's own filter; if the list were narrowed by a copy, the first
   * filter anybody added would be counted by one rule and applied by
   * another, and the chip reading 4 that opens onto 3 rows is the fault
   * nobody reports and everybody quietly stops trusting.
   */
  const refresh = async () => {
    const mine = ++turn;
    drawBar();
    body.setAttribute('aria-busy', 'true');
    try {
      const next = await ctx.refilter(view.filters);
      if (mine !== turn) return;
      applied = [...view.filters];
      shown = {
        mentions: next.mentions ?? [],
        stories: next.stories ?? [],
        sample: next.sample ?? [],
        matched: next.matched ?? 0,
      };
      drawBody();
    } catch (error) {
      if (mine !== turn) return;
      /* The chips go back to what the rows on screen actually are. A bar
         showing a filter the list is not under is worse than the refusal. */
      view.filters = [...applied];
      drawBar();
      toast(error.message || 'That filter could not be applied.', 'bad');
    } finally {
      if (mine === turn) body.removeAttribute('aria-busy');
    }
  };

  drawBar();
  drawBody();
  mount(host, [bar, body]);
  return panel('What it is made of', madeLine(finding, ctx.noun), host);
}

/**
 * THE TWO NUMBERS ON THIS PAGE THAT DO NOT MATCH, RECONCILED IN THE FIRST
 * CLAUSE.
 *
 * The figure at the top of the page says 140. The bar at the top of this
 * section says 5. Both are true — 140 were counted, and five of them are
 * held here as things with a card, a star and somebody's name on them —
 * and the page said neither of those things anywhere, so a reader's first
 * reaction to this section was that one of its numbers was broken. That is
 * the worst possible thing for the section whose entire job is to be the
 * evidence behind the number above it.
 *
 * It is stated as a ratio and in that order, because the small number is
 * the one being explained. "5 of the 140" is a sentence; "140, of which we
 * hold 5" buries it.
 */
function madeLine(finding, noun = 'spike') {
  const held = finding.held ?? 0;
  const whole = finding.count ?? 0;
  const gap = whole > held
    ? `${count(held)} of the ${count(whole)} behind this ${noun} are held here as `
      + 'things you can act on; the rest were counted and are not in the grids. '
    : `Everything behind this ${noun} that we hold. `;
  return `${gap}They are the cards they wear on every other screen — narrow them by `
    + 'mood, by what they are, or down to what is still on nobody, and hand any of '
    + 'them over without leaving the page.';
}

function section(head, line, rows, tile) {
  return panel(`${head} (${count(rows.length)})`, line,
    el('div.grid-gallery', rows.map(tile)));
}

/**
 * THE THREE CARD BUILDERS, BUILT ONCE PER DRAW.
 *
 * A page hands this everything that is about the page rather than about an
 * interaction — who may do what, where the stars are, which accounts are
 * already in the pipeline — and gets back three functions that draw the
 * product's own cards with the product's own controls on them.
 *
 * WHEREVER THERE IS A STAR THERE IS A HANDSHAKE. The same rule as the
 * grids: an offer is recognised in the half-second before somebody scrolls
 * past, so the partnership control sits beside the star and never inside a
 * menu.
 */
export function tileBuilders({
  /*
   * THE WHOLE `me`, NOT ITS EMPLOYEE ID.
   *
   * Two different things want it and they want different shapes, which is
   * exactly how one of them ends up quietly drawing nothing: the card wants
   * the employee ref, to decide whether "Dealt with · Jo Mara" should read
   * "yours"; `canPartner` wants the features and permissions, to decide
   * whether this account has the pipeline at all. Handing the card's shape
   * to the gate returned false on every row and the handshake vanished from
   * all three grids — silently, because a missing act is a `null` that
   * filters itself out.
   */
  me, starred, tags, people, canReply, canAssign, canHandle, filterSet, picked, reload,
}) {
  const meRef = me.employeeRefId;
  const acts = (item, { links = [], moderate = false } = {}) => [
    starButton(item.refId, { starred: starred.has(item.refId) }),
    partnerControl(item.refId, { tags, me, can: hasAccount(item) }),
    menuButton(handleActions(item, {
      people, canAssign, canHandle, after: reload, vocab: filterSet, moderate, links,
    })),
  ];
  const pick = (item) => bulkTick(item, {
    picked, can: canAssign || canHandle, onChange: () => picked.onChange?.(),
  });

  return {
    mention: (item) => mentionTile(item, {
      me: meRef,
      canReply,
      openHref: `/app/mentions.html?i=${item.refId}`,
      pick: pick(item),
      acts: acts(item, {
        moderate: item.ours === true,
        links: [
          { label: `Everything from ${item.handle}`, href: `/app/person.html?h=${encodeURIComponent(item.handle)}` },
          item.permalink ? { label: 'See it on Instagram', href: item.permalink, external: true } : null,
        ].filter(Boolean),
      }),
    }),
    story: (item) => storyTile(item, {
      me: meRef,
      canReply,
      openHref: `/app/story-mentions.html?i=${item.refId}`,
      pick: pick(item),
      acts: acts(item, {
        links: [
          { label: `Everything from ${item.handle}`, href: `/app/person.html?h=${encodeURIComponent(item.handle)}` },
        ],
      }),
    }),
    conversation: (item) => conversationTile(item, {
      me: meRef,
      openHref: `/app/inbox.html?lane=all&c=${item.refId}`,
      pick: pick(item),
      acts: [
        starButton(item.refId, { starred: starred.has(item.refId) }),
        partnerControl(item.refId, { tags, me, can: hasAccount(item) }),
        menuButton(handleActions(item, {
          people, canAssign, canHandle, after: reload, vocab: filterSet,
          links: [{
            label: `Everything from ${item.customer?.handle ?? 'them'}`,
            href: `/app/person.html?h=${encodeURIComponent(item.customer?.handle ?? '')}`,
          }],
        })),
      ],
    }),
  };
}

/**
 * THE BAR THE TICKS TALK TO. Two verbs and not five: assigning and closing
 * are the acts that are genuinely the same act repeated. Replying is not —
 * forty identical public replies is the reply-guy behaviour this product
 * exists to avoid.
 */
export function workStrip({ picked, people, canAssign, canHandle, onDone }) {
  if (!canAssign && !canHandle) return null;
  return bulkStrip({ picked, people, canAssign, canHandle, noun: 'interactions', onDone });
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 *  A QUESTION NOBODY ANSWERED, ON ONE ROW
 * ──────────────────────────────────────────────────────────────────────────
 *
 * Today and the Dashboard both list these, sliced differently — Today takes
 * the three with the largest reach behind them, the Dashboard takes every
 * one by how often it was asked — and the ROW is the same row. It is here
 * for the reason the rest of this file is here: the last time two screens
 * drew the same thing from two copies, they drifted.
 *
 * THEY HAD ALREADY DRIFTED. The row has two states, and which one it shows
 * is the only thing on it that asks anybody for anything: a saved reply
 * exists, or somebody needs to write one. The data layer attaches
 * `savedReply` to both briefs — it was fixed there once already, with a
 * comment saying so — and the Dashboard's copy of this function was taught
 * to read it while Today's was not. So Today told somebody to write an
 * answer to "What does it cost?" on the same afternoon the Dashboard said
 * the answer was written, about the same question, from the same fixture.
 *
 * Nothing caught it for the same reason nothing caught it the first time:
 * a row whose `savedReply` is `undefined` renders exactly like a row whose
 * saved reply genuinely does not exist. The broken state and the ordinary
 * state are the same pixels.
 */
export function questionRow(q) {
  return el('li.qrow', [
    el('div.qrow-main', [
      el('strong', q.label),
      el('p', q.note),
    ]),
    el('div.qrow-n', [
      el('strong', count(q.count)),
      el('span', `asked · ${compact(q.reach)} estimated reach`),
    ]),
    el('div.qrow-fix', [
      /* The fix, named on the row. A screen of problems with no verb on any
       * of them is the thing this whole category is criticised for. */
      /*
       * AND "WRITTEN" IS NOT "SENT", which the badge cannot say in two
       * words and must not be read as saying.
       *
       * A saved reply is text somebody prepared, sitting in the replies
       * screen. It does not go anywhere on its own. So a row can honestly
       * read "Questions nobody answered … answer written … oldest 2 days",
       * and somebody skimming a green badge will take it for handled and
       * move on — which is the one reading that leaves 212 people still
       * waiting for an answer that exists.
       *
       * The badge keeps its two words because the row has no space for
       * more and `good` is the honest tone: having written it IS better
       * than not. The sentence says the rest, through the same panel every
       * other explanation on this product uses.
       */
      q.savedReply
        ? explain(badge('answer written', 'good'),
          'The answer is written and waiting in your saved replies. It does not send '
          + 'itself — these people have not had it yet, which is why the question is '
          + 'still on this list.')
        : el('a.btn-link', { href: '/app/replies.html' }, 'Write one answer →'),
      el('span.hint', `oldest ${hours(q.medianAgeHours)}`),
    ]),
  ]);
}
