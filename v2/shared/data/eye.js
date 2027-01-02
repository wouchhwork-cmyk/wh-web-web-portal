import { CONFIG } from '../config.js';

/**
 * The Eye's own data: what the aggregation layer returns, not what the inbox does.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE PRODUCT IDEA, WRITTEN DOWN ONCE, HERE
 *
 * An inbox is for somebody who can read everything. This customer cannot.
 * A brand with half a million followers gets more messages in a morning than
 * a team can open in a week, and the cost of that is not slow replies — it is
 * that nobody knows WHAT HAPPENED. A complaint that forty people share looks
 * exactly like a complaint one person has, one row at a time.
 *
 * So the Eye is not a faster inbox. It is three layers, and every screen in
 * this portal sits on one of them:
 *
 *   1. SIGNAL   what is happening, in one sentence, with a number
 *   2. COHORT   the group of people that sentence is about
 *   3. THREAD   one conversation, where somebody finally says something
 *
 * You always enter at the top and drill. The rule that follows from it, and
 * which every screen here keeps: NOTHING IS SHOWN THAT CANNOT BE OPENED. A
 * number with no door under it is a number nobody can act on, and a dashboard
 * of those is why dashboards go unopened.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHY THE LIST IS A SAMPLE AND THE COUNT IS NOT
 *
 * Every lane and signal here carries a real total (`VOLUME`) and a handful of
 * conversations. That is not fixture laziness — it is how the product works.
 * You do not render 312 rows; you say 312 and show the ones that matter, in
 * the order that makes them matter. Both numbers come from `VOLUME` so a lane
 * header and a brief line can never disagree with each other.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * REACH IS THE SECOND AXIS, AND IT IS THE ONE AN INBOX NEVER HAD
 *
 * Inboxes sort by time, because when you read everything, time is the only
 * thing left to sort by. When you read a sample, time is the worst possible
 * sort: it buries the 2.1M account under forty people saying good morning.
 * Everything here can be ordered by reach, and `reachAtStake` — the combined
 * following of everyone currently waiting on a human — is the number this
 * product is really selling. "28 unanswered" is an admin statistic.
 * "4.2M followers waiting" is a reason to open the tab.
 */

const now = Date.now();
const ago = (minutes) => new Date(now - minutes * 60000).toISOString();
const days = (n) => ago(n * 60 * 24);

/* The last seven days, oldest first, as date-only strings. Charts and the
 * moment curves share them so no two screens draw a different week. */
/**
 * THE CALENDAR DAY AS THIS BROWSER COUNTS IT, not as UTC does.
 *
 * `toISOString().slice(0, 10)` is the obvious one and is wrong in the way
 * that is hardest to see. Every day key the API layer makes is LOCAL — see
 * `iso()` in fixtures.source.js, and the same lesson already written down
 * in audit.js — so a key made here in UTC agrees with it for most of the
 * day and disagrees for the rest of it.
 *
 * WHAT IT LOOKED LIKE WHEN IT BIT. In Delhi, after about half past six in
 * the evening, the moment chart's seven-day window had already rolled over
 * to tomorrow while this week had not: the oldest recorded day dropped off
 * the front, the newest slot was filled with a GENERATED value because no
 * record claimed it, and the chart's mood key added up to 139 under a
 * figure reading 140. Two numbers on one page, one short, every evening,
 * and nothing in the code saying which was wrong.
 */
const dayKey = (at) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
};

export const WEEK = Array.from({ length: 7 },
  (_, i) => dayKey(new Date(now - (6 - i) * 86400000)));

/**
 * THE ONE PLACE THE NUMBERS LIVE.
 *
 * Totals for the window, per lane and per signal. Every screen reads these
 * rather than counting the sample it happens to hold, because the moment a
 * header counts rows and a brief line quotes a total, the two drift and the
 * customer believes neither.
 */
export const VOLUME = {
  window: '7d',
  /* Everything that arrived in the window, across DMs, comments, mentions
   * and story replies. */
  total: 3184,
  lanes: {
    needs_you: 28,
    complaints: 61,
    opportunities: 12,
    abuse: 23,
    praise: 1840,
    all: 3184,
  },
  previous: {
    needs_you: 31,
    complaints: 19,
    opportunities: 7,
    abuse: 4,
    praise: 1402,
    all: 2106,
  },
  /*
   * THE SAME LANES, COUNTING ONLY WHAT ARRIVED AS A DIRECT MESSAGE.
   *
   * The inbox holds the page's real DMs and nothing else, so it cannot be
   * labelled with `lanes` above — those count every channel, and a tab
   * reading 1,840 over a list that can only ever hold the DM share is a
   * number that contradicts the screen under it. The abuse lane made the
   * fault impossible to miss: nearly all abuse arrives in public, so the tab
   * read 23 and opened on nothing.
   *
   * THE SPLIT IS THE INTERESTING PART, not the totals. Praise is almost all
   * public — people say nice things where their friends can see. Abuse is
   * almost all public too, because it is performed for an audience. The
   * handful that arrives by DM is the worse kind: it has no audience, so
   * nobody but the person reading the inbox ever sees it.
   *
   * Public comments are not lost by this split. They are counted here, shown
   * on Our posts and Mentions, and moderated there.
   */
  dmLanes: {
    needs_you: 21,
    complaints: 34,
    opportunities: 11,
    abuse: 2,
    praise: 214,
    all: 282,
  },
  dmPrevious: {
    needs_you: 24,
    complaints: 11,
    opportunities: 6,
    abuse: 1,
    praise: 170,
    all: 212,
  },
  /* The combined following of everybody waiting on a person right now. */
  reachAtStake: 4_240_000,
  /* What the team got through in the window. */
  handled: 2896,
  /* How long the oldest thing waiting has been waiting, in hours. */
  longestWaitHours: 31,
};

/**
 * The lanes.
 *
 * NOT FOLDERS, AND NOT STATUSES. A lane is a question somebody in this
 * business actually has — "is anyone angry", "is anyone offering us money",
 * "is anyone being vile" — and each maps onto what the model already wrote on
 * the thread. The point of separating them is that they are handled by
 * different people, at different speeds, in different moods. A complaints
 * queue and a collab queue in one list is a list nobody owns.
 *
 * `abuse` IS A LANE RATHER THAN A FILTER, deliberately. Somebody has to look
 * at it, and nobody should have to scroll through it on the way to anything
 * else. Keeping it behind its own door is the difference between a moderator
 * choosing to read it and a community manager being ambushed by it.
 */
/**
 * WHAT A DIRECT MESSAGE WAS READ AS — AND THE LANE IS DOWNSTREAM OF IT.
 *
 * Mentions, story tags and comments have had `READING_CATEGORIES` and a way
 * for a person to overrule them since the model started guessing. The DM
 * inbox — the screen people are in all day, and the one whose LANES are
 * routed by exactly this field — had no such control: whatever the
 * assistant decided a conversation was, it stayed, and the only recourse
 * was to work around it.
 *
 * The vocabulary is the conversation's own, not the mention one. "Nothing
 * for us" means something different in a public comment thread than in a
 * message somebody sent this business on purpose, and `help_request` and
 * `contact_request` have no equivalent out there at all.
 *
 * `lane` is the routing, kept HERE and not in a second map, because a
 * category and the lane it belongs in are one fact and two copies of one
 * fact disagree the first time either is edited.
 */
export const CONVERSATION_READINGS = [
  { key: 'business_proposal', label: 'An offer', lane: 'opportunities',
    line: 'Collaboration, press, sponsorship \u2014 anything with money behind it.' },
  { key: 'complaint', label: 'A complaint', lane: 'complaints',
    line: 'Something went wrong for them, and they are saying so.' },
  { key: 'help_request', label: 'They need help', lane: 'needs_you',
    line: 'Something is broken for them and they want it put right.' },
  { key: 'enquiry', label: 'A question', lane: 'needs_you',
    line: 'They want an answer from us.' },
  { key: 'contact_request', label: 'Asking for somebody', lane: 'needs_you',
    line: 'They are trying to reach a particular person or team.' },
  { key: 'appreciation', label: 'Praise', lane: 'praise',
    line: 'Favourable, and nothing is being asked for.' },
  { key: 'abuse', label: 'Abuse', lane: 'abuse',
    line: 'Moves it behind its own door. It stops appearing in every other lane.' },
  { key: 'other', label: 'Nothing for us', lane: 'all',
    line: 'Real, but not about this business. It leaves the sorted lanes.' },
];

export const LANES = [
  {
    key: 'needs_you',
    name: 'Needs you',
    line: 'Nobody has replied to these yet, and somebody should.',
    tone: 'warn',
    categories: null,
  },
  {
    key: 'opportunities',
    name: 'Opportunities',
    line: 'Collaborations, press and anything that reads like money.',
    tone: 'good',
    categories: ['business_proposal'],
  },
  {
    key: 'complaints',
    name: 'Complaints',
    line: 'Something went wrong for them. Grouped so you fix it once.',
    tone: 'bad',
    categories: ['complaint'],
  },
  {
    key: 'abuse',
    name: 'Abuse',
    line: 'Kept apart on purpose, so nobody wades through it to get somewhere else.',
    tone: 'bad',
    categories: ['abuse'],
  },
  {
    key: 'praise',
    name: 'Praise',
    line: 'People saying good things, in their own words. Worth reading on a bad day.',
    tone: 'good',
    categories: ['appreciation'],
  },
  { key: 'all', name: 'Everything', line: 'Unsorted, newest first.', tone: null, categories: null },
];

/**
 * THE BRIEF — the first screen, and the whole pitch in six lines.
 *
 * Each item is a FINDING, not a metric: a sentence somebody could repeat in a
 * meeting, a number that makes it checkable, and a door. Written in the order
 * they should be read, because ranking is the product — six findings sorted
 * by what matters is useful, sixty sorted by recency is the flood again.
 *
 * `tone` is a status, never a series colour, and every one of them carries a
 * word as well: a brief read by hue alone is a brief some people cannot read.
 */
export const BRIEF = [
  {
    key: 'delivery-spike',
    tone: 'bad',
    toneLabel: 'Needs attention',
    headline: 'Delivery complaints have tripled since Tuesday.',
    detail:
      '61 people this week, against 19 last week. Nine of them have more than 50k followers, '
      + 'and the words they keep using are "still not arrived" and "no tracking".',
    metric: { value: '61', unit: 'this week', change: +221 },
    action: { text: 'See what they are saying', href: '/app/moment.html?m=mom-0002' },
  },
  {
    key: 'waiting-whale',
    tone: 'warn',
    toneLabel: 'Waiting',
    /*
     * THE DEADLINE IN THE SENTENCE, not just in the tile above it.
     *
     * The first draft said "has been waiting two days", which was true and
     * sat directly under a tile counting down three hours — two correct
     * numbers that read as a contradiction. The finding now carries the fact
     * that makes it urgent rather than the one that makes it embarrassing.
     */
    headline: 'A 2.1M account asked twice and has waited two days.',
    detail:
      '@thecoffeearchive asked about a collaboration on Monday and asked again last night. '
      + 'Nobody\u2019s name is against it, so nobody has read either message. Replying '
      + 'from here closes this afternoon — after that it has to be done in the Instagram app.',
    metric: { value: '2.1M', unit: 'followers', change: null },
    action: { text: 'Open the conversation', href: '/app/inbox.html?c=cnv-0101' },
  },
  {
    key: 'brigade',
    tone: 'bad',
    toneLabel: 'Needs attention',
    headline: 'Monday’s sustainability post is being brigaded.',
    detail:
      '23 abusive comments from 19 accounts, 14 of which were created this month. This is not '
      + 'twenty-three customers; it is one coordinated thing wearing twenty-three faces.',
    metric: { value: '19', unit: 'accounts', change: +475 },
    action: { text: 'Look at it once, together', href: '/app/moment.html?m=mom-0003' },
  },
  {
    key: 'packaging',
    tone: 'good',
    toneLabel: 'Going well',
    headline: 'The packaging change is landing better than anything this quarter.',
    detail:
      '140 mentions in four days and 78% of them read as happy — the highest that has been '
      + 'since we started reading. Six accounts over 100k posted it to their stories unprompted.',
    metric: { value: '140', unit: 'mentions', change: +351 },
    action: { text: 'See who posted it', href: '/app/moment.html?m=mom-0001' },
  },
  {
    key: 'unanswered-money',
    tone: 'warn',
    toneLabel: 'Worth money',
    headline: 'Twelve business proposals this month. Nine were never answered.',
    detail:
      'Their combined following is 6.4M. They are in the DMs, between a thousand people '
      + 'saying hello — which is exactly why nobody found them.',
    metric: { value: '9', unit: 'unanswered', change: null },
    action: { text: 'Open the opportunities lane', href: '/app/inbox.html?lane=opportunities' },
  },
  {
    key: 'team-load',
    tone: 'info',
    toneLabel: 'For you to decide',
    headline: 'Sam is carrying 23 conversations. Everyone else is under ten.',
    detail:
      'The oldest thing in their queue has been open 31 hours. Nothing is wrong with the work; '
      + 'there is just too much of it on one person.',
    metric: { value: '23', unit: 'conversations', change: null },
    action: { text: 'Even out the queues', href: '/app/inbox.html?lane=needs_you&sort=waiting' },
  },
];

/**
 * SIGNALS — what is rising and what is fading.
 *
 * `previous` is the same window immediately before, so "up" means up against
 * the business's own normal rather than against zero. A raw count cannot tell
 * you that forty mentions of "oat milk" is a Tuesday and forty mentions of
 * "refund" is a fire.
 *
 * `spark` is the daily count across WEEK — seven numbers, drawn as a column
 * per day, and the seven sum to `count` exactly. The chart on Signals draws
 * its own buckets from `count` and `previous` for every other window, but
 * THIS week is a record rather than a shape and the recorded week wins: see
 * `weekShape` in fixtures.source.js, which reads this array.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * `made` AND `reach` — WHAT A COUNT IS MADE OF, AND HOW FAR IT CARRIED
 *
 * A count of 23 is not one thing. Twenty-three comments under one post and
 * twenty-three direct messages are different events with different answers,
 * and neither is legible from the total. `made` splits it by kind and sums
 * to `count` to the unit.
 *
 * `reach` is the combined following of the DISTINCT accounts behind those
 * interactions — counted once each, which is why it is not additive across
 * rows and why it grows much slower than volume does. It is the number the
 * brigading row exists to make: twenty-three comments from accounts with
 * nine hundred followers between them is not an audience turning on you,
 * and a screen that ranks by count alone cannot tell you that. Every row's
 * `reach` is at least the sum of its moment's named `drivers`, because
 * those accounts are part of it.
 *
 * EVERY TOPIC HAS A MOMENT NOW. Three of the seven did, which meant four
 * rows on the one list this product builds had no page to open. A topic the
 * Eye is prepared to rank is a topic it is prepared to explain.
 */
export const SIGNALS = [
  {
    key: 'packaging',
    label: 'The new packaging',
    kind: 'topic',
    count: 140,
    previous: 31,
    spark: [4, 6, 9, 11, 38, 44, 28],
    mood: { happy: 109, neutral: 21, unhappy: 6, unclear: 4 },
    made: { dm: 38, mentions: 64, stories: 38 },
    reach: 3_410_000,
    momentRefId: 'mom-0001',
    sample: ['cnv-0104', 'cnv-0109'],
  },
  {
    key: 'delivery',
    label: 'Delivery and tracking',
    kind: 'topic',
    count: 61,
    previous: 19,
    spark: [2, 3, 4, 9, 14, 16, 13],
    mood: { happy: 1, neutral: 8, unhappy: 46, unclear: 6 },
    made: { dm: 41, mentions: 16, stories: 4 },
    reach: 486_000,
    momentRefId: 'mom-0002',
    sample: ['cnv-0102', 'cnv-0106', 'cnv-0111'],
  },
  {
    key: 'abuse',
    label: 'Abuse on the sustainability post',
    kind: 'topic',
    count: 23,
    previous: 4,
    spark: [0, 0, 1, 2, 14, 5, 1],
    mood: { happy: 0, neutral: 0, unhappy: 21, unclear: 2 },
    made: { dm: 2, mentions: 21, stories: 0 },
    /* THE FINDING, AS A FIELD. Twenty-three comments and nine hundred
     * followers between every account that left one. */
    reach: 900,
    momentRefId: 'mom-0003',
    sample: ['cnv-0107'],
  },
  {
    key: 'bristol',
    label: 'The Bristol opening',
    kind: 'topic',
    count: 19,
    previous: 2,
    spark: [0, 1, 1, 2, 4, 6, 5],
    mood: { happy: 14, neutral: 4, unhappy: 0, unclear: 1 },
    made: { dm: 4, mentions: 9, stories: 6 },
    reach: 128_000,
    momentRefId: 'mom-0004',
    sample: ['cnv-0110'],
  },
  {
    key: 'collabs',
    label: 'Collaboration offers',
    kind: 'topic',
    count: 12,
    previous: 7,
    spark: [1, 2, 1, 2, 2, 3, 1],
    mood: { happy: 7, neutral: 5, unhappy: 0, unclear: 0 },
    made: { dm: 10, mentions: 2, stories: 0 },
    /* TWELVE INTERACTIONS AND THE SECOND-WIDEST REACH ON THE SCREEN.
     * Collaboration offers come from accounts that have audiences;
     * this is the row that makes reach worth ranking by. */
    reach: 2_640_000,
    momentRefId: 'mom-0005',
    sample: ['cnv-0101', 'cnv-0105'],
  },
  {
    key: 'oatmilk',
    label: 'Oat milk',
    kind: 'topic',
    count: 44,
    previous: 38,
    spark: [7, 5, 6, 8, 5, 7, 6],
    mood: { happy: 19, neutral: 20, unhappy: 3, unclear: 2 },
    made: { dm: 12, mentions: 24, stories: 8 },
    reach: 910_000,
    momentRefId: 'mom-0006',
    sample: ['cnv-0001'],
  },
  {
    key: 'refunds',
    label: 'Refunds',
    kind: 'topic',
    count: 28,
    previous: 31,
    spark: [6, 5, 4, 4, 3, 3, 3],
    mood: { happy: 2, neutral: 6, unhappy: 18, unclear: 2 },
    made: { dm: 24, mentions: 4, stories: 0 },
    reach: 61_000,
    momentRefId: 'mom-0007',
    sample: ['cnv-0108'],
  },
];

/**
 * THE WATCHLIST — the business's own words, not our categories.
 *
 * Our categories are a closed list, chosen so things can be counted. That
 * makes them useless for "tell me when anybody mentions the Bristol shop",
 * which is the question a marketing team actually has the week it opens. A
 * watched term is theirs: a plain string, counted the same way, with the same
 * baseline, sitting beside the categories rather than inside them.
 *
 * A TERM IS PAUSED, NOT DELETED. The campaign ends, the word stops earning
 * its row, and the old version threw the row away — which also threw away
 * the only record anybody had that the business ever watched it, what it
 * counted while it ran, and who decided to stop. Three states, and the only
 * one that destroys anything is reached from `paused`, never in one click:
 *
 *   watching ── pause ─→ paused ── resume ─→ watching
 *                          └─ remove ─→ gone
 *
 * AND REMOVED IS A THIRD STATE, NOT AN ABSENCE. Taking a term off the list
 * used to delete it \u2014 the same mistake pausing used to make, one step
 * further along, and worse: the terms a business eventually takes off are
 * the ones it watched hardest, so deleting them loses exactly the history
 * anybody would come back for.
 *
 * A RESUMED TERM COUNTS FROM TODAY. Nothing was counted while it slept, so
 * `count` goes back to null — the same honest state a brand-new term is in —
 * and what it last reached is kept in `lastCount` rather than left on screen
 * pretending to be this week's.
 */
export const WATCHLIST = [
  /*
   * ───────────────────────────────────────────────────────────────────────
   *  A WATCHED WORD IS MEASURED EXACTLY LIKE A TOPIC, AND THAT IS THE POINT.
   * ───────────────────────────────────────────────────────────────────────
   *
   * These rows used to carry a count and nothing else, because the screen
   * they fed only printed a count. Signals now draws one list holding both
   * kinds of row, so a watched word answers every question a topic answers:
   * how it sounded (`mood`), what it was made of (`made`), and how far it
   * carried (`reach`). The only difference left between the two kinds is
   * WHO ASKED FOR IT — the Eye found the topic on its own, somebody here
   * typed the word in — and that is exactly what the tag on the row says.
   *
   * THE COUNTS DELIBERATELY DO NOT MATCH THEIR NEAREST TOPIC.
   *
   * They used to, to the unit: "new packaging" read 140/31 and so did the
   * topic "The new packaging". That was a fixture accident and it would now
   * be a visible defect, because the two sit in ONE list a row apart — the
   * same two numbers twice reads as a bug, and worse, it teaches that a
   * watched word is a relabelled topic. It is not. A phrase match on "new
   * packaging" catches a subset of a topic that also holds "the new box"
   * and "the packaging"; a phrase match on "refund" catches "refunded" and
   * "refunds" in messages the topic reading never filed under Refunds. So
   * the two run close and apart, which is the truth about them.
   */
  { key: 'wat-1', term: 'new packaging', match: 'phrase', state: 'watching', count: 112, previous: 26, mood: { happy: 87, neutral: 17, unhappy: 5, unclear: 3 }, made: { dm: 30, mentions: 52, stories: 30 }, reach: 2_980_000, addedBy: 'Alex Mehta', addedAt: days(9), pausedAt: null, pausedBy: null, removedAt: null, removedBy: null, lastCount: null, lastCountedAt: null,
    /*
     * THE SAME THREE THINGS A TOPIC CARRIES, because a watched word is
     * measured exactly as a topic is and its page is the topic's page with
     * one chip changed. Without these the two pages read as two products:
     * one explained a spike and the other printed a count and a button.
     */
    drivers: [
      { handle: '@thecoffeearchive', followerCount: 2_100_000, posts: 2, isVerified: true },
      { handle: '@morningritual', followerCount: 418_000, posts: 3, isVerified: true },
      { handle: '@slowbrewdaily', followerCount: 184_000, posts: 9, isVerified: false },
      { handle: '@benj_makes', followerCount: 2_400, posts: 2, isVerified: false },
      { handle: '@flatwhitefridays', followerCount: 62_000, posts: 2, isVerified: true },
      { handle: '@the.bean.diary', followerCount: 47_000, posts: 1, isVerified: false },
      { handle: '@caffeine.and.co', followerCount: 38_000, posts: 6, isVerified: false },
      { handle: '@roastnotes', followerCount: 26_000, posts: 2, isVerified: false },
      { handle: '@oatandoak', followerCount: 19_000, posts: 1, isVerified: false },
      { handle: '@kettle.club', followerCount: 14_000, posts: 2, isVerified: false },
      { handle: '@brewed.by.nora', followerCount: 11_000, posts: 1, isVerified: false },
      { handle: '@p.aldridge', followerCount: 8_600, posts: 2, isVerified: false },
      { handle: '@the_grind_daily', followerCount: 6_200, posts: 1, isVerified: false },
      { handle: '@lina.pours', followerCount: 4_400, posts: 3, isVerified: false },
      { handle: '@cupandsaucer.uk', followerCount: 3_100, posts: 1, isVerified: false },
      { handle: '@d.okafor', followerCount: 2_200, posts: 2, isVerified: false },
      { handle: '@mugshot.mornings', followerCount: 1_400, posts: 1, isVerified: false },
      { handle: '@r.vasquez', followerCount: 900, posts: 2, isVerified: false },
    ],
    sample: ['mnt-0001', 'mnt-0011', 'stm-0001', 'stm-0005', 'cnv-0104', 'cnv-0109', 'cnv-0121'],
  },
  { key: 'wat-2', term: 'refund', match: 'phrase', state: 'watching', count: 31, previous: 34, mood: { happy: 1, neutral: 5, unhappy: 23, unclear: 2 }, made: { dm: 27, mentions: 4, stories: 0 }, reach: 71_000, addedBy: 'Alex Mehta', addedAt: days(40), pausedAt: null, pausedBy: null, removedAt: null, removedBy: null, lastCount: null, lastCountedAt: null,
    drivers: [
      { handle: '@tom.whitfield', followerCount: 58_000, posts: 2, isVerified: false },
      { handle: '@h_okonjo', followerCount: 1_100, posts: 2, isVerified: false },
      { handle: '@m.castellano', followerCount: 740, posts: 3, isVerified: false },
      { handle: '@s.ferreira', followerCount: 310, posts: 8, isVerified: false },
      { handle: '@j.holloway', followerCount: 2_200, posts: 2, isVerified: false },
      { handle: '@nadia.reads', followerCount: 1_800, posts: 1, isVerified: false },
      { handle: '@k_almasi', followerCount: 1_400, posts: 5, isVerified: false },
      { handle: '@the.quiet.cup', followerCount: 1_100, posts: 1, isVerified: false },
      { handle: '@p.mwangi', followerCount: 880, posts: 2, isVerified: false },
      { handle: '@e.lindqvist', followerCount: 700, posts: 1, isVerified: false },
      { handle: '@sam.or.sammy', followerCount: 560, posts: 2, isVerified: false },
      { handle: '@t.bergeron', followerCount: 440, posts: 1, isVerified: false },
      { handle: '@yara.k', followerCount: 350, posts: 3, isVerified: false },
      { handle: '@o.delacroix', followerCount: 280, posts: 1, isVerified: false },
    ],
    sample: ['mnt-0012', 'cnv-0103', 'cnv-0108', 'cnv-0116', 'cnv-0119'],
  },
  { key: 'wat-3', term: 'bristol', match: 'phrase', state: 'watching', count: 24, previous: 3, mood: { happy: 16, neutral: 6, unhappy: 0, unclear: 2 }, made: { dm: 5, mentions: 11, stories: 8 }, reach: 146_000, addedBy: 'Sam Okafor', addedAt: days(5), pausedAt: null, pausedBy: null, removedAt: null, removedBy: null, lastCount: null, lastCountedAt: null,
    drivers: [
      { handle: '@citygrind', followerCount: 128_000, posts: 1, isVerified: true },
      { handle: '@cliftonlarder', followerCount: 4_200, posts: 2, isVerified: false },
      { handle: '@aisha.noor', followerCount: 3_100, posts: 9, isVerified: false },
      { handle: '@h_okonjo', followerCount: 1_100, posts: 1, isVerified: false },
      { handle: '@g.nakamura', followerCount: 2_100, posts: 2, isVerified: false },
      { handle: '@millie.brews', followerCount: 1_600, posts: 1, isVerified: false },
      { handle: '@a.thorne', followerCount: 1_300, posts: 2, isVerified: false },
      { handle: '@copper.kettle.co', followerCount: 980, posts: 1, isVerified: false },
      { handle: '@z.ferrante', followerCount: 760, posts: 6, isVerified: false },
      { handle: '@hana.pours', followerCount: 600, posts: 1, isVerified: false },
      { handle: '@b.oyelaran', followerCount: 470, posts: 2, isVerified: false },
      { handle: '@the.slow.sip', followerCount: 360, posts: 1, isVerified: false },
      { handle: '@i.kovacs', followerCount: 290, posts: 2, isVerified: false },
    ],
    sample: ['mnt-0005', 'mnt-0007', 'mnt-0013', 'stm-0003', 'cnv-0110', 'cnv-0115', 'cnv-0203'],
  },
  { key: 'wat-4', term: 'oat milk', match: 'all', state: 'watching', count: 39, previous: 35, mood: { happy: 17, neutral: 18, unhappy: 3, unclear: 1 }, made: { dm: 11, mentions: 21, stories: 7 }, reach: 820_000, addedBy: 'Alex Mehta', addedAt: days(120), pausedAt: null, pausedBy: null, removedAt: null, removedBy: null, lastCount: null, lastCountedAt: null,
    drivers: [
      { handle: '@the.bean.list', followerCount: 212_000, posts: 2, isVerified: true },
      { handle: '@priyacooks', followerCount: 132_000, posts: 1, isVerified: true },
      { handle: '@citygrind', followerCount: 128_000, posts: 2, isVerified: true },
      { handle: '@dani.l', followerCount: 9_800, posts: 4, isVerified: false },
      { handle: '@greengrind', followerCount: 84_000, posts: 2, isVerified: true },
      { handle: '@zerowaste.kitchen', followerCount: 61_000, posts: 1, isVerified: false },
      { handle: '@compost.and.co', followerCount: 48_000, posts: 8, isVerified: false },
      { handle: '@the.refill.shop', followerCount: 37_000, posts: 2, isVerified: false },
      { handle: '@m.adeyemi', followerCount: 26_000, posts: 1, isVerified: false },
      { handle: '@planet.brew', followerCount: 18_000, posts: 2, isVerified: false },
      { handle: '@loose.leaf.lucy', followerCount: 13_000, posts: 1, isVerified: false },
      { handle: '@c.varga', followerCount: 9_400, posts: 2, isVerified: false },
      { handle: '@no.waste.nina', followerCount: 6_800, posts: 6, isVerified: false },
      { handle: '@f.dimitriou', followerCount: 4_900, posts: 1, isVerified: false },
      { handle: '@the.plain.jar', followerCount: 3_300, posts: 2, isVerified: false },
      { handle: '@s.mwila', followerCount: 2_100, posts: 1, isVerified: false },
    ],
    sample: ['mnt-0010', 'mnt-0011', 'stm-0002', 'stm-0006', 'cnv-0113', 'cnv-0202', 'cnv-0206'],
  },
  /* Paused. `count` and `previous` are frozen at `pausedAt` and are the last
   * week this term was actually counted for, which is why the screen dates
   * them instead of calling them "this week". `mood`, `made` and `reach` are
   * frozen with them and describe the same week — a stopped word's last
   * reading is a record, and the row says which week it is about. */
  { key: 'wat-5', term: 'black friday', match: 'phrase', state: 'paused', count: 212, previous: 180, mood: { happy: 96, neutral: 78, unhappy: 28, unclear: 10 }, made: { dm: 88, mentions: 94, stories: 30 }, reach: 4_100_000, addedBy: 'Sam Okafor', addedAt: days(74), pausedAt: days(23), pausedBy: 'Sam Okafor', removedAt: null, removedBy: null, lastCount: 212, lastCountedAt: days(23),
    /*
     * NOTHING IS HELD FROM A STOPPED WORD'S LAST WEEK, AND THE PAGE SAYS SO.
     *
     * The honest answer, not an empty one. Its counts, its mood and its
     * reach are frozen at the stop and are a RECORD; the interactions
     * themselves were weeks or months ago, and what this product holds is
     * this week's. Borrowing a handful of today's conversations to fill
     * three grids would put things in front of somebody that were never
     * counted under this word, on a page whose whole claim is that it
     * shows what was.
     */
    drivers: [],
    sample: [],
  },
  { key: 'wat-6', term: 'gift card', match: 'any', state: 'paused', count: 6, previous: 9, mood: { happy: 2, neutral: 3, unhappy: 1, unclear: 0 }, made: { dm: 5, mentions: 1, stories: 0 }, reach: 23_000, addedBy: 'Alex Mehta', addedAt: days(190), pausedAt: days(96), pausedBy: 'Alex Mehta', removedAt: null, removedBy: null, lastCount: 6, lastCountedAt: days(96),
    /*
     * NOTHING IS HELD FROM A STOPPED WORD'S LAST WEEK, AND THE PAGE SAYS SO.
     *
     * The honest answer, not an empty one. Its counts, its mood and its
     * reach are frozen at the stop and are a RECORD; the interactions
     * themselves were weeks or months ago, and what this product holds is
     * this week's. Borrowing a handful of today's conversations to fill
     * three grids would put things in front of somebody that were never
     * counted under this word, on a page whose whole claim is that it
     * shows what was.
     */
    drivers: [],
    sample: [],
  },
  /* Off the list, and still readable. A term stops earning its row long
   * before the business stops wanting to know what it found. */
  { key: 'wat-7', term: 'old lid', match: 'phrase', state: 'removed', count: 88, previous: 140, mood: { happy: 3, neutral: 19, unhappy: 61, unclear: 5 }, made: { dm: 52, mentions: 30, stories: 6 }, reach: 390_000, addedBy: 'Jo Mara', addedAt: days(400), pausedAt: null, pausedBy: null, removedAt: days(150), removedBy: 'Jo Mara', lastCount: 88, lastCountedAt: days(150),
    /*
     * NOTHING IS HELD FROM A STOPPED WORD'S LAST WEEK, AND THE PAGE SAYS SO.
     *
     * The honest answer, not an empty one. Its counts, its mood and its
     * reach are frozen at the stop and are a RECORD; the interactions
     * themselves were weeks or months ago, and what this product holds is
     * this week's. Borrowing a handful of today's conversations to fill
     * three grids would put things in front of somebody that were never
     * counted under this word, on a page whose whole claim is that it
     * shows what was.
     */
    drivers: [],
    sample: [],
  },
  { key: 'wat-8', term: 'bag seal', match: 'all', state: 'removed', count: 3, previous: 2, mood: { happy: 0, neutral: 1, unhappy: 2, unclear: 0 }, made: { dm: 3, mentions: 0, stories: 0 }, reach: 9_400, addedBy: 'Alex Mehta', addedAt: days(320), pausedAt: null, pausedBy: null, removedAt: days(260), removedBy: 'Alex Mehta', lastCount: 3, lastCountedAt: days(260),
    /*
     * NOTHING IS HELD FROM A STOPPED WORD'S LAST WEEK, AND THE PAGE SAYS SO.
     *
     * The honest answer, not an empty one. Its counts, its mood and its
     * reach are frozen at the stop and are a RECORD; the interactions
     * themselves were weeks or months ago, and what this product holds is
     * this week's. Borrowing a handful of today's conversations to fill
     * three grids would put things in front of somebody that were never
     * counted under this word, on a page whose whole claim is that it
     * shows what was.
     */
    drivers: [],
    sample: [],
  },
];

/**
 * STARS \u2014 what one person set aside to come back to.
 *
 * Seeded across four kinds on purpose, because the one thing a pinned list
 * has to prove on sight is that it holds all of them: a bookmark that only
 * works on the screen you were standing on is a bookmark nobody trusts.
 *
 * `by` IS AN EMPLOYEE, NOT AN ACCOUNT. A pin is one person's, and the only
 * seeded pins belong to the signed-in fixture so that opening the screen as
 * somebody else correctly shows an empty one.
 */
export const STARS = [
  { refId: 'cnv-0101', by: 'emp-0001-aaaa', at: ago(50) },
  { refId: 'mnt-0004', by: 'emp-0001-aaaa', at: ago(220) },
  { refId: 'stm-0001', by: 'emp-0001-aaaa', at: ago(600) },
  { refId: 'cmt-1006', by: 'emp-0001-aaaa', at: ago(1400) },
  /* Somebody else's. It must never show on Alex's screen. */
  { refId: 'cnv-0106', by: 'emp-0003-cccc', at: ago(30) },
];

/** Mood across the week, drawn as a stacked column per day. */
export const MOOD_BY_DAY = [
  { day: WEEK[0], happy: 214, neutral: 96, unhappy: 31, unclear: 70 },
  { day: WEEK[1], happy: 232, neutral: 88, unhappy: 29, unclear: 64 },
  { day: WEEK[2], happy: 241, neutral: 91, unhappy: 44, unclear: 71 },
  { day: WEEK[3], happy: 268, neutral: 103, unhappy: 79, unclear: 88 },
  { day: WEEK[4], happy: 392, neutral: 121, unhappy: 96, unclear: 104 },
  { day: WEEK[5], happy: 318, neutral: 112, unhappy: 88, unclear: 97 },
  { day: WEEK[6], happy: 175, neutral: 74, unhappy: 52, unclear: 61 },
];

/**
 * MOMENTS — a spike, with the explanation attached.
 *
 * THE EXPLANATION IS THE PRODUCT. "Mentions are up 340%" is an alarm, and an
 * alarm with no cause is just a worse mood. A moment carries the curve, the
 * accounts that drove it, the post it hangs off and a handful of things
 * people actually said — enough that somebody can decide in a minute whether
 * it needs them.
 *
 * `status` is rising / cooling / settled rather than a severity, because the
 * same spike needs a different answer depending on which way it is going.
 */
export const MOMENTS = [
  {
    refId: 'mom-0001',
    title: 'The packaging reveal',
    line: 'People are posting the new box without being asked to.',
    tone: 'good',
    status: 'rising',
    startedAt: days(4),
    count: 140,
    baseline: 31,
    curve: [4, 6, 9, 11, 38, 44, 28],
    mood: { happy: 109, neutral: 21, unhappy: 6, unclear: 4 },
    /* WHO DROVE IT, not just how much of it there was. A spike of 140 that is
     * six big accounts is a different event from a spike of 140 that is 140
     * people, and the answer to each is different too. */
    drivers: [
      { handle: '@thecoffeearchive', followerCount: 2_100_000, posts: 3, isVerified: true },
      { handle: '@morningritual', followerCount: 418_000, posts: 2, isVerified: true },
      { handle: '@slowbrewdaily', followerCount: 184_000, posts: 9, isVerified: false },
      { handle: '@kettle.and.co', followerCount: 96_000, posts: 1, isVerified: false },
      { handle: '@packaginglove', followerCount: 140_000, posts: 2, isVerified: true },
      { handle: '@designforbreakfast', followerCount: 98_000, posts: 1, isVerified: false },
      { handle: '@the.unboxing.edit', followerCount: 76_000, posts: 6, isVerified: false },
      { handle: '@studio.paperfold', followerCount: 58_000, posts: 2, isVerified: false },
      { handle: '@c.nwosu', followerCount: 43_000, posts: 1, isVerified: false },
      { handle: '@matte.and.kraft', followerCount: 31_000, posts: 2, isVerified: false },
      { handle: '@j.sandoval', followerCount: 24_000, posts: 1, isVerified: false },
      { handle: '@the.brand.shelf', followerCount: 17_000, posts: 2, isVerified: false },
      { handle: '@e.haddad', followerCount: 12_000, posts: 3, isVerified: false },
      { handle: '@foldandseal', followerCount: 8_400, posts: 1, isVerified: false },
      { handle: '@n.petrova', followerCount: 5_900, posts: 2, isVerified: false },
      { handle: '@quietgoods', followerCount: 4_200, posts: 1, isVerified: false },
      { handle: '@t.abubakar', followerCount: 2_800, posts: 2, isVerified: false },
      { handle: '@r.linnell', followerCount: 1_700, posts: 1, isVerified: false },
    ],
    /*
     * WHAT THIS MOMENT IS MADE OF, ACROSS EVERY KIND.
     *
     * This was direct messages only, so the one screen that exists to
     * explain a spike listed the handful of DMs behind it and none of the
     * mentions or story tags the spike actually consisted of. Every refId
     * here names a row that already exists, and the accounts in them are
     * the accounts named in `drivers` above.
     *
     * NOT THE SAME LIST AS `SIGNALS[].sample`, which is two lines of this
     * file away and looks identical. That one is the cohort the INBOX
     * opens for `?signal=`, and the inbox is direct-message-only — putting
     * a mention refId in it would hand the inbox a row it cannot hold.
     */
    sample: ['mnt-0001', 'stm-0001', 'stm-0005', 'cnv-0104', 'cnv-0109'],
  },
  {
    refId: 'mom-0002',
    title: 'Delivery delays after the bank holiday',
    line: 'Orders placed on the 28th have not moved, and tracking is not updating.',
    tone: 'bad',
    status: 'rising',
    startedAt: days(5),
    count: 61,
    baseline: 19,
    curve: [2, 3, 4, 9, 14, 16, 13],
    mood: { happy: 1, neutral: 8, unhappy: 46, unclear: 6 },
    drivers: [
      { handle: '@priyacooks', followerCount: 132_000, posts: 2, isVerified: true },
      { handle: '@tom.whitfield', followerCount: 58_000, posts: 1, isVerified: false },
      { handle: '@dani.l', followerCount: 9_800, posts: 3, isVerified: false },
      { handle: '@l.fontaine', followerCount: 34_000, posts: 2, isVerified: false },
      { handle: '@the.morning.edit', followerCount: 21_000, posts: 1, isVerified: false },
      { handle: '@s.ravel', followerCount: 14_000, posts: 8, isVerified: false },
      { handle: '@cupboard.love', followerCount: 9_600, posts: 2, isVerified: false },
      { handle: '@m.oduya', followerCount: 6_100, posts: 1, isVerified: false },
      { handle: '@kitchen.table.co', followerCount: 4_300, posts: 2, isVerified: false },
      { handle: '@v.ionescu', followerCount: 2_900, posts: 1, isVerified: false },
      { handle: '@the.small.batch', followerCount: 1_800, posts: 2, isVerified: false },
      { handle: '@h.takagi', followerCount: 1_200, posts: 1, isVerified: false },
      { handle: '@a.whitmore', followerCount: 780, posts: 2, isVerified: false },
    ],
    /*
     * WHAT THIS MOMENT IS MADE OF, ACROSS EVERY KIND.
     *
     * This was direct messages only, so the one screen that exists to
     * explain a spike listed the handful of DMs behind it and none of the
     * mentions or story tags the spike actually consisted of. Every refId
     * here names a row that already exists, and the accounts in them are
     * the accounts named in `drivers` above.
     *
     * NOT THE SAME LIST AS `SIGNALS[].sample`, which is two lines of this
     * file away and looks identical. That one is the cohort the INBOX
     * opens for `?signal=`, and the inbox is direct-message-only — putting
     * a mention refId in it would hand the inbox a row it cannot hold.
     */
    sample: ['mnt-0009', 'mnt-0012', 'cnv-0102', 'cnv-0106', 'cnv-0111', 'cnv-0117'],
  },
  {
    refId: 'mom-0003',
    title: 'Brigading on the sustainability post',
    line: 'Nineteen accounts, fourteen of them made this month, all on one post.',
    tone: 'bad',
    status: 'cooling',
    startedAt: days(2),
    count: 23,
    baseline: 4,
    curve: [0, 0, 1, 2, 14, 5, 1],
    mood: { happy: 0, neutral: 0, unhappy: 21, unclear: 2 },
    /*
     * The follower counts here are the finding. Twenty-three comments from
     * accounts with a combined 900 followers is not an audience turning on
     * you — and a community manager who cannot see that will read it as one.
     */
    drivers: [
      { handle: '@real_truth_2026', followerCount: 12, posts: 4, isVerified: false },
      { handle: '@greenwash_watch_', followerCount: 41, posts: 6, isVerified: false },
      { handle: '@acct_8821', followerCount: 3, posts: 5, isVerified: false },
      { handle: '@b.novak', followerCount: 14, posts: 1, isVerified: false },
      { handle: '@k.rosales', followerCount: 11, posts: 2, isVerified: false },
      { handle: '@new.here.2026', followerCount: 9, posts: 1, isVerified: false },
      { handle: '@j.okonkwo', followerCount: 7, posts: 3, isVerified: false },
      { handle: '@t.persson', followerCount: 6, posts: 1, isVerified: false },
      { handle: '@acct.4471', followerCount: 4, posts: 2, isVerified: false },
    ],
    /*
     * WHAT THIS MOMENT IS MADE OF, ACROSS EVERY KIND.
     *
     * This was direct messages only, so the one screen that exists to
     * explain a spike listed the handful of DMs behind it and none of the
     * mentions or story tags the spike actually consisted of. Every refId
     * here names a row that already exists, and the accounts in them are
     * the accounts named in `drivers` above.
     *
     * NOT THE SAME LIST AS `SIGNALS[].sample`, which is two lines of this
     * file away and looks identical. That one is the cohort the INBOX
     * opens for `?signal=`, and the inbox is direct-message-only — putting
     * a mention refId in it would hand the inbox a row it cannot hold.
     */
    sample: ['mnt-0006', 'cnv-0107'],
  },
  /*
   * ═══════════════════════════════════════════════════════════════════════
   *  THE FOUR THAT HAD NO PAGE.
   * ═══════════════════════════════════════════════════════════════════════
   *
   * Signals used to draw two lists: the seven topics, and three moments.
   * Three of the seven topics had a moment behind them and four did not, so
   * four rows on a screen whose first rule is NOTHING IS SHOWN THAT CANNOT
   * BE OPENED had nothing under them to open. The two lists are one list
   * now and every row in it leads somewhere, which means every topic the
   * Eye is prepared to RANK is a topic it is prepared to EXPLAIN.
   *
   * A MOMENT IS NOT ALWAYS AN ALARM. Two of these four are quiet on
   * purpose: oat milk is `settled` and carries no verdict at all, and
   * refunds is bad news that is `cooling`. A product whose case files are
   * all fires teaches people that opening one is bad news, and then the
   * quiet weeks — the ones where something is working — go unread.
   */
  {
    refId: 'mom-0004',
    title: 'The Bristol shop is being recommended',
    line: 'People nobody sent anything to are telling other people where to go.',
    tone: 'good',
    status: 'rising',
    startedAt: days(6),
    count: 19,
    baseline: 2,
    curve: [0, 1, 1, 2, 4, 6, 5],
    mood: { happy: 14, neutral: 4, unhappy: 0, unclear: 1 },
    /*
     * SMALL ACCOUNTS, AND THAT IS THE FINDING HERE TOO — the other way up
     * from the brigading row. Nobody in this list has an audience worth
     * buying, and between them they are the reason a shop that opened six
     * days ago has a queue. This is what an opening looks like when it is
     * working, and it is invisible to anything sorted by follower count.
     */
    drivers: [
      { handle: '@l.varga', followerCount: 16_400, posts: 1, isVerified: true },
      { handle: '@dani.l', followerCount: 9_800, posts: 2, isVerified: false },
      { handle: '@cliftonlarder', followerCount: 4_200, posts: 2, isVerified: false },
      { handle: '@aisha.noor', followerCount: 3_100, posts: 8, isVerified: false },
      { handle: '@t.caldwell', followerCount: 9_200, posts: 2, isVerified: false },
      { handle: '@the.quiet.shelf', followerCount: 6_400, posts: 1, isVerified: false },
      { handle: '@d.marchetti', followerCount: 4_100, posts: 5, isVerified: false },
      { handle: '@p.nyberg', followerCount: 2_700, posts: 1, isVerified: false },
      { handle: '@small.hours.co', followerCount: 1_900, posts: 2, isVerified: false },
      { handle: '@u.bashir', followerCount: 1_200, posts: 1, isVerified: false },
      { handle: '@e.rowntree', followerCount: 840, posts: 2, isVerified: false },
      { handle: '@m.villanueva', followerCount: 520, posts: 1, isVerified: false },
    ],
    sample: ['mnt-0005', 'mnt-0007', 'mnt-0013', 'stm-0003', 'stm-0004', 'cnv-0110', 'cnv-0115', 'cnv-0203'],
  },
  {
    refId: 'mom-0005',
    title: 'Collaboration offers are stacking up',
    line: 'Twelve approaches in a week, and four of them are from accounts bigger than yours.',
    tone: 'good',
    status: 'rising',
    startedAt: days(11),
    count: 12,
    baseline: 7,
    curve: [1, 2, 1, 2, 2, 3, 1],
    mood: { happy: 7, neutral: 5, unhappy: 0, unclear: 0 },
    /*
     * TWELVE INTERACTIONS AND 2.6M OF REACH. The smallest count on the
     * screen and the second-widest carry, which is the whole argument for
     * ranking by both: sorted by volume this row is second from last, and
     * it is the one with money in it.
     */
    drivers: [
      { handle: '@thecoffeearchive', followerCount: 2_100_000, posts: 1, isVerified: true },
      { handle: '@morningritual', followerCount: 418_000, posts: 1, isVerified: true },
      { handle: '@l.varga', followerCount: 16_400, posts: 1, isVerified: true },
      { handle: '@the.daily.pour', followerCount: 28_000, posts: 2, isVerified: false },
      { handle: '@g.stanhope', followerCount: 19_000, posts: 1, isVerified: false },
      { handle: '@beanandbody', followerCount: 14_000, posts: 9, isVerified: false },
      { handle: '@a.ferreyra', followerCount: 9_600, posts: 2, isVerified: false },
      { handle: '@the.long.black', followerCount: 7_100, posts: 1, isVerified: false },
      { handle: '@n.kilbride', followerCount: 5_300, posts: 2, isVerified: false },
      { handle: '@pour.over.people', followerCount: 3_800, posts: 1, isVerified: false },
      { handle: '@s.achterberg', followerCount: 2_600, posts: 2, isVerified: false },
      { handle: '@c.mensah', followerCount: 1_800, posts: 3, isVerified: false },
      { handle: '@the.third.cup', followerCount: 1_100, posts: 1, isVerified: false },
      { handle: '@w.fairhurst', followerCount: 700, posts: 2, isVerified: false },
    ],
    sample: ['mnt-0003', 'cnv-0101', 'cnv-0105', 'cnv-0112', 'cnv-0122'],
  },
  {
    refId: 'mom-0006',
    title: 'Oat milk, at its usual rate',
    line: 'Forty-four mentions, which is what oat milk does every week. Nothing has changed.',
    /*
     * NO VERDICT, AND IT IS A REAL ANSWER.
     *
     * 19 happy against 20 neutral is not a delight and not a problem, and
     * `moodTone` returns `flat` for it — the one case the rule exists for.
     * The page and the row both take their colour from that, so nothing on
     * this moment is painted a verdict it did not reach. A topic that is
     * merely steady is the commonest thing a business has, and a product
     * that can only draw alarm has nothing to say about most weeks.
     */
    tone: 'flat',
    status: 'settled',
    startedAt: days(180),
    count: 44,
    baseline: 38,
    curve: [7, 5, 6, 8, 5, 7, 6],
    mood: { happy: 19, neutral: 20, unhappy: 3, unclear: 2 },
    drivers: [
      { handle: '@slowbrewdaily', followerCount: 184_000, posts: 3, isVerified: false },
      { handle: '@kettle.and.co', followerCount: 96_000, posts: 2, isVerified: false },
      { handle: '@benj_makes', followerCount: 2_400, posts: 8, isVerified: false },
      { handle: '@r.castellanos', followerCount: 41_000, posts: 2, isVerified: false },
      { handle: '@the.label.lab', followerCount: 28_000, posts: 1, isVerified: false },
      { handle: '@o.brennan', followerCount: 19_000, posts: 6, isVerified: false },
      { handle: '@shelf.appeal', followerCount: 12_000, posts: 2, isVerified: false },
      { handle: '@k.adesanya', followerCount: 7_800, posts: 1, isVerified: false },
      { handle: '@the.print.run', followerCount: 5_200, posts: 2, isVerified: false },
      { handle: '@l.vermeer', followerCount: 3_400, posts: 1, isVerified: false },
      { handle: '@f.okoye', followerCount: 2_100, posts: 2, isVerified: false },
      { handle: '@d.ashworth', followerCount: 1_300, posts: 1, isVerified: false },
    ],
    sample: ['mnt-0010', 'mnt-0011', 'stm-0002', 'stm-0006', 'cnv-0202', 'cnv-0206'],
  },
  {
    refId: 'mom-0007',
    title: 'Refunds are easing off',
    line: 'Twenty-eight this week against thirty-one, and the run of double charges has stopped.',
    /*
     * BAD NEWS, COOLING. The tone is about the SUBJECT and the status is
     * about the DIRECTION, and keeping them apart is why this row can be
     * red and falling at once. Flipping the tone to good because the line
     * goes down would say refunds are a good thing; the green on the
     * number already says the fall is.
     */
    tone: 'bad',
    status: 'cooling',
    startedAt: days(30),
    count: 28,
    baseline: 31,
    curve: [6, 5, 4, 4, 3, 3, 3],
    mood: { happy: 2, neutral: 6, unhappy: 18, unclear: 2 },
    drivers: [
      { handle: '@tom.whitfield', followerCount: 58_000, posts: 1, isVerified: false },
      { handle: '@h_okonjo', followerCount: 1_100, posts: 1, isVerified: false },
      { handle: '@m.castellano', followerCount: 740, posts: 2, isVerified: false },
      { handle: '@s.ferreira', followerCount: 310, posts: 3, isVerified: false },
      { handle: '@h.lindgren', followerCount: 210, posts: 2, isVerified: false },
      { handle: '@the.late.order', followerCount: 160, posts: 1, isVerified: false },
      { handle: '@p.oyelowo', followerCount: 130, posts: 8, isVerified: false },
      { handle: '@j.marchand', followerCount: 95, posts: 2, isVerified: false },
      { handle: '@still.waiting.co', followerCount: 75, posts: 1, isVerified: false },
      { handle: '@v.anand', followerCount: 55, posts: 2, isVerified: false },
      { handle: '@t.eriksen', followerCount: 40, posts: 1, isVerified: false },
      { handle: '@m.bamigbola', followerCount: 30, posts: 2, isVerified: false },
    ],
    sample: ['cnv-0103', 'cnv-0108', 'cnv-0116', 'cnv-0119'],
  },
];

/**
 * THE AUDIENCE — who is talking, ordered by how far their voice carries.
 *
 * `standing` is the thing an inbox cannot tell you: not what this person said
 * once, but what they have been to you over time. Somebody who has praised
 * you four times and is now unhappy is a different problem from a stranger
 * who is unhappy, and they should not be answered by the same person in the
 * same tone.
 */
export const AUDIENCE = [
  {
    refId: 'cus-0101', handle: '@thecoffeearchive', displayName: 'The Coffee Archive', platform: 'instagram',
    followerCount: 2_100_000, isVerified: true, followsUs: true, standing: 'champion',
    conversationCount: 7, unanswered: 1, mood: 'happy', lastSeenAt: days(2),
    topics: ['Collaboration offer', 'The new packaging'], firstSeenAt: days(430),
  },
  {
    refId: 'cus-0102', handle: '@morningritual', displayName: 'Morning Ritual', platform: 'instagram',
    followerCount: 418_000, isVerified: true, followsUs: true, standing: 'champion',
    conversationCount: 12, unanswered: 0, mood: 'happy', lastSeenAt: ago(190),
    topics: ['The new packaging', 'Oat milk'], firstSeenAt: days(610),
  },
  {
    refId: 'cus-0103', handle: '@slowbrewdaily', displayName: 'Slow Brew Daily', platform: 'instagram',
    followerCount: 184_000, isVerified: false, followsUs: true, standing: 'champion',
    conversationCount: 21, unanswered: 0, mood: 'happy', lastSeenAt: ago(44),
    topics: ['The new packaging'], firstSeenAt: days(800),
  },
  {
    refId: 'cus-0104', handle: '@priyacooks', displayName: 'Priya Raman', platform: 'instagram',
    followerCount: 132_000, isVerified: true, followsUs: true, standing: 'critic',
    conversationCount: 9, unanswered: 2, mood: 'unhappy', lastSeenAt: ago(14),
    topics: ['Delivery and tracking', 'Refunds'], firstSeenAt: days(340),
  },
  {
    refId: 'cus-0105', handle: '@kettle.and.co', displayName: 'Kettle & Co', platform: 'instagram',
    followerCount: 96_000, isVerified: false, followsUs: false, standing: 'neutral',
    conversationCount: 2, unanswered: 1, mood: 'neutral', lastSeenAt: ago(300),
    topics: ['Collaboration offer'], firstSeenAt: days(60),
  },
  {
    refId: 'cus-0106', handle: '@tom.whitfield', displayName: 'Tom Whitfield', platform: 'instagram',
    followerCount: 58_000, isVerified: false, followsUs: true, standing: 'critic',
    conversationCount: 14, unanswered: 3, mood: 'unhappy', lastSeenAt: ago(90),
    topics: ['Delivery and tracking'], firstSeenAt: days(500),
  },
  {
    refId: 'cus-0107', handle: '@dani.l', displayName: 'Dani L.', platform: 'instagram',
    followerCount: 9_800, isVerified: false, followsUs: true, standing: 'critic',
    conversationCount: 6, unanswered: 1, mood: 'unhappy', lastSeenAt: ago(420),
    topics: ['Delivery and tracking'], firstSeenAt: days(210),
  },
  {
    refId: 'cus-0108', handle: '@aisha.noor', displayName: 'Aisha Noor', platform: 'instagram',
    followerCount: 3_100, isVerified: false, followsUs: true, standing: 'champion',
    conversationCount: 18, unanswered: 0, mood: 'happy', lastSeenAt: days(3),
    topics: ['Oat milk', 'The Bristol opening'], firstSeenAt: days(900),
  },
  {
    refId: 'cus-0109', handle: '@benj_makes', displayName: 'Ben J', platform: 'instagram',
    followerCount: 2_400, isVerified: false, followsUs: false, standing: 'neutral',
    conversationCount: 3, unanswered: 0, mood: 'neutral', lastSeenAt: ago(600),
    topics: ['The new packaging'], firstSeenAt: days(28),
  },
  {
    refId: 'cus-0110', handle: '@h_okonjo', displayName: 'Hana Okonjo', platform: 'instagram',
    followerCount: 1_100, isVerified: false, followsUs: true, standing: 'critic',
    conversationCount: 4, unanswered: 1, mood: 'unhappy', lastSeenAt: ago(1500),
    topics: ['Delivery and tracking'], firstSeenAt: days(150),
  },
  {
    refId: 'cus-0111', handle: '@greenwash_watch_', displayName: null, platform: 'instagram',
    followerCount: 41, isVerified: false, followsUs: false, standing: 'hostile',
    conversationCount: 6, unanswered: 0, mood: 'unhappy', lastSeenAt: days(2),
    topics: ['Abuse on the sustainability post'], firstSeenAt: days(11),
  },
  {
    refId: 'cus-0112', handle: '@real_truth_2026', displayName: null, platform: 'instagram',
    followerCount: 12, isVerified: false, followsUs: false, standing: 'hostile',
    conversationCount: 4, unanswered: 0, mood: 'unhappy', lastSeenAt: days(2),
    topics: ['Abuse on the sustainability post'], firstSeenAt: days(9),
  },

  /*
   * FIVE THAT WERE MISSING, three of them dangling before today.
   *
   * `cus-0113`, `cus-0114` and `cus-0115` were already referenced by threads
   * in the inbox and had no row here at all, so opening the person behind
   * those threads reached a page with nothing on it. Nothing in the
   * verification kit could see it: every import resolved and every data
   * method existed, and the only symptom was a screen a person had to click
   * three times to reach.
   */
  {
    refId: 'cus-0113', handle: '@m.castellano', displayName: 'Marco Castellano', platform: 'instagram',
    followerCount: 740, isVerified: false, followsUs: true, standing: 'critic',
    conversationCount: 4, unanswered: 2, mood: 'unhappy', lastSeenAt: ago(300),
    topics: ['Refunds', 'Damaged on arrival'], firstSeenAt: days(64),
  },
  {
    refId: 'cus-0114', handle: '@s.ferreira', displayName: 'Sofia Ferreira', platform: 'instagram',
    followerCount: 310, isVerified: false, followsUs: true, standing: 'neutral',
    conversationCount: 3, unanswered: 1, mood: 'neutral', lastSeenAt: ago(1400),
    topics: ['Refunds', 'Wrong item'], firstSeenAt: days(90),
  },
  {
    refId: 'cus-0115', handle: '@l.varga', displayName: 'Lena Varga', platform: 'instagram',
    followerCount: 16_400, isVerified: true, followsUs: false, standing: 'neutral',
    conversationCount: 2, unanswered: 1, mood: 'neutral', lastSeenAt: ago(55),
    topics: ['Press'], firstSeenAt: days(21),
  },
  {
    refId: 'cus-0116', handle: '@cliftonlarder', displayName: 'Clifton Larder', platform: 'instagram',
    followerCount: 4_200, isVerified: false, followsUs: true, standing: 'neutral',
    conversationCount: 1, unanswered: 1, mood: 'neutral', lastSeenAt: ago(2100),
    topics: ['Collaboration offer'], firstSeenAt: days(4),
  },
  {
    refId: 'cus-0117', handle: '@tour_dates_uk', displayName: 'Tour Dates UK', platform: 'instagram',
    followerCount: 31_000, isVerified: false, followsUs: false, standing: 'neutral',
    conversationCount: 1, unanswered: 0, mood: 'unclear', lastSeenAt: ago(700),
    topics: ['Not about this account'], firstSeenAt: ago(700),
  },
  /*
   * SOMEBODY WE KNOW ONLY FROM A TAG, and the reason the person page has two
   * shapes.
   *
   * A city round-up account put us in a post and has never messaged us. We
   * therefore hold NO scoped id for them, and `getInstagramUserProfile` —
   * the only source of the picture, the follower count, the verified flag
   * and the two follow flags — is keyed on exactly that. `business_discovery`
   * would answer it and is refused with `(#10)` until App Review.
   *
   * So those fields are NULL rather than absent-and-defaulted-to-zero. "We
   * do not know" and "nought followers" are different claims and the page
   * must never make the second one on the platform's behalf.
   */
  {
    refId: 'cus-0130', handle: '@bristolfoodscene', displayName: 'Bristol Food Scene',
    platform: 'instagram', followerCount: null, isVerified: null, followsUs: null,
    standing: 'neutral', conversationCount: 0, unanswered: 0, mood: 'happy',
    lastSeenAt: days(3), topics: [], firstSeenAt: days(3),
  },
];

/**
 * The sample of conversations the lanes show.
 *
 * Written rather than generated: thirty rows of invented names teach nothing,
 * and the whole value of looking at a prototype is reading something a person
 * might really have sent. `topic.subject` is in the model's words, which is
 * the field that makes a list skimmable — a row that says "Delivery and
 * tracking · still nothing after nine days" is read; a row that says
 * "complaint" is counted.
 */
const thread = (refId, extra) => ({
  refId,
  conversationKind: extra.kind ?? 'direct_message',
  platform: 'instagram',
  status: extra.status ?? 'open',
  canReply: extra.canReply ?? true,
  canModerateComments: extra.canModerate ?? false,
  replyBlockedReason: extra.replyBlockedReason ?? null,
  subject: extra.subject,
  mentionContext: extra.mentionContext ?? null,
  lane: extra.lane,
  topic: { category: extra.category, subject: extra.topicSubject ?? extra.subject },
  reading: { mood: extra.mood, trajectory: extra.trajectory ?? 'in_progress', turn: extra.turn ?? 'moving' },
  customer: {
    refId: extra.customerRefId,
    displayName: extra.displayName ?? null,
    handle: extra.handle,
    avatarUrl: null,
    followsUs: extra.followsUs ?? false,
    isVerified: extra.isVerified ?? false,
    followerCount: extra.followerCount,
    standing: extra.standing ?? 'neutral',
    /*
     * WHY THIS WAS PUT IN FRONT OF A PERSON.
     *
     * The Eye reads; it does not reply. So this is never "the assistant gave
     * up and handed over" — there is nothing to hand over from. It is the
     * reading itself saying: of the three thousand things that arrived, this
     * is one a person should not let through unread.
     */
    flagged: {
      needsPerson: extra.needsHuman ?? false,
      reason: extra.needsHumanReason ?? null,
      seenBefore: null,
    },
  },
  assignedTo: extra.assignedTo ?? null,
  /* Every time this thread changed hands, and what the person moving it said.
   * Written by team.reassign(); seeded here so the thread screen has one to
   * draw without somebody performing a move first. */
  handover: extra.handover ?? [],
  unreadCount: extra.unread ?? 0,
  messageCount: extra.messages ?? 2,
  lastMessageAt: extra.lastAt,
  waitingSince: extra.waitingSince ?? null,
});

const ALEX = { refId: 'emp-0001-aaaa', name: 'Alex Mehta' };
const SAM = { refId: 'emp-0002-bbbb', name: 'Sam Okafor' };
const JO = { refId: 'emp-0003-cccc', name: 'Jo Mara' };

export const EYE_CONVERSATIONS = [
  thread('cnv-0101', {
    lane: 'opportunities', category: 'business_proposal', mood: 'neutral', trajectory: 'stalled',
    subject: 'Collaboration for the spring series — budget attached',
    handle: '@thecoffeearchive', displayName: 'The Coffee Archive', customerRefId: 'cus-0101',
    followerCount: 2_100_000, isVerified: true, followsUs: true, standing: 'champion',
    needsHuman: true, needsHumanReason: 'A commercial offer with a budget in it. Somebody has to decide a number.',
    /* On the owner, and the activity log says when and by whom: Jo handed
     * all three wholesale threads over because she cannot price them. A
     * log entry naming threads that sit on nobody is a log entry nobody
     * believes the second time. */
    assignedTo: ALEX, unread: 1, messages: 3, lastAt: ago(1260), waitingSince: ago(1260),
  }),
  thread('cnv-0102', {
    lane: 'complaints', category: 'complaint', mood: 'unhappy', trajectory: 'escalating',
    subject: 'Day six, no tracking update, no reply',
    topicSubject: 'Delivery and tracking · third time this year',
    handle: '@priyacooks', displayName: 'Priya Raman', customerRefId: 'cus-0104',
    followerCount: 132_000, isVerified: true, followsUs: true, standing: 'critic',
    needsHuman: true, needsHumanReason: 'Unhappy, and has been here before.',
    assignedTo: SAM, unread: 3, messages: 11, lastAt: ago(14), waitingSince: ago(14),
  }),
  thread('cnv-0103', {
    lane: 'needs_you', category: 'help_request', mood: 'unhappy', trajectory: 'struggling',
    subject: 'Charged twice for one order',
    topicSubject: 'Refunds · charged twice',
    handle: '@m.castellano', displayName: 'Marco Castellano', customerRefId: 'cus-0113',
    followerCount: 740, followsUs: true,
    needsHuman: true, needsHumanReason: 'Money is involved, and nobody has replied.',
    assignedTo: SAM, unread: 1, messages: 5, lastAt: ago(1860), waitingSince: ago(1860),
    handover: [{
      at: ago(1700), by: 'Jo Mara', from: 'Jo Mara', to: 'Sam Okafor',
      note: 'He was promised a refund on the phone on the 2nd and it never went out. '
        + 'Check with ops before you answer \u2014 do not promise a date twice.',
    }],
  }),
  thread('cnv-0104', {
    lane: 'praise', category: 'appreciation', mood: 'happy', trajectory: 'closing', turn: 'resolving',
    kind: 'mention',
    subject: 'ok the new packaging is genuinely beautiful, who did this',
    topicSubject: 'The new packaging',
    handle: '@morningritual', displayName: 'Morning Ritual', customerRefId: 'cus-0102',
    followerCount: 418_000, isVerified: true, followsUs: true, standing: 'champion',
    assignedTo: null, messages: 1, lastAt: ago(190),
    mentionContext: { kind: 'story', note: 'Mentioned you in a story. Stories expire; the text is kept.' },
  }),
  thread('cnv-0105', {
    lane: 'opportunities', category: 'business_proposal', mood: 'neutral',
    subject: 'Wholesale enquiry — 40 cafés across the south west',
    handle: '@kettle.and.co', displayName: 'Kettle & Co', customerRefId: 'cus-0105',
    followerCount: 96_000, standing: 'neutral',
    needsHuman: true, needsHumanReason: 'Reads like money. Nobody has answered it.',
    assignedTo: ALEX, unread: 1, messages: 2, lastAt: ago(1310), waitingSince: ago(1310),
  }),
  thread('cnv-0106', {
    lane: 'complaints', category: 'complaint', mood: 'unhappy', trajectory: 'escalating', kind: 'comment_thread',
    subject: 'anyone else still waiting on an order from the 28th?',
    topicSubject: 'Delivery and tracking · asking publicly',
    handle: '@tom.whitfield', displayName: 'Tom Whitfield', customerRefId: 'cus-0106',
    followerCount: 58_000, followsUs: true, standing: 'critic', canModerate: true,
    needsHuman: true, needsHumanReason: 'Public, and gathering replies.',
    assignedTo: JO, unread: 2, messages: 7, lastAt: ago(90), waitingSince: ago(90),
  }),
  thread('cnv-0107', {
    lane: 'abuse', category: 'abuse', mood: 'unhappy', trajectory: 'stalled', kind: 'comment_thread',
    subject: '[hidden — abusive language]',
    topicSubject: 'Abuse on the sustainability post',
    handle: '@greenwash_watch_', customerRefId: 'cus-0111',
    followerCount: 41, standing: 'hostile', canModerate: true,
    assignedTo: null, messages: 6, lastAt: days(2),
  }),
  thread('cnv-0108', {
    lane: 'complaints', category: 'complaint', mood: 'unhappy',
    subject: 'Refund still not showing after 10 days',
    topicSubject: 'Refunds · not received',
    handle: '@s.ferreira', displayName: 'Sofia Ferreira', customerRefId: 'cus-0114',
    followerCount: 310, followsUs: true,
    assignedTo: SAM, unread: 1, messages: 4, lastAt: ago(2600), waitingSince: ago(2600),
  }),
  thread('cnv-0109', {
    lane: 'praise', category: 'appreciation', mood: 'happy', trajectory: 'closing', turn: 'resolving',
    kind: 'comment_thread',
    subject: 'unboxed this on my story — the compostable liner actually works',
    topicSubject: 'The new packaging',
    handle: '@slowbrewdaily', displayName: 'Slow Brew Daily', customerRefId: 'cus-0103',
    followerCount: 184_000, followsUs: true, standing: 'champion', canModerate: true,
    assignedTo: null, messages: 2, lastAt: ago(44),
  }),
  thread('cnv-0110', {
    lane: 'needs_you', category: 'enquiry', mood: 'happy',
    subject: 'Is the Bristol shop open on Sundays?',
    topicSubject: 'The Bristol opening · hours',
    handle: '@aisha.noor', displayName: 'Aisha Noor', customerRefId: 'cus-0108',
    followerCount: 3_100, followsUs: true, standing: 'champion',
    needsHuman: true, needsHumanReason: 'Asks something this account has never answered publicly.',
    assignedTo: null, unread: 1, messages: 2, lastAt: ago(620), waitingSince: ago(620),
  }),
  thread('cnv-0111', {
    lane: 'complaints', category: 'complaint', mood: 'unhappy', trajectory: 'stalled',
    subject: 'took 9 days and nobody told me anything',
    topicSubject: 'Delivery and tracking · after the fact',
    handle: '@h_okonjo', displayName: 'Hana Okonjo', customerRefId: 'cus-0110',
    followerCount: 1_100, followsUs: true, standing: 'critic',
    canReply: false, replyBlockedReason: 'REPLY_WINDOW_EXPIRED',
    assignedTo: null, messages: 3, lastAt: ago(1500),
  }),
  thread('cnv-0112', {
    lane: 'needs_you', category: 'contact_request', mood: 'neutral',
    subject: 'Press enquiry — can somebody call me today',
    handle: '@l.varga', displayName: 'Lena Varga', customerRefId: 'cus-0115',
    followerCount: 16_400, isVerified: true,
    needsHuman: true, needsHumanReason: 'Asked to speak to a person, by name.',
    assignedTo: JO, unread: 1, messages: 2, lastAt: ago(55), waitingSince: ago(55),
  }),

  /*
   * ──────────────────────────────────────────────────────────────────────
   * THE SECOND DOZEN, ADDED BECAUSE THREE ROWS READS AS A DEAD PRODUCT.
   *
   * The lane strip claimed "28 · showing 3" and the inbox rendered a short
   * column with a void beside it. Every number on every other screen was
   * built for a business taking three thousand messages a week, and the one
   * screen where you actually see the messages had three of them.
   *
   * These are not padding. Each one earns a place by covering a state the
   * first twelve did not: a thread already answered and waiting on them, a
   * returning champion who has turned, an allergen question that is a
   * safety matter rather than an enquiry, a bot, a wrong-account mention, a
   * resolved complaint that should drop out of the lane. A fixture that
   * only holds the happy shapes is a fixture that hides the bugs.
   */

  thread('cnv-0113', {
    lane: 'needs_you', category: 'enquiry', mood: 'neutral',
    subject: 'Do the oat bags contain any nuts? Severe allergy',
    topicSubject: 'Allergens \u00b7 nuts',
    handle: '@dani.l', displayName: 'Dani L.', customerRefId: 'cus-0107',
    followerCount: 9_800, followsUs: true, standing: 'critic',
    needsHuman: true, needsHumanReason: 'An allergy question. Getting this wrong is not a service failure, it is a safety one.',
    assignedTo: null, unread: 1, messages: 1, lastAt: ago(95), waitingSince: ago(95),
  }),
  thread('cnv-0114', {
    lane: 'needs_you', category: 'enquiry', mood: 'neutral',
    subject: 'Can I change the delivery address on an order placed this morning?',
    topicSubject: 'Delivery and tracking \u00b7 address change',
    handle: '@benj_makes', displayName: 'Ben J', customerRefId: 'cus-0109',
    followerCount: 2_400, standing: 'neutral',
    needsHuman: true, needsHumanReason: 'Time-limited. The order ships this afternoon.',
    assignedTo: null, unread: 1, messages: 1, lastAt: ago(38), waitingSince: ago(38),
  }),
  thread('cnv-0115', {
    lane: 'needs_you', category: 'enquiry', mood: 'happy', kind: 'comment_thread',
    subject: 'what time do you open on the 26th?',
    topicSubject: 'The Bristol opening \u00b7 hours',
    handle: '@slowbrewdaily', displayName: 'Slow Brew Daily', customerRefId: 'cus-0103',
    followerCount: 184_000, followsUs: true, standing: 'champion', canModerate: true,
    needsHuman: true, needsHumanReason: 'Asked publicly, under the opening post, where everybody can see it unanswered.',
    assignedTo: null, unread: 1, messages: 1, lastAt: ago(210), waitingSince: ago(210),
  }),
  thread('cnv-0116', {
    lane: 'needs_you', category: 'help_request', mood: 'unhappy',
    subject: 'Bag arrived split, beans everywhere',
    topicSubject: 'Damaged on arrival',
    handle: '@m.castellano', displayName: 'Marco Castellano', customerRefId: 'cus-0113',
    followerCount: 740, followsUs: true,
    needsHuman: true, needsHumanReason: 'Second problem in a fortnight from the same person.',
    assignedTo: JO, unread: 2, messages: 3, lastAt: ago(300), waitingSince: ago(300),
  }),

  thread('cnv-0117', {
    lane: 'complaints', category: 'complaint', mood: 'unhappy', trajectory: 'escalating',
    subject: 'Third order in a row that has turned up late',
    topicSubject: 'Delivery and tracking \u00b7 repeat',
    handle: '@priyacooks', displayName: 'Priya Raman', customerRefId: 'cus-0104',
    followerCount: 132_000, isVerified: true, followsUs: true, standing: 'critic',
    needsHuman: true, needsHumanReason: 'A champion two months ago. The pattern matters more than the order.',
    assignedTo: null, unread: 1, messages: 2, lastAt: ago(410), waitingSince: ago(410),
  }),
  thread('cnv-0118', {
    lane: 'complaints', category: 'complaint', mood: 'unhappy', kind: 'comment_thread',
    subject: 'the new box is lovely but it does not fit my letterbox',
    topicSubject: 'The new packaging \u00b7 the one complaint',
    handle: '@h_okonjo', displayName: 'Hana Okonjo', customerRefId: 'cus-0110',
    followerCount: 1_100, followsUs: true, standing: 'critic', canModerate: true,
    assignedTo: SAM, messages: 2, lastAt: ago(520), waitingSince: ago(520),
  }),
  thread('cnv-0119', {
    /* ANSWERED AND CLOSED. Without one of these the lane counts can never
     * be checked against anything, and "resolved" is untested in every
     * filter on the screen. */
    lane: 'complaints', category: 'complaint', mood: 'neutral', trajectory: 'closing', turn: 'resolving',
    status: 'resolved',
    subject: 'Wrong grind sent — sorted, thank you',
    topicSubject: 'Wrong item \u00b7 resolved',
    handle: '@s.ferreira', displayName: 'Sofia Ferreira', customerRefId: 'cus-0114',
    followerCount: 310, followsUs: true,
    assignedTo: SAM, messages: 6, lastAt: ago(1400),
  }),

  /*
   * cnv-0120 AND cnv-0124 USED TO SIT HERE, and deleting them is the point.
   *
   * Both were post mentions written out as conversations: Aisha's caption
   * and the gig listing, each with one "message" whose body was the caption
   * text, as though somebody had sent it to us. Nobody sent us anything. A
   * tag in a post reaches us as a mention notification and is readable only
   * under the post it was written on — it is not in the page's DM inbox,
   * and no field combination puts it there.
   *
   * They were already filtered out of the inbox list, which hid the fault
   * rather than fixing it: the rows still existed, so one tag counted twice
   * on the person's profile (once as a mention, once as a thread) and the
   * mention detail opened a DM thread that does not exist.
   *
   * The story mentions below keep their threads, and that is the same rule
   * rather than an exception: a story mention IS delivered as a message,
   * with the story owner as the sender, so it really is in the inbox.
   */
  thread('cnv-0121', {
    lane: 'praise', category: 'appreciation', mood: 'happy', kind: 'comment_thread',
    subject: 'genuinely the only compostable liner i have used that composts',
    topicSubject: 'The new packaging',
    handle: '@benj_makes', displayName: 'Ben J', customerRefId: 'cus-0109',
    followerCount: 2_400, canModerate: true,
    assignedTo: null, messages: 1, lastAt: ago(260),
  }),

  thread('cnv-0122', {
    lane: 'opportunities', category: 'business_proposal', mood: 'neutral',
    subject: 'Stocking enquiry \u2014 independent deli, Clifton',
    handle: '@cliftonlarder', displayName: 'Clifton Larder', customerRefId: 'cus-0116',
    followerCount: 4_200, standing: 'neutral',
    needsHuman: true, needsHumanReason: 'Small, and the kind that compounds. Nobody has answered it.',
    assignedTo: ALEX, unread: 1, messages: 1, lastAt: ago(2100), waitingSince: ago(2100),
  }),

  thread('cnv-0123', {
    lane: 'abuse', category: 'abuse', mood: 'unhappy', trajectory: 'stalled', kind: 'comment_thread',
    subject: '[hidden \u2014 coordinated, same wording as six others]',
    topicSubject: 'Abuse on the sustainability post',
    handle: '@real_truth_2026', customerRefId: 'cus-0112',
    followerCount: 12, standing: 'hostile', canModerate: true,
    assignedTo: null, messages: 4, lastAt: days(2),
  }),

  thread('cnv-0125', {
    /*
     * ABUSE THAT ARRIVED PRIVATELY, and the only reason this thread exists.
     *
     * Both other abuse threads are public comments, so once the inbox was
     * restricted to real DMs the abuse tab opened on an empty list. That was
     * a fixture gap standing in for a real case: abuse does arrive by DM,
     * and when it does nobody but the person on the inbox ever sees it.
     * There is no audience to moderate it for and no comment to hide — the
     * only acts available are reading it, recording it, and leaving it
     * alone. `canModerate` is false here for exactly that reason.
     */
    lane: 'abuse', category: 'abuse', mood: 'unhappy', trajectory: 'stalled', kind: 'direct_message',
    subject: '[hidden \u2014 abusive language, sent privately]',
    topicSubject: 'Abuse, by direct message',
    handle: '@n0_one_reads_this', customerRefId: 'cus-0118',
    followerCount: 3, standing: 'hostile', canModerate: false,
    assignedTo: null, unread: 1, messages: 2, lastAt: ago(410), waitingSince: ago(410),
  }),

  /*
   * ONE DM THREAD PER STORY MENTION, because that is what a story mention is.
   *
   * Instagram does not deliver a story tag as a notification beside the
   * inbox — it delivers it INTO the inbox, as a message whose sender is the
   * person whose story it is. So every row in STORY_MENTIONS has a thread
   * here, and replying to a story is replying in that thread. An earlier
   * version left most of them with no conversation, which made the one
   * action a story actually supports look impossible.
   *
   * THE REPLY WINDOW IS THE DM WINDOW. These are subject to the same clock as
   * any other direct message, and the story expiring has nothing to do with
   * it: our copy of the media outlives the story, and the thread outlives
   * both.
   */
  /*
   * A TOPIC IS WHAT IT IS ABOUT, NOT WHICH SURFACE IT CAME IN ON.
   *
   * These all read `topicSubject: 'Story mention'`, so the person page's
   * topic chips offered "Story mention" as a thing a customer keeps coming
   * about, and the thread picker labelled two different conversations with
   * the name of the channel they share. The product has three words for
   * where something arrived — mention, story mention, direct message — and
   * none of them is a subject.
   */
  thread('cnv-0201', {
    lane: 'praise', category: 'appreciation', mood: 'happy', kind: 'mention',
    subject: 'mentioned you in a story — “the compostable liner actually works”',
    topicSubject: 'The compostable liner',
    handle: '@slowbrewdaily', displayName: 'Slow Brew Daily', customerRefId: 'cus-0103',
    followerCount: 184_000, followsUs: true, standing: 'champion',
    assignedTo: null, unread: 0, messages: 2, lastAt: ago(44),
    
    mentionContext: { kind: 'story', storyMentionRefId: 'stm-0001' },
  }),
  thread('cnv-0202', {
    lane: 'all', category: 'other', mood: 'unclear', kind: 'mention',
    subject: 'mentioned you in a story',
    topicSubject: 'A story we were tagged in',
    handle: '@thebeanjournal', displayName: 'The Bean Journal', customerRefId: null,
    followerCount: null, followsUs: false, standing: 'neutral',
    assignedTo: null, unread: 1, messages: 1, lastAt: ago(130),
    waitingSince: ago(130),
    mentionContext: { kind: 'story', storyMentionRefId: 'stm-0002' },
  }),
  thread('cnv-0203', {
    lane: 'praise', category: 'appreciation', mood: 'happy', kind: 'mention',
    subject: 'mentioned you in a story — “bristol roast, third bag this month”',
    topicSubject: 'The Bristol roast',
    handle: '@aisha.noor', displayName: 'Aisha Noor', customerRefId: 'cus-0108',
    followerCount: 3_100, followsUs: true, standing: 'champion',
    assignedTo: null, unread: 1, messages: 1, lastAt: ago(260),
    waitingSince: ago(260),
    mentionContext: { kind: 'story', storyMentionRefId: 'stm-0003' },
  }),
  thread('cnv-0204', {
    lane: 'all', category: 'other', mood: 'neutral', kind: 'mention',
    subject: 'mentioned you in a story — “new on the shelf”',
    topicSubject: 'Being stocked \u00b7 Clifton Larder',
    handle: '@cliftonlarder', displayName: 'Clifton Larder', customerRefId: null,
    followerCount: 4_200, followsUs: false, standing: 'neutral',
    assignedTo: null, unread: 1, messages: 1, lastAt: ago(420),
    waitingSince: ago(420),
    mentionContext: { kind: 'story', storyMentionRefId: 'stm-0004' },
  }),
  thread('cnv-0205', {
    lane: 'praise', category: 'appreciation', mood: 'happy', kind: 'mention',
    subject: 'mentioned you in a story',
    topicSubject: 'A story we were tagged in',
    handle: '@benj_makes', displayName: 'Ben J', customerRefId: 'cus-0109',
    followerCount: 2_400, followsUs: true, standing: 'champion',
    assignedTo: null, unread: 0, messages: 2, lastAt: ago(700),
    
    mentionContext: { kind: 'story', storyMentionRefId: 'stm-0005' },
  }),
  thread('cnv-0206', {
    lane: 'praise', category: 'appreciation', mood: 'happy', kind: 'mention',
    subject: 'mentioned you in a story — “sunday setup”',
    topicSubject: 'A Sunday setup',
    handle: '@morning.pours', displayName: 'Morning Pours', customerRefId: null,
    followerCount: null, followsUs: false, standing: 'neutral',
    assignedTo: null, unread: 1, messages: 1, lastAt: ago(1180),
    waitingSince: ago(1180),
    mentionContext: { kind: 'story', storyMentionRefId: 'stm-0006' },
  }),
  thread('cnv-0207', {
    lane: 'complaints', category: 'complaint', mood: 'unhappy', kind: 'mention',
    subject: 'mentioned you in a story — “the box does not fit my letterbox”',
    topicSubject: 'The box and the letterbox',
    handle: '@h_okonjo', displayName: 'Hana Okonjo', customerRefId: 'cus-0110',
    followerCount: 9_200, followsUs: false, standing: 'neutral',
    assignedTo: null, unread: 1, messages: 1, lastAt: ago(1600),
    waitingSince: ago(1600),
    mentionContext: { kind: 'story', storyMentionRefId: 'stm-0007' },
  }),
  thread('cnv-0208', {
    lane: 'all', category: 'other', mood: 'unclear', kind: 'mention',
    subject: 'mentioned you in a story — “wrong tag, different brew & bloom”',
    topicSubject: 'Tagged by mistake',
    handle: '@tour_dates_uk', displayName: 'Tour Dates UK', customerRefId: null,
    followerCount: 31_000, followsUs: false, standing: 'neutral',
    assignedTo: null, unread: 1, messages: 1, lastAt: ago(1900),
    waitingSince: ago(1900),
    mentionContext: { kind: 'story', storyMentionRefId: 'stm-0008' },
  }),
];

/** Who is carrying what, for the one brief line about load. */
export const TEAM_LOAD = [
  { employeeRefId: 'emp-0002-bbbb', name: 'Sam Okafor', open: 23, oldestHours: 31, handledToday: 41 },
  { employeeRefId: 'emp-0003-cccc', name: 'Jo Mara', open: 9, oldestHours: 6, handledToday: 28 },
  { employeeRefId: 'emp-0001-aaaa', name: 'Alex Mehta', open: 4, oldestHours: 2, handledToday: 11 },
];

/* ══════════════════════════════════════════════════════════════════════════
 * WORKLOAD — what each colleague is carrying, and what came of it.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THIS IS THE MOST DANGEROUS SCREEN IN THE PRODUCT AND IT IS WORTH SAYING SO
 * BEFORE THE FIRST FIELD.
 *
 * Every other screen measures the outside world. This one measures the people
 * who will be sitting in the room when somebody opens it, and a number about
 * a person becomes a target the moment it is shown to their manager. So the
 * shape of the data decides the behaviour it produces, and three choices here
 * are deliberate:
 *
 *   1. NO SCORE. There is no blended figure that ranks Sam above Jo. Any
 *      single number collapses "handled a lot" and "handled it well" into
 *      one, and the fastest way to win it is to take the easy threads and
 *      close them quickly. The screen shows load beside outcome and refuses
 *      to add them up.
 *
 *   2. LANES ARE NOT INTERCHANGEABLE. Forty praise threads and forty
 *      complaints are not forty threads twice. `byLane` exists so that a
 *      person carrying the hard queue cannot be read as slow, which is the
 *      single most common injustice this kind of screen does.
 *
 *   3. `reassignedAway` IS NOT A BLACK MARK, and the screen says so. Handing
 *      a thread to somebody better placed is the behaviour we want; counting
 *      it as a failure teaches people to sit on work they cannot finish.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * EVERYTHING HERE IS OBSERVED, NOT STATED.
 *
 * Each field is something this product watched happen — an assignment, a
 * resolve, an outbound message, a timestamp. Nothing is somebody's account of
 * their own week. That is the same distinction the audit log draws, and it
 * matters more here than anywhere: the one thing worse than measuring people
 * is measuring them with numbers that cannot be checked.
 *
 * WHAT IS DELIBERATELY ABSENT: anything about time at a desk. No hours
 * logged, no idle time, no first-login-of-the-day. We can see none of it, and
 * a product that guesses at it is a surveillance product wearing a dashboard.
 */
export const WORKLOAD_PERIODS = [
  { key: '7d', label: 'Last 7 days', days: 7 },
  { key: '28d', label: 'Last 28 days', days: 28 },
];

export const WORKLOAD = {
  '7d': [
    {
      employeeRefId: 'emp-0002-bbbb',
      /* Open now, not opened in the period: the only number on this screen
       * that describes this minute rather than the week behind it. */
      open: 23, oldestOpenHours: 31,
      assigned: 71, resolved: 54, reassignedAway: 4, replies: 118,
      medianFirstReplyMinutes: 96, withinTarget: 0.72,
      byLane: { needs_you: 18, complaints: 34, opportunities: 3, abuse: 2, praise: 14 },
      resolvedSeries: [6, 9, 7, 8, 11, 6, 7],
    },
    {
      employeeRefId: 'emp-0003-cccc',
      open: 9, oldestOpenHours: 6,
      assigned: 46, resolved: 41, reassignedAway: 1, replies: 73,
      medianFirstReplyMinutes: 38, withinTarget: 0.91,
      byLane: { needs_you: 12, complaints: 6, opportunities: 9, abuse: 0, praise: 19 },
      resolvedSeries: [5, 7, 6, 4, 8, 6, 5],
    },
    {
      employeeRefId: 'emp-0001-aaaa',
      open: 4, oldestOpenHours: 2,
      assigned: 14, resolved: 12, reassignedAway: 0, replies: 21,
      medianFirstReplyMinutes: 54, withinTarget: 0.83,
      byLane: { needs_you: 3, complaints: 2, opportunities: 7, abuse: 0, praise: 2 },
      resolvedSeries: [1, 3, 2, 1, 2, 2, 1],
    },
    /*
     * A DISABLED COLLEAGUE WITH WORK STILL AGAINST THEIR NAME.
     *
     * This row is the reason the screen has a reassign control on it. Chris
     * left; three threads did not, and nothing in the product was ever going
     * to notice. A workload screen that quietly drops people who can no
     * longer sign in hides exactly the work nobody is going to do.
     */
    {
      employeeRefId: 'emp-0004-dddd',
      open: 3, oldestOpenHours: 412,
      assigned: 0, resolved: 0, reassignedAway: 0, replies: 0,
      medianFirstReplyMinutes: null, withinTarget: null,
      byLane: { needs_you: 0, complaints: 0, opportunities: 0, abuse: 0, praise: 0 },
      resolvedSeries: [0, 0, 0, 0, 0, 0, 0],
    },
  ],
  '28d': [
    {
      employeeRefId: 'emp-0002-bbbb',
      open: 23, oldestOpenHours: 31,
      assigned: 268, resolved: 241, reassignedAway: 11, replies: 502,
      medianFirstReplyMinutes: 104, withinTarget: 0.69,
      byLane: { needs_you: 74, complaints: 128, opportunities: 11, abuse: 9, praise: 46 },
      resolvedSeries: [31, 38, 34, 41, 36, 33, 28],
    },
    {
      employeeRefId: 'emp-0003-cccc',
      open: 9, oldestOpenHours: 6,
      assigned: 181, resolved: 166, reassignedAway: 3, replies: 294,
      medianFirstReplyMinutes: 41, withinTarget: 0.89,
      byLane: { needs_you: 48, complaints: 24, opportunities: 33, abuse: 1, praise: 75 },
      resolvedSeries: [22, 26, 21, 25, 24, 27, 21],
    },
    {
      employeeRefId: 'emp-0001-aaaa',
      open: 4, oldestOpenHours: 2,
      assigned: 52, resolved: 47, reassignedAway: 1, replies: 86,
      medianFirstReplyMinutes: 58, withinTarget: 0.8,
      byLane: { needs_you: 11, complaints: 9, opportunities: 24, abuse: 0, praise: 8 },
      resolvedSeries: [6, 8, 5, 7, 7, 8, 6],
    },
    {
      employeeRefId: 'emp-0004-dddd',
      open: 3, oldestOpenHours: 412,
      assigned: 9, resolved: 6, reassignedAway: 0, replies: 14,
      medianFirstReplyMinutes: 212, withinTarget: 0.33,
      byLane: { needs_you: 2, complaints: 4, opportunities: 0, abuse: 0, praise: 0 },
      resolvedSeries: [2, 1, 0, 2, 1, 0, 0],
    },
  ],
};

export { ago as eyeAgo, days as eyeDays };

/**
 * Messages for the lane threads, so drilling all the way down lands on
 * something real.
 *
 * EVERY THREAD OPENS ON SOMETHING. The earlier version wrote out only the
 * seven threads a brief line pointed at and left a comment claiming the rest
 * "open on their last message" — they opened on nothing at all. That was
 * survivable while the reading pane only appeared after a deliberate click.
 * It stopped being survivable when the inbox got a reading pane that selects
 * the first row by itself: the first thing anybody saw was a header, a reply
 * box, and a gap where the message should be.
 *
 * So the rule now is the one the comment always claimed: a thread shows its
 * tail. Long threads show the last two or three turns rather than all eleven,
 * which is what an inbox does before you scroll; `messages` on the
 * conversation stays the thread's true length and is deliberately not drawn
 * anywhere, so there is nothing on screen for it to contradict.
 */
export const EYE_MESSAGES = {
  'cnv-0101': [
    { refId: 'msg-101a', direction: 'inbound', body: 'Hi — we are planning a spring series on single-origin roasters and would love to feature you. We have budget for three posts and a reel. Who handles partnerships?', sentAt: days(2), authorName: 'The Coffee Archive', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0102': [
    { refId: 'msg-102a', direction: 'inbound', body: 'Order placed on the 28th. Still says "label created". Nobody has replied to my last two messages.', sentAt: ago(2800), authorName: 'Priya Raman', deliveryStatus: null, attachments: [] },
    { refId: 'msg-102b', direction: 'outbound', body: 'I am so sorry — I can see the order and it has not moved. I am chasing the courier today and will come back to you either way.', sentAt: ago(2790), authorName: 'Sam Okafor', deliveryStatus: 'sent', attachments: [] },
    { refId: 'msg-102c', direction: 'inbound', body: 'day six, no tracking update, no reply to my DM. this is the third time.', sentAt: ago(14), authorName: 'Priya Raman', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0104': [
    { refId: 'msg-104a', direction: 'inbound', body: 'ok the new packaging is genuinely beautiful, who did this', sentAt: ago(190), authorName: 'Morning Ritual', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0105': [
    { refId: 'msg-105a', direction: 'inbound', body: 'We run 40 sites across the south west and are reviewing suppliers for next year. Could you send trade pricing?', sentAt: ago(300), authorName: 'Kettle & Co', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0107': [
    /*
     * The body is withheld rather than stored-and-shown. Somebody chose to
     * open the abuse lane; they did not choose to have it in front of them
     * while they scroll past on the way to a collab offer. The text is one
     * click away, and the click is the consent.
     */
    { refId: 'msg-107a', direction: 'inbound', body: null, withheld: 'abusive language', sentAt: days(2), authorName: null, deliveryStatus: null, attachments: [] },
  ],
  'cnv-0110': [
    { refId: 'msg-110a', direction: 'inbound', body: 'Is the Bristol shop open on Sundays? Coming down next weekend!', sentAt: ago(620), authorName: 'Aisha Noor', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0112': [
    { refId: 'msg-112a', direction: 'inbound', body: 'Hi, I write for the Grocer. Working on a piece about compostable packaging that actually composts — can somebody call me today?', sentAt: ago(55), authorName: 'Lena Varga', deliveryStatus: null, attachments: [] },
  ],

  /* ── The rest: the tail of each thread, so nothing opens empty. ──────── */
  'cnv-0103': [
    { refId: 'msg-103a', direction: 'outbound', body: 'Found it — two authorisations against the same order. I have asked the payments team to release the duplicate; it clears back to the card in three to five working days.', sentAt: ago(1920), authorName: 'Sam Okafor', deliveryStatus: 'sent', attachments: [] },
    { refId: 'msg-103b', direction: 'inbound', body: 'That was a week ago and the second charge is still showing. I need this back before the weekend.', sentAt: ago(1860), authorName: 'Marco Castellano', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0106': [
    { refId: 'msg-106a', direction: 'inbound', body: 'anyone else still waiting on an order from the 28th? mine has not moved in six days', sentAt: ago(180), authorName: 'Tom Whitfield', deliveryStatus: null, attachments: [] },
    { refId: 'msg-106b', direction: 'outbound', body: 'Sorry Tom — the 28th batch is stuck at the courier depot. I have your order number from your DM and I am chasing it this morning.', sentAt: ago(140), authorName: 'Jo Mara', deliveryStatus: 'sent', attachments: [] },
    { refId: 'msg-106c', direction: 'inbound', body: 'thanks but that is the same answer I got on Tuesday. is there an actual date?', sentAt: ago(90), authorName: 'Tom Whitfield', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0108': [
    { refId: 'msg-108a', direction: 'outbound', body: 'Refund went through our end on the 24th. If it is still not showing, your bank may be holding it — can you tell me the last four digits of the card so I can send you the reference?', sentAt: ago(2680), authorName: 'Sam Okafor', deliveryStatus: 'sent', attachments: [] },
    { refId: 'msg-108b', direction: 'inbound', body: 'Ten days now. I have checked with the bank twice and they have nothing. Can you send proof it was issued?', sentAt: ago(2600), authorName: 'Sofia Ferreira', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0109': [
    { refId: 'msg-109a', direction: 'inbound', body: 'unboxed this on my story — the compostable liner actually works, it went in the food caddy and it is gone', sentAt: ago(70), authorName: 'Slow Brew Daily', deliveryStatus: null, attachments: [] },
    { refId: 'msg-109b', direction: 'outbound', body: 'This has made our week — thank you. It took four goes to find a liner that breaks down in a home caddy rather than an industrial one.', sentAt: ago(44), authorName: 'Jo Mara', deliveryStatus: 'sent', attachments: [] },
  ],
  'cnv-0111': [
    { refId: 'msg-111a', direction: 'inbound', body: 'took 9 days and nobody told me anything. the tracking page said the same thing the whole time.', sentAt: ago(1560), authorName: 'Hana Okonjo', deliveryStatus: null, attachments: [] },
    { refId: 'msg-111b', direction: 'outbound', body: 'You are right and I am sorry — nine days with no update from us is the part I would be most annoyed about. I have refunded the postage and flagged the tracking page, because it should have told you it was delayed.', sentAt: ago(1500), authorName: 'Sam Okafor', deliveryStatus: 'sent', attachments: [] },
  ],
  'cnv-0113': [
    { refId: 'msg-113a', direction: 'inbound', body: 'Do the oat bags contain any nuts, or are they made anywhere near them? Severe allergy, so I need to be sure before I order.', sentAt: ago(95), authorName: 'Dani L.', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0114': [
    { refId: 'msg-114a', direction: 'inbound', body: 'Can I change the delivery address on an order placed this morning? Sent it to my old flat by mistake.', sentAt: ago(38), authorName: 'Ben J', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0115': [
    { refId: 'msg-115a', direction: 'inbound', body: 'what time do you open on the 26th? travelling down and do not want to turn up to a shut door', sentAt: ago(210), authorName: 'Slow Brew Daily', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0116': [
    { refId: 'msg-116a', direction: 'inbound', body: 'Bag arrived split, beans everywhere in the box. Second time this has happened.', sentAt: ago(400), authorName: 'Marco Castellano', deliveryStatus: null, attachments: [] },
    { refId: 'msg-116b', direction: 'outbound', body: 'That is not good enough twice running — a replacement is going out today and you do not need to send anything back.', sentAt: ago(360), authorName: 'Jo Mara', deliveryStatus: 'sent', attachments: [] },
    { refId: 'msg-116c', direction: 'inbound', body: 'Appreciated. Can you check the packing though? Both times it was the same seam.', sentAt: ago(300), authorName: 'Marco Castellano', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0117': [
    { refId: 'msg-117a', direction: 'inbound', body: 'Third order in a row that has turned up late. I order every month and I am starting to plan around it not arriving.', sentAt: ago(450), authorName: 'Priya Raman', deliveryStatus: null, attachments: [] },
    { refId: 'msg-117b', direction: 'inbound', body: 'Still nothing today either.', sentAt: ago(410), authorName: 'Priya Raman', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0118': [
    { refId: 'msg-118a', direction: 'inbound', body: 'the new box is lovely but it does not fit my letterbox, so it is a trip to the depot every time now', sentAt: ago(560), authorName: 'Hana Okonjo', deliveryStatus: null, attachments: [] },
    { refId: 'msg-118b', direction: 'inbound', body: 'is there a flat pack option? happy to pay the same', sentAt: ago(520), authorName: 'Hana Okonjo', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0119': [
    { refId: 'msg-119a', direction: 'outbound', body: 'Wrong grind on your last one — that was ours. The right bag is on its way and the wrong one is yours to keep or pass on.', sentAt: ago(1460), authorName: 'Sam Okafor', deliveryStatus: 'sent', attachments: [] },
    { refId: 'msg-119b', direction: 'inbound', body: 'Arrived this morning, perfect. Sorted, thank you — no need to do anything else.', sentAt: ago(1400), authorName: 'Sofia Ferreira', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0121': [
    { refId: 'msg-121a', direction: 'inbound', body: 'genuinely the only compostable liner i have used that composts. no plastic ghost left in the caddy.', sentAt: ago(260), authorName: 'Ben J', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0122': [
    { refId: 'msg-122a', direction: 'inbound', body: 'We are an independent deli in Clifton looking to stock two or three single origins. Could you send wholesale terms and minimum order?', sentAt: ago(2100), authorName: 'Clifton Larder', deliveryStatus: null, attachments: [] },
  ],
  /*
   * Withheld for the same reason as cnv-0107, and the reason is worth saying
   * twice: somebody opened the abuse lane, which is consent to find it, not
   * consent to read it on the way past.
   */
  'cnv-0123': [
    { refId: 'msg-123a', direction: 'inbound', body: null, withheld: 'coordinated abuse', sentAt: days(2), authorName: null, deliveryStatus: null, attachments: [] },
  ],
  /*
   * Withheld like the other two. Nothing about this arriving privately makes
   * it safer to put in front of somebody who has not asked to see it.
   */
  'cnv-0125': [
    { refId: 'msg-125a', direction: 'inbound', body: null, withheld: 'abusive language', sentAt: ago(430), authorName: null, deliveryStatus: null, attachments: [] },
    { refId: 'msg-125b', direction: 'inbound', body: null, withheld: 'abusive language', sentAt: ago(410), authorName: null, deliveryStatus: null, attachments: [] },
  ],
  'cnv-0201': [
    { refId: 'msg-0201a', direction: 'inbound', body: 'the compostable liner actually works', sentAt: ago(44), authorName: 'Slow Brew Daily', deliveryStatus: null, attachments: [] },
    { refId: 'msg-0201b', direction: 'outbound', body: 'Thank you — that means a lot. Enjoy it.', sentAt: ago(44), authorName: 'Jo Mara', deliveryStatus: 'sent', attachments: [],
      /* ONE SEEDED NOTE, so the mark on the bubble can be seen without
       * sending anything. It is the note worth writing: not what the
       * reply says, which is right there, but what the person who sent
       * it knew and the next person will not. */
      note: 'Standard thank-you, nothing owed. 184k followers and they post about us most weeks '
        + '\u2014 worth a collaboration conversation next time rather than another thank-you.' },
  ],
  'cnv-0202': [
    { refId: 'msg-0202a', direction: 'inbound', body: null, sentAt: ago(130), authorName: 'The Bean Journal', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0203': [
    { refId: 'msg-0203a', direction: 'inbound', body: 'bristol roast, third bag this month', sentAt: ago(260), authorName: 'Aisha Noor', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0204': [
    { refId: 'msg-0204a', direction: 'inbound', body: 'new on the shelf', sentAt: ago(420), authorName: 'Clifton Larder', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0205': [
    { refId: 'msg-0205a', direction: 'inbound', body: null, sentAt: ago(700), authorName: 'Ben J', deliveryStatus: null, attachments: [] },
    { refId: 'msg-0205b', direction: 'outbound', body: 'Thank you — that means a lot. Enjoy it.', sentAt: ago(700), authorName: 'Jo Mara', deliveryStatus: 'sent', attachments: [] },
  ],
  'cnv-0206': [
    { refId: 'msg-0206a', direction: 'inbound', body: 'sunday setup', sentAt: ago(1180), authorName: 'Morning Pours', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0207': [
    { refId: 'msg-0207a', direction: 'inbound', body: 'the box does not fit my letterbox', sentAt: ago(1600), authorName: 'Hana Okonjo', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0208': [
    { refId: 'msg-0208a', direction: 'inbound', body: 'wrong tag, different brew & bloom', sentAt: ago(1900), authorName: 'Tour Dates UK', deliveryStatus: null, attachments: [] },
  ],
};

/* ══════════════════════════════════════════════════════════════════════════
 * PART TWO — THE THINGS A DETECTION PRODUCT DIES OF NOT HAVING
 *
 * Everything above this line finds things. That is the half of the product
 * that demos well and churns. The literature on this category is unusually
 * consistent about why: tools "leave you with more data than you can process
 * and very few actionable takeaways", reports "sit in executive inboxes
 * unused", and programmes fail "not because the tools don't work, but
 * because of how teams are structured around them". A screen that tells you
 * something is wrong and then has nothing further to say is a screen you stop
 * opening in week three.
 *
 * So everything below this line is the other half: the deadline that makes
 * the tab urgent, the verbs that make a finding actionable, the record that
 * proves it was acted on, the push that means you did not have to remember to
 * look, and the page you show the person who pays for it.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * TWO CLOCKS, AND ONLY ONE OF THEM IS THE CUSTOMER'S
 *
 * THE API WINDOW. Meta does not let an integration send whenever it likes. A
 * direct message can be answered through the API for 24 hours after the
 * customer's last message; tagged as a human agent, 7 days. A private reply
 * to a comment is one per comment, within 7 days, and never again.
 *
 * THIS IS A LIMIT ON US. It is worth being exact, because an earlier version
 * of this file was not and it shaped a whole screen. The restriction applies
 * to messages sent through the Platform API — ours included. It does NOT
 * apply to the account itself: somebody can open the Instagram app and reply
 * at hour thirty, and it will go through. "Unreachable" was never true.
 *
 * So the window answers one modest question — can this be sent from here, or
 * does somebody have to open the app — and it belongs on the thread, in a
 * chip, next to the reply box. Not at the top of the screen.
 *
 *     was  "1.2M become unreachable by 6pm"   (false, and we would be caught)
 *     now  "we cannot send this one after 6pm; the app still can"  (true)
 *
 * THE SERVICE CLOCK is the one worth leading with, and it owes nothing to any
 * platform. A third of people expect an answer inside the hour. Past a day,
 * most stop expecting one at all. A person who messaged two days ago has been
 * waiting two days whether or not an API would accept our reply — that is
 * true of every brand on every channel, and it is what `waitingSummary` in
 * the fixture source measures.
 *
 * The rule this encodes, for everything built here after it: NEVER BUILD A
 * PRODUCT SURFACE ON ONE OF OUR OWN CONSTRAINTS AND PRESENT IT AS THE
 * CUSTOMER'S PROBLEM.
 * ══════════════════════════════════════════════════════════════════════════ */

/**
 * Meta's windows. Config owns the numbers; this is the named re-export so a
 * screen can say WINDOW.dmHours without reaching into config for a figure the
 * platform, not us, decides.
 */
export const WINDOW = CONFIG.replyWindow;

/**
 * The window for one thread — DERIVED, never stored.
 *
 * It has to be derived, because it moves on its own: a thread that was fine
 * when the page loaded is closing an hour later and nobody sent an event. A
 * stored flag would be wrong most of the time, and wrong in the direction
 * that loses the customer a reply.
 */
export function windowFor(conversation) {
  const kind = conversation.conversationKind;
  const last = conversation.waitingSince || conversation.lastMessageAt;
  if (!last || kind === 'review') return { applies: false, state: 'none', closesAt: null, hoursLeft: null };

  /* A comment or a mention keeps a public reply open forever — it is the
   * PRIVATE reply that expires. Saying "closed" on one of these would be a
   * lie that stops somebody answering publicly, which they still can. */
  const isPublic = kind === 'comment_thread' || kind === 'mention';
  const hours = isPublic ? WINDOW.privateReplyDays * 24 : WINDOW.dmHours;
  const closesAt = new Date(new Date(last).getTime() + hours * 3600000).toISOString();
  const hoursLeft = (new Date(closesAt).getTime() - Date.now()) / 3600000;

  return {
    applies: true,
    isPublic,
    closesAt,
    hoursLeft,
    state: hoursLeft <= 0 ? 'closed' : hoursLeft <= WINDOW.closingSoonHours ? 'closing' : 'open',
    /*
     * What you can still do once it shuts, which is never "nothing" — and
     * which is the whole reason this is a note on a thread and not an alarm.
     *
     * THE LIMIT IS ON US, NOT ON THE BUSINESS. Meta stops accepting a DM
     * sent through any API 24 hours after the customer's last message. The
     * account itself is not restricted: somebody can open the Instagram app
     * and reply at hour thirty. So the sentence is about WHERE a reply has
     * to be typed, not about whether the person can be reached.
     *
     * AND IT SAYS ONLY THAT. It used to say it in four clauses — the API,
     * the 24 hours, that replies sent from the app are not recorded against
     * a name, and that a new message reopens the thread. Every clause was
     * true and not one of them changed what the reader does next, which is:
     * open the app. Our plumbing is not the customer's business, and a
     * person who has just been stopped is the worst audience for an
     * explanation of why. The facts that were cut still live in
     * `CONFIG.replyWindow` and in the product's own help.
     */
    fallback: isPublic
      ? 'Sending from here has closed, but you can still reply publicly under the comment.'
      : 'Replies cannot be sent from the portal after 24 hours. Please reply in the '
        + 'Instagram app.',
  };
}

/* Decorating the fixtures once, at load, the same way the real list endpoint
 * will compute it per row rather than storing it. */
for (const conversation of EYE_CONVERSATIONS) {
  conversation.window = windowFor(conversation);
}

/** What the windows add up to, for the hero line on Today. */
export const WINDOWS = {
  get closingToday() {
    return EYE_CONVERSATIONS.filter((c) => c.window.state === 'closing');
  },
  get closed() {
    return EYE_CONVERSATIONS.filter((c) => c.window.state === 'closed');
  },
  /* Reach is the unit, not threads, for the same reason it is everywhere
   * else here: six hours to answer @thecoffeearchive and six hours to answer
   * a 12-follower account are not the same six hours. */
  get reachClosingToday() {
    return this.closingToday.reduce((sum, c) => sum + (c.customer?.followerCount ?? 0), 0);
  },
  get reachLost() {
    return this.closed.reduce((sum, c) => sum + (c.customer?.followerCount ?? 0), 0);
  },
};

/* ══════════════════════════════════════════════════════════════════════════
 * PART THREE — WHAT THE EVIDENCE SAYS TO BUILD
 *
 * The numbers below are the industry's, not ours, and they are the reason
 * each of these objects exists. Gathered from the public benchmarks because
 * a feature list argued from taste is a feature list nobody can cut:
 *
 *   - Brands reply to roughly 7% of what arrives, down from 8%, while the
 *     volume per account keeps climbing. The gap is widening on its own.
 *   - A third of people expect an answer within the hour. Past 24 hours you
 *     have probably lost them — which is also, to the hour, when Meta shuts
 *     the reply window. The service deadline and the technical deadline are
 *     THE SAME DEADLINE, and that is the most useful coincidence in this
 *     product.
 *   - 73% say they will buy from a competitor if a brand does not respond.
 *     86% say they are more likely to buy from one that does — up from 58%
 *     in a year. Responsiveness stopped being hygiene and became a purchase
 *     driver inside twelve months.
 *   - Around 60% of drop-offs end on ONE UNANSWERED QUESTION, most often
 *     price, then product details, shipping, availability.
 *
 * That last one is the finding this portal was missing a screen for. Every
 * tool in this category counts what you answered. Nobody counts WHAT YOU
 * WERE ASKED AND DID NOT ANSWER, which is the half with the money in it.
 * ══════════════════════════════════════════════════════════════════════════ */

/**
 * How fast this business answers, against its own targets and the benchmark.
 *
 * A LANE SETS ITS OWN TARGET, because the lanes are not equally urgent and
 * pretending they are produces a number nobody believes. An hour is right
 * for a complaint from somebody with reach; it is theatre for praise.
 */
export const SLA = {
  /* Published benchmarks, carried so a target can be read against something
   * other than our own opinion. Sourced, so nobody has to trust us. */
  benchmark: {
    replyRate: 0.07,
    replyRateNote: 'What brands answer, industry-wide, of everything that arrives.',
    expectWithinHour: 0.33,
    expectNote: 'Of people who message a brand, the share expecting an answer inside an hour.',
    switchIfIgnored: 0.73,
    switchNote: 'Of people, the share who say they buy from a competitor if a brand does not respond.',
  },
  lanes: [
    { key: 'needs_you', target: 60, median: 94, within: 0.58, breaches: 12 },
    { key: 'opportunities', target: 120, median: 410, within: 0.33, breaches: 8 },
    { key: 'complaints', target: 120, median: 143, within: 0.71, breaches: 18 },
    { key: 'abuse', target: 240, median: 88, within: 0.91, breaches: 2 },
    { key: 'praise', target: 1440, median: 690, within: 0.88, breaches: 14 },
  ],
  /* The headline pair: of everything that arrived, what got an answer at
   * all, and of the answers, how many landed inside the hour. */
  replyRate: 0.09,
  replyRatePrevious: 0.07,
  /*
   * WITHIN THE HOUR, NOT WITHIN THE WINDOW.
   *
   * This pair used to be `withinWindow` — the share of answers that beat
   * Meta's 24-hour API limit — which made a headline stat out of our own
   * plumbing and flattered us besides, since almost everything beats 24
   * hours. The hour is the number that was always the real one: a third of
   * people expect an answer inside it (see `benchmark.expectWithinHour`),
   * and it is true of every brand on every platform whatever any API permits.
   */
  withinHour: 0.41,
  withinHourPrevious: 0.33,
  medianFirstReplyMinutes: 128,
  medianFirstReplyPrevious: 184,
};

/**
 * THE QUESTIONS NOBODY ANSWERED.
 *
 * The screen this category does not have. Every tool counts replies sent;
 * this counts questions asked and left, grouped by what was being asked,
 * because ~60% of the people who go quiet went quiet after exactly one of
 * these. `reach` is here for the same reason it is everywhere — an unanswered
 * price question from 400k followers is not the same miss as one from 40.
 *
 * Note `answerable`: most of these are not judgement calls, they are facts
 * somebody already knows and never wrote down. That is what makes the screen
 * actionable rather than depressing — the fix is a saved reply, not a hire.
 */
export const UNANSWERED = [
  {
    key: 'price', label: 'What does it cost?', count: 212, previous: 180, reach: 1_870_000,
    medianAgeHours: 19, answerable: true,
    note: 'The most common last question before somebody stops replying, everywhere, in every study of this.',
    sample: ['cnv-0105'],
  },
  {
    key: 'shipping', label: 'When will it arrive, and where do you ship?', count: 168, previous: 121, reach: 940_000,
    medianAgeHours: 26, answerable: true,
    note: 'Rising with the delivery moment. The same root cause, asked before the order rather than after.',
    sample: ['cnv-0102', 'cnv-0106'],
  },
  {
    key: 'availability', label: 'Is it back in stock?', count: 96, previous: 88, reach: 410_000,
    medianAgeHours: 31, answerable: true,
    note: 'Answerable the moment stock data is connected. Until then it is a person checking a shelf.',
    sample: [],
  },
  {
    key: 'hours', label: 'When are you open?', count: 74, previous: 70, reach: 260_000,
    medianAgeHours: 22, answerable: true,
    note: 'Never once answered publicly by this account. Seventy-four people had to ask.',
    sample: ['cnv-0110'],
  },
  {
    key: 'ingredients', label: 'What is in it / is it suitable for me?', count: 58, previous: 44, reach: 380_000,
    medianAgeHours: 17, answerable: true,
    note: 'Allergen and dietary questions. Worth a written answer rather than forty improvised ones.',
    sample: [],
  },
  {
    key: 'partnership', label: 'Who handles partnerships?', count: 31, previous: 18, reach: 3_100_000,
    medianAgeHours: 48, answerable: true,
    note: 'The smallest count and the largest reach on this list. Thirty-one is a pipeline, not an inbox problem.',
    sample: ['cnv-0101', 'cnv-0105'],
  },
];

/* ══════════════════════════════════════════════════════════════════════════
 * PART FOUR — THE LOOP THAT CLOSES
 * ══════════════════════════════════════════════════════════════════════════ */

/**
 * What was done about a moment, and whether it worked.
 *
 * THE SINGLE MOST IMPORTANT OBJECT BELOW THE FOLD. The published post-mortems
 * on this whole category say the same thing in different words: tools surface
 * things and then "rarely provide guidance on what to do with the
 * information", so the reports "sit in executive inboxes unused". A product
 * that only ever raises its hand teaches people to stop looking at it.
 *
 * So a moment is not a notification, it is a small case file with three
 * states — `open`, `acting`, `closed` — and closing one requires saying what
 * was done. The payoff is the line nobody else can print: the count before,
 * the count after, and whether the thing you did moved it. That is the line
 * that gets this renewed.
 */
export const RESPONSES = [
  {
    momentRefId: 'mom-0002',
    state: 'acting',
    openedAt: days(4),
    closedAt: null,
    /*
     * TWO KINDS, NEVER MIXED.
     *
     * `recorded` means it went through this product, so the system OBSERVED
     * it and the name on it is a fact: a reply sent, a comment hidden or
     * deleted, a thread assigned. Those are the five things the outbound
     * ledger can carry and the only actions we can ever claim.
     *
     * `noted` means a person typed it. Chasing a courier, deciding not to
     * respond, blocking somebody in the Instagram app — none of that is
     * visible to us and none of it ever will be. It is in the record because
     * it is worth knowing, and it is marked because a reader has to be able
     * to tell what we saw from what somebody told us.
     *
     * Collapsing the two is how a log stops being evidence.
     */
    actions: [
      { at: days(4), by: 'Sam Okafor', kind: 'noted', what: 'Chased the courier for every order placed on the 28th.' },
      { at: days(3), by: 'Alex Mehta', kind: 'recorded', what: 'Sent a saved reply with the real delay on 38 conversations.' },
      { at: days(1), by: 'Alex Mehta', kind: 'noted', what: 'Posted a note on the grid so people stopped having to ask.' },
    ],
    countAtOpen: 61,
    countNow: 13,
    /* Measured, not asserted. */
    verdict: 'moving',
    verdictLine: 'Down from 16 a day to 13 since the grid post. Not finished.',
  },
  {
    momentRefId: 'mom-0003',
    state: 'closed',
    openedAt: days(2),
    closedAt: days(1),
    actions: [
      { at: days(2), by: 'Jo Mara', kind: 'recorded', what: 'Hid 19 comments on the sustainability post.' },
      { at: days(2), by: 'Jo Mara', kind: 'recorded', what: 'Deleted 4 comments that named a member of staff.' },
      /*
       * BLOCKING IS A NOTE AND CAN NEVER BE ANYTHING ELSE. Instagram has no
       * block endpoint and sends no event when somebody blocks from the app,
       * so the only way this reaches the record is a person writing it down.
       */
      { at: days(2), by: 'Jo Mara', kind: 'noted', what: 'Blocked 6 of the accounts in the Instagram app.' },
      { at: days(1), by: 'Alex Mehta', kind: 'noted', what: 'Decided not to post a response. Replying is what they wanted.' },
    ],
    countAtOpen: 23,
    countNow: 1,
    verdict: 'worked',
    verdictLine: 'One comment in the last two days, from an account with 3 followers. Over.',
  },
  {
    momentRefId: 'mom-0001',
    state: 'open',
    openedAt: days(4),
    closedAt: null,
    actions: [],
    countAtOpen: 140,
    countNow: 140,
    verdict: 'untouched',
    verdictLine: 'Nothing has been done with this, and it is the good one.',
  },
];

/**
 * INBOUND PARTNERSHIPS — a pipeline, not an inbox.
 *
 * The customer asked for "business proposals cornered", and cornering them in
 * a lane is only half of it. A collaboration offer is not a message to
 * answer, it is a LEAD WITH A STAGE AND A NUMBER, and the reason it belongs
 * on its own screen is that it is the only thing in this portal where slowness
 * costs revenue you can actually name. Our own data says it: "who handles
 * partnerships" is the lowest-count, highest-reach question on the unanswered
 * list — 31 asks against 3.1M followers, median age two days.
 *
 * Sorted by value, never by date, for the reason everything else here is
 * sorted by reach.
 */
/*
 * `board: false` MEANS "REAL STAGE, NOT A COLUMN".
 *
 * Completed is the end of the work, not the end of the deal — the reel went
 * out, the pallet shipped, the piece was published — and a board that keeps
 * every finished deal in a sixth column stops being a board by the end of
 * the first good quarter. It is still a stage, with a count, a total and a
 * way back; it simply does not hold a lane. One flag, read by the screen,
 * rather than a list of exceptions scattered through the view.
 *
 * AND IT IS NOT "AGREED" WITH A TICK. Agreed is a decision, made in a
 * minute, and the money is still owed and the work is still ahead.
 * Completed is the other end of that, weeks later, and collapsing the two
 * would put a reel nobody has filmed in the same pile as one that already
 * ran.
 */
export const PIPELINE = [
  { key: 'new', label: 'New', line: 'Arrived, nobody has looked.', board: true },
  { key: 'reviewing', label: 'Reviewing', line: 'Somebody is deciding whether it is worth a reply.', board: true },
  { key: 'talking', label: 'Talking', line: 'In conversation about terms.', board: true },
  { key: 'agreed', label: 'Agreed', line: 'Said yes. Handed to whoever delivers it.', board: true },
  { key: 'declined', label: 'Declined', line: 'Said no, or let it go. Kept so the same offer is recognised next time.', board: true },
  { key: 'completed', label: 'Completed', line: 'Done and delivered. Off the board, kept, and openable again.', board: false },
];

/**
 * WHAT THE OTHER SIDE IS ACTUALLY PUTTING IN.
 *
 * The pipeline had one field for a partnership's worth and it was a number,
 * which quietly said that a partnership is a sale. Most of these are not.
 * A café with 90k followers offering a joint reel, a roaster who will send
 * stock, somebody who wants to post a review in exchange for a visit — none
 * of those has a price on it, and typing one in is how an agent starts
 * inventing figures to get past a box.
 *
 * So the deal now has TWO SIDES, and they answer different questions:
 *
 *   `offer*`  — WHAT THEY SAID THEY WOULD GIVE. Their words, their terms.
 *   `value`   — WHAT IT IS WORTH TO US. Ours, often an estimate, and the
 *               only one the board totals, because a joint story has a
 *               worth and is not money.
 *
 * `money: true` marks the kinds where a figure on THEIR side means
 * currency. Everything else can still carry a number — "4 reels", "20
 * cases" — which is why the amount box is never the whole answer and the
 * terms line is never optional for those.
 */
export const OFFER_KINDS = [
  { key: 'cash', label: 'Money', line: 'A fee, paid to us.', money: true, unit: null },
  { key: 'affiliate', label: 'A cut of sales', line: 'A share of what their audience buys.', money: true, unit: null },
  { key: 'product', label: 'Product or stock', line: 'They send goods, or cover a cost.', money: false, unit: 'items' },
  { key: 'together', label: 'Something made together', line: 'A story, a reel or a live, made with them.', money: false, unit: 'posts' },
  { key: 'about_us', label: 'A post about us', line: 'A review, an appraisal, a shout-out on their own account.', money: false, unit: 'posts' },
  { key: 'event', label: 'An appearance', line: 'A market, a launch, a takeover, a visit.', money: false, unit: 'dates' },
  { key: 'swap', label: 'A swap', line: 'They post us, we post them. No money either way.', money: false, unit: 'posts' },
  { key: 'other', label: 'Something else', line: 'Said below, in the words they used.', money: false, unit: null },
];

export const PARTNERSHIPS = [
  {
    refId: 'par-0001', conversationRefId: 'cnv-0101',
    offerKind: 'cash', offerAmount: 12_000, offerTerms: 'Three posts and a reel, fee named in the first message.',
    handle: '@thecoffeearchive', displayName: 'The Coffee Archive',
    followerCount: 2_100_000, isVerified: true,
    stage: 'new', value: 12_000, valueEstimated: false, valueNote: 'Budget named in the first message: three posts and a reel.',
    receivedAt: days(2), owner: null, standing: 'champion',
    summary: 'Spring series on single-origin roasters. Wants to know who handles partnerships.',
    /* The fact that makes the row urgent, and it is ours alone to know. */
    firstAskedAt: days(2),
  },
  {
    refId: 'par-0002', conversationRefId: 'cnv-0105',
    offerKind: 'product', offerAmount: 40, offerTerms: 'Trade supply for 40 sites, at their cost.',
    handle: '@kettle.and.co', displayName: 'Kettle & Co',
    followerCount: 96_000, isVerified: false,
    stage: 'reviewing', value: 48_000, valueEstimated: true, valueNote: 'Trade supply for 40 sites. Estimated from the volume they described — they named no figure.',
    receivedAt: ago(300), owner: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, standing: 'neutral',
    summary: 'Reviewing suppliers for next year across 40 sites. Asked for trade pricing.',
    firstAskedAt: ago(300),
  },
  {
    refId: 'par-0003', conversationRefId: 'cnv-0112',
    offerKind: 'about_us', offerAmount: 1, offerTerms: 'A write-up in the weekend column, and a tag.',
    handle: '@lena.varga', displayName: 'Lena Varga · The Grocer',
    followerCount: 4_800, isVerified: true,
    stage: 'talking', value: null, valueEstimated: false, valueNote: 'Press, not paid. Value is the coverage.',
    receivedAt: ago(55), owner: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, standing: 'neutral',
    summary: 'Writing about compostable packaging that actually composts. Wants a call today.',
    firstAskedAt: ago(55),
  },
  {
    refId: 'par-0004', conversationRefId: null,
    offerKind: 'together', offerAmount: 2, offerTerms: 'Two reels filmed at theirs, posted on both grids.',
    handle: '@morningritual', displayName: 'Morning Ritual',
    followerCount: 418_000, isVerified: true,
    stage: 'agreed', value: 6_500, valueEstimated: false, valueNote: 'Two reels, agreed last week.',
    receivedAt: days(9), owner: { refId: 'emp-0003-cccc', name: 'Jo Mara' }, standing: 'champion',
    summary: 'Packaging unboxing, agreed and scheduled.',
    firstAskedAt: days(9),
  },
  {
    refId: 'par-0005', conversationRefId: null,
    offerKind: 'cash', offerAmount: 3_000, offerTerms: 'Flat fee for a product swap. Declined.',
    handle: '@fastfit.supps', displayName: 'FastFit Supplements',
    followerCount: 61_000, isVerified: false,
    stage: 'declined', value: 3_000, valueEstimated: false, valueNote: 'Offered a flat fee for a product swap.',
    receivedAt: days(12), owner: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, standing: 'neutral',
    summary: 'Cross-promotion with a supplements brand. Declined — wrong fit.',
    firstAskedAt: days(12),
  },

  /*
   * A BOARD WITH ONE CARD PER COLUMN IS A DIAGRAM OF A BOARD.
   *
   * These four make the columns behave like columns — more than one thing
   * to compare, a second unowned card so "nobody on it" is a state and not
   * a single row, and a second unvalued offer so the “not valued”
   * treatment is visibly a category rather than a one-off.
   */
  {
    refId: 'par-0006', conversationRefId: 'cnv-0122',
    offerKind: 'swap', offerAmount: 1, offerTerms: 'They post us at launch, we post them in the same week.',
    handle: '@cliftonlarder', displayName: 'Clifton Larder',
    followerCount: 4_200, isVerified: false,
    stage: 'new', value: 2_400, valueEstimated: true,
    valueNote: 'A single deli. Estimated from the case volume they asked about — they named no figure.',
    receivedAt: days(1), owner: null, standing: 'neutral',
    summary: 'Independent deli in Clifton wants to stock three lines. Small, and the kind that compounds.',
    firstAskedAt: days(1),
  },
  {
    refId: 'par-0007', conversationRefId: null,
    offerKind: 'other', offerAmount: null, offerTerms: 'Has not said yet \u2014 asked what we usually do.',
    handle: '@the.bean.list', displayName: 'The Bean List',
    followerCount: 212_000, isVerified: true,
    stage: 'new', value: null, valueEstimated: false,
    valueNote: 'A gifting ask. No money either way, and it reached 212k people last time.',
    receivedAt: ago(320), owner: null, standing: 'neutral',
    summary: 'Wants product for a comparison video. No fee asked for and none offered.',
    firstAskedAt: ago(320),
  },
  {
    refId: 'par-0008', conversationRefId: null,
    offerKind: 'affiliate', offerAmount: 9_000, offerTerms: '12% of what their list buys, estimated over a quarter.',
    handle: '@northroasters', displayName: 'North Roasters Collective',
    followerCount: 38_000, isVerified: false,
    stage: 'reviewing', value: 9_000, valueEstimated: false,
    valueNote: 'Figure named in their second message: a joint subscription box for one quarter.',
    receivedAt: days(3), owner: { refId: 'emp-0003-cccc', name: 'Jo Mara' }, standing: 'neutral',
    summary: 'Joint subscription box for spring. Wants to know our margin before going further.',
    firstAskedAt: days(3),
  },
  {
    refId: 'par-0009', conversationRefId: null,
    offerKind: 'event', offerAmount: 1, offerTerms: 'A stall at the October festival, pitch covered.',
    handle: '@bristol.foodfest', displayName: 'Bristol Food Festival',
    followerCount: 74_000, isVerified: true,
    stage: 'talking', value: 1_800, valueEstimated: false,
    valueNote: 'Stand fee they quoted. The value is the weekend, not the number.',
    receivedAt: days(6), owner: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, standing: 'champion',
    summary: 'Offered a stand at the May festival. Dates clash with the Bristol opening.',
    firstAskedAt: days(6),
  },

  /*
   * TWO THAT ARE FINISHED, so the Completed disclosure is a real list on the
   * first look rather than a button that opens onto nothing.
   *
   * They carry `completedFrom`, which is where Reopen puts them back —
   * `agreed` for the one that was delivered, and it matters that it is not
   * simply "talking" for everybody: a deal that ran and needs a second
   * season goes back to the stage it was really in, not to the top of the
   * board as though nobody had ever spoken to them.
   */
  {
    refId: 'par-0010', conversationRefId: null,
    offerKind: 'together', offerAmount: 3, offerTerms: 'Three lives through December. Delivered.',
    handle: '@citygrind', displayName: 'City Grind',
    followerCount: 128_000, isVerified: true,
    stage: 'completed', value: 7_400, valueEstimated: false,
    valueNote: 'Three reels and a story set over December, invoiced and paid.',
    receivedAt: days(90), owner: { refId: 'emp-0003-cccc', name: 'Jo Mara' }, standing: 'champion',
    summary: 'December gifting series. Ran as agreed and over-delivered on the story set.',
    firstAskedAt: days(90),
    completedAt: days(11), completedBy: 'Jo Mara', completedFrom: 'agreed',
  },
  {
    refId: 'par-0011', conversationRefId: null,
    offerKind: 'swap', offerAmount: 2, offerTerms: 'Two cross-posts in market week. Done.',
    handle: '@harbourmarket', displayName: 'Harbour Market',
    followerCount: 21_000, isVerified: false,
    stage: 'completed', value: null, valueEstimated: false,
    valueNote: 'A stall swap for a weekend. No money moved either way.',
    receivedAt: days(140), owner: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, standing: 'neutral',
    summary: 'Weekend stall swap at the harbour market. Done, and worth doing again in spring.',
    firstAskedAt: days(140),
    completedAt: days(60), completedBy: 'Alex Mehta', completedFrom: 'agreed',
  },
];

/* ══════════════════════════════════════════════════════════════════════════
 * PART FIVE — PUSH, PHRASES, PROOF
 * ══════════════════════════════════════════════════════════════════════════ */

/*
 * ALERTS LIVED HERE, AND HAVE BEEN TAKEN OUT.
 *
 * The idea is good and is not being abandoned: a product you have to
 * REMEMBER to open is a product you stop opening, and the customer's own
 * words for what they wanted — "you've been tagged N times in the last two
 * days" — describe a sentence that arrives, not a screen you visit.
 *
 * It is out of the prototype because nothing can deliver it yet. A rule
 * engine with no scheduler, no email sender and no Slack app behind it is a
 * switch that promises a message which never comes, and a promise the
 * product cannot keep is worse on the customer's screen than a feature that
 * is honestly absent. The vocabulary, the phrasing-as-a-sentence design and
 * the quiet-hours rule are written up in the backend repo's TODO so none of
 * the thinking is lost when it comes back.
 *
 * What stays is `SAVED_REPLIES`, which was on the same screen and is the
 * opposite case: it needs nothing we do not already have.
 */


/**
 * THE TWO SETTINGS A BUSINESS ACTUALLY OWNS.
 *
 * The Settings screen used to be three read-only rows and a note saying
 * "ask us to change them" — the only screen in the portal with no verb on
 * it, holding a slot in the nav and doing nothing. The fix is not to pad it
 * with switches somebody may look at but not touch; it is to put on it the
 * decisions that are genuinely the customer's and that genuinely change
 * what the product does.
 *
 *   TIME ZONE is underneath every clock in the product — when quiet hours
 *   start, which day a daily reading belongs to, what "waiting 2 days"
 *   means. It was hard-coded in the alert fixture, which meant a business
 *   in Sydney got London's night.
 *
 *   DEFAULT OWNER answers the complaint Today raises on its second tile:
 *   threads with nobody's name on them are the ones that fall through.
 *   `null` keeps today's behaviour — nothing is auto-assigned — because a
 *   silent change of behaviour is not a safe default, and because some
 *   teams genuinely want the queue unassigned and picked up.
 *
 * Deliberately NOT here: retention, which is ours to set and a contractual
 * matter rather than a preference, and anything about which model answers,
 * for the reason written at the top of `settings.js`.
 */
export const BUSINESS_SETTINGS = {
  timezone: 'Europe/London',
  defaultOwnerRefId: null,
};

/* A short list rather than every IANA zone: the picker exists to be right
 * for the businesses we onboard, not to be complete. Staff can set anything. */
export const TIMEZONES = [
  'Europe/London', 'Europe/Dublin', 'Europe/Paris', 'Europe/Berlin', 'Europe/Madrid',
  'Europe/Lisbon', 'Europe/Amsterdam', 'Europe/Stockholm', 'Europe/Warsaw',
  'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'America/Toronto', 'America/Sao_Paulo', 'Asia/Dubai', 'Asia/Kolkata',
  'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'Pacific/Auckland',
];

/**
 * ──────────────────────────────────────────────────────────────────────────
 * WHAT A SAVED REPLY IS ALLOWED TO KNOW.
 *
 * A template with a hole in it is only worth having if the hole gets filled
 * every time. "Hi {{first_name}}" that goes out as "Hi {{first_name}}" is
 * worse than "Hi" — it tells the customer they are being processed, under
 * the business's name, in public.
 *
 * So this is a CLOSED MENU, exactly like the alert vocabulary was, and for
 * the same reason: every entry is something this product genuinely holds for
 * the person being answered, and nothing else can be typed. A free
 * `{{order_id}}` would have been easier to build and would have produced
 * templates that publish their own braces, because we hold no order ids.
 *
 * EVERY ENTRY HAS A FALLBACK AND THE FALLBACK IS THE DESIGN. Half the people
 * answered here are a handle and nothing more — Instagram does not tell us
 * who wrote an ordinary comment, and a display name is optional on the rest.
 * So the question is never "what if it is missing", it is "what does the
 * sentence read as when it is", and the editor shows that before anything is
 * saved. `{{first_name}}` falling back to "there" is why "Hi {{first_name}},"
 * is a safe thing to write down.
 *
 * DELIBERATELY ABSENT: order number, delivery date, amount refunded, opening
 * hours. Every one of them is the obvious next request and not one of them
 * is ours to fill. A variable we cannot resolve is a promise the product
 * cannot keep, and the right place for that list is the backend's TODO, not
 * a dropdown.
 *
 * AND THE BUSINESS NAME IS GONE, which was resolvable and still wrong.
 *
 * It is the one value in a reply that never varies. Every message a template
 * sends goes out from the same account, to somebody already reading it under
 * that account's name and picture \u2014 so the variable spent a slot in the
 * vocabulary to print, at the bottom of the message, the word at the top of
 * it. Four variables somebody can hold in their head beats five where the
 * fifth earns nothing.
 *
 * Worse, it read as a merge field to whoever wrote the template and as a
 * signature to whoever got it: \u201c\u2014 Alex, Brew & Bloom\u201d is how a mail-merge
 * signs off, not how the person you are already talking to does.
 * ──────────────────────────────────────────────────────────────────────────
 */
export const REPLY_VARIABLES = [
  {
    key: 'first_name', label: 'Their first name',
    line: 'The first word of the name Instagram gives us.',
    fallback: 'there',
    fallbackLine: 'Reads \u201cthere\u201d when we only have a handle.',
  },
  {
    key: 'name', label: 'Their full name',
    line: 'The display name on the account.',
    fallback: null, fallbackKey: 'handle',
    fallbackLine: 'Falls back to their @handle, which we always have.',
  },
  {
    key: 'handle', label: 'Their @handle',
    line: 'Always known, on every channel.',
    fallback: null,
    fallbackLine: 'Never empty \u2014 except on a comment Instagram will not attribute.',
  },
  {
    key: 'me', label: 'Your first name',
    line: 'Whoever is sending it, not whoever wrote the template.',
    fallback: null,
    fallbackLine: 'The name on the account you are signed in with.',
  },
];

/** Every `{{key}}` in a body, in the order they appear, deduplicated. */
export function replyVariablesIn(body) {
  const found = [];
  for (const match of String(body ?? '').matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)) {
    if (!found.includes(match[1])) found.push(match[1]);
  }
  return found;
}

/**
 * FILL IT, AND NEVER LEAVE A BRACE BEHIND.
 *
 * `context` carries whatever is known. Anything missing takes the variable\u2019s
 * fallback, and an unknown key \u2014 which validation should have refused on the
 * way in \u2014 is dropped rather than printed, because the one outcome that must
 * never happen is a customer reading our template syntax.
 *
 * `missing` comes back beside the text so a screen can say which parts were
 * guessed. The fill still happens: a reply the agent can correct in the box
 * beats a reply they cannot use.
 */
export function fillReply(body, context = {}) {
  const missing = [];
  const text = String(body ?? '').replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, key) => {
    const spec = REPLY_VARIABLES.find((v) => v.key === key);
    if (!spec) return '';
    const value = context[key];
    if (value !== null && value !== undefined && String(value).trim()) return String(value).trim();
    missing.push(key);
    /* SOMETHING WE DO HOLD, BEFORE A WORD WE INVENTED. A missing display
     * name is not a missing person: the handle is always there and is what
     * the customer calls themselves in public. "Hi @slowbrewdaily" is a
     * usable sentence; "Hi ()" is a bug somebody will send to a customer. */
    const second = spec.fallbackKey ? context[spec.fallbackKey] : null;
    if (second !== null && second !== undefined && String(second).trim()) return String(second).trim();
    return spec.fallback ?? '';
  });
  /* Filling an empty one can leave a double space or a space before a comma,
   * and the reply goes out as typed. */
  return {
    text: text.replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').trim(),
    missing,
  };
}

/**
 * SAVED REPLIES — the most-used feature in every tool in this category, and
 * the cheapest fix for the biggest finding on this portal.
 *
 * Look at `UNANSWERED` again: price, shipping, hours, allergens. Those are not
 * hard questions, they are facts somebody already knows and nobody wrote
 * down, asked 608 times this week. A saved reply is the difference between
 * that being a staffing problem and a twenty-minute problem.
 *
 * `usedCount` is shown so dead phrasings can be deleted rather than
 * accumulating until the list is useless, which is how these libraries die.
 */
/**
 * ──────────────────────────────────────────────────────────────────────────
 * WHO IT BELONGS TO, AND WHO MAY USE IT.
 *
 * `scope` is 'team' or 'private'. A library everybody can write into is the
 * point of the feature; a library where everybody's half-finished phrasing
 * is immediately everybody's is how it fills with things nobody trusts. So
 * somebody can keep one to themselves and promote it when it is good.
 *
 * `authorRefId` is the owner and it is an EMPLOYEE REFERENCE, not the name.
 * `author` is still here because the row prints it, but a name cannot be an
 * ownership key: two people called Sam, or one person who changes theirs,
 * and the rule silently moves. Nothing decides anything from the name.
 *
 * ONLY THE AUTHOR MAY CHANGE OR DELETE ONE, and that is not a permission
 * question. `replies.manage` says whether somebody may keep saved replies at
 * all; it does not make them the editor of everybody else's words. An owner
 * with every permission in the product still cannot rewrite what Jo wrote
 * under Jo's name, because the activity log's whole claim is that a form of
 * words has one person's name against it.
 * ──────────────────────────────────────────────────────────────────────────
 */
export const SAVED_REPLIES = [
  {
    refId: 'rep-0001', title: 'Delivery is running late',
    body: 'Hi {{first_name}}, I am really sorry — orders from the 28th are delayed at the courier, '
      + 'not with us. Yours is moving again and should be with you in two working days. If it is not, '
      + 'reply here and I will refund the postage. — {{me}}',
    tags: ['delivery', 'complaint'], usedCount: 38, lastUsed: ago(120), answers: 'shipping',
    author: 'Alex Mehta', authorRefId: 'emp-0001-aaaa', scope: 'team',
  },
  {
    refId: 'rep-0002', title: 'Trade and wholesale pricing',
    body: 'Thanks for asking, {{first_name}} — we do have trade pricing. The quickest route is our '
      + 'wholesale team: tell me roughly how many sites and I will put the right person onto it today.',
    tags: ['partnerships', 'price'], usedCount: 12, lastUsed: days(1), answers: 'price',
    author: 'Alex Mehta', authorRefId: 'emp-0001-aaaa', scope: 'team',
  },
  {
    refId: 'rep-0003', title: 'Opening hours, Bristol',
    body: 'Bristol is open 8–6 Monday to Saturday and 9–4 on Sundays. Kitchen stops an hour before close.',
    tags: ['hours'], usedCount: 4, lastUsed: ago(600), answers: 'hours',
    /* Jo wrote this one. Alex is an Owner with every permission in the
     * product and still gets no Edit on it. */
    author: 'Jo Mara', authorRefId: 'emp-0003-cccc', scope: 'team',
  },
  {
    refId: 'rep-0004', title: 'Who handles partnerships',
    body: 'That would be us — send the brief and a rough budget and I will come back within two '
      + 'working days. If it is time-sensitive, say so and I will move it up. — {{me}}',
    tags: ['partnerships'], usedCount: 2, lastUsed: days(3), answers: 'partnership',
    author: 'Alex Mehta', authorRefId: 'emp-0001-aaaa', scope: 'private',
  },
  {
    /*
     * SAM'S OWN, AND NOBODY ELSE SEES IT. Not a demonstration of the filter
     * \u2014 the filter is why this row is written down. A list that only ever
     * contains rows the reader can see cannot be shown to be filtering, and
     * a rule nobody can see working is a rule nobody believes.
     */
    refId: 'rep-0005', title: 'My wording for a refund',
    body: 'That is not what we want you to be dealing with, {{first_name}} \u2014 I have put the '
      + 'refund through and you will see it in three to five working days. Keep the box.',
    tags: ['complaint'], usedCount: 6, lastUsed: days(2), answers: null,
    author: 'Sam Okafor', authorRefId: 'emp-0002-bbbb', scope: 'private',
  },
];

/**
 * THE AUDIT LOG — and this is the thing that actually sells the permissions.
 *
 * The customer's instinct was right and slightly off-target: they said market
 * RBAC free alongside the Eye. But a permission matrix is not what makes a
 * brand hand over its account. What makes a brand hand over its account is
 * being able to answer, afterwards, WHO SAID THAT AS US. Nobody holds the
 * Instagram password, every public word has a name against it, and the list
 * can be read by somebody who was not there.
 *
 * Which is why `asBrand` is a column: the rows where somebody spoke in the
 * brand's voice to the outside world are a different class of event from
 * somebody reading a page, and they are the only rows a lawyer wants.
 */
/**
 * WHAT KIND OF ACT IT WAS — a closed menu, because the facet is a contract.
 *
 * These are not categories of code, they are the questions somebody actually
 * opens this screen with: what went out in our name, what came down, who
 * moved work around, who was let in, what was merely LOOKED at. A row that
 * fits none of them is a row somebody forgot to classify, and `other` says so
 * rather than quietly filing it under the nearest thing.
 */
export const AUDIT_KINDS = [
  { key: 'said', label: 'Said in public', line: 'Replies and comments published under the business\u2019s name.' },
  { key: 'moderated', label: 'Hidden or deleted', line: 'Comments taken down, or put back, on your own posts.' },
  { key: 'assigned', label: 'Work moved', line: 'Handing conversations and tags between people, and saying what goes first.' },
  { key: 'decided', label: 'Closed or reopened', line: 'Saying how something ended, and bringing it back.' },
  { key: 'classified', label: 'Read differently', line: 'Somebody overruling what the assistant read something as.' },
  { key: 'noted', label: 'Written down', line: 'Notes left for colleagues. Never sent to anybody outside.' },
  { key: 'pipeline', label: 'Partnerships', line: 'Offers recognised, valued, moved, completed and taken off.' },
  { key: 'access', label: 'Access and people', line: 'Signing in, permissions, who may do what.' },
  { key: 'settings', label: 'Settings and saved replies', line: 'Business settings, watched words, and the reply library.' },
  { key: 'read', label: 'Only looked at', line: 'Exports and support visits. Nothing was changed.' },
  { key: 'other', label: 'Everything else', line: 'Anything not yet classified.' },
];

/**
 * THE AUDIT LOG — and this is the thing that actually sells the permissions.
 *
 * The customer's instinct was right and slightly off-target: they said market
 * RBAC free alongside the Eye. But a permission matrix is not what makes a
 * brand hand over its account. What makes a brand hand over its account is
 * being able to answer, afterwards, WHO SAID THAT AS US. Nobody holds the
 * Instagram password, every public word has a name against it, and the list
 * can be read by somebody who was not there.
 *
 * Which is why `asBrand` is a column: the rows where somebody spoke in the
 * brand's voice to the outside world are a different class of event from
 * somebody reading a page, and they are the only rows a lawyer wants.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * AND WHY EACH ROW HOLDS MORE THAN FITS IN ONE.
 *
 * A table row answers "what happened". It cannot answer the question anybody
 * who opens this screen is actually asking, which is always a version of
 * "what EXACTLY happened, and can I show it to somebody who will not take my
 * word for it".
 *
 *   `body`   the words that went out, where words went out. "Sam replied" is
 *            bookkeeping; what Sam said is the thing a complaint is about.
 *   `note`   why, in the person's own words, kept for colleagues and never
 *            published. This is the half that makes a decision defensible
 *            three months later.
 *   `role`   what they were allowed to do AT THE TIME, which is not what
 *            they are allowed to do now and is the question in every "how
 *            did that happen" conversation.
 *   `link`   where to go and see it. A log entry you cannot get from is a
 *            claim rather than a record.
 *   `where`  the place and device, for the rows where that is the point.
 *            A city and a browser, never an address: this screen is read by
 *            the customer, and their staff's whereabouts are not ours to
 *            publish in more detail than the fact serves.
 */
export const AUDIT = [
  /*
   * WHERE EACH ROW GOES, AND WHAT IT MOVED.
   *
   * `link` used to name a SCREEN \u2014 /app/inbox.html, /app/posts.html \u2014 and a
   * log entry that lands you on the default lane has not shown you anything;
   * it has told you where to start looking. The link is the thing itself now:
   * the thread, the comment under the post it is under, the person on the
   * team page, the saved reply.
   *
   * `shows` is the other half of the same fault. "Handed threads to somebody
   * \u00b7 3 threads" is a count, and the question anybody asks on reading it is
   * WHICH three \u2014 which is the whole of what a handover is. The refIds are
   * resolved against the live rows when the entry is opened rather than
   * copied into this file, so a thread that was renamed, closed or reassigned
   * since cannot read one way here and another way in the inbox.
   */
  {
    refId: 'aud-0001', at: ago(12), kind: 'said',
    who: 'Sam Okafor', role: 'Agent', what: 'Replied in a conversation', target: '@priyacooks',
    asBrand: true, detail: 'Instagram DM ' + '\u00b7' + ' sent',
    body: 'We do \u2014 oat, soy and almond, no extra charge. See you Saturday.',
    note: 'She asked twice last month, worth remembering.',
    link: '/app/inbox.html?lane=all&c=cnv-0001', where: null,
  },
  {
    refId: 'aud-0002', at: ago(44), kind: 'moderated',
    who: 'Jo Mara', role: 'Agent', what: 'Hid a comment', target: '@greenwash_watch_',
    asBrand: true, detail: 'On the sustainability post',
    body: null,
    note: 'Abuse aimed at the sourcing report rather than an argument with it. '
      + 'Hidden, not deleted \u2014 reversible if I am wrong.',
    link: '/app/posts.html?p=pst-0002&c=cmt-2002', where: null,
  },
  /*
   * THIS ROW USED TO SAY "BLOCKED AN ACCOUNT" AND IT COULD NOT HAVE.
   *
   * There is no block endpoint in the Graph API and no block webhook, so a
   * block done in the Instagram app never reaches us \u2014 we cannot see it
   * happen and we cannot do it on anybody's behalf. The inbox stopped
   * offering the verb and the moment record started separating what we saw
   * from what somebody told us; this log was missed in both passes.
   *
   * It matters more here than anywhere else. The claim printed at the top of
   * this screen is that the log is append-only and complete. One row
   * asserting something we could not have witnessed costs the other eight
   * their credibility, and this is the screen a lawyer reads.
   *
   * IT ALSO USED TO NAME AN ACCOUNT THAT IS UNDER NO POST. The target was
   * @acct_8821, which exists nowhere else in this product, and the row
   * linked to the post it was supposedly under. The moment the link started
   * opening the exact comment, the entry became a record of something that
   * never happened \u2014 which is the one thing an append-only log may not be.
   */
  {
    refId: 'aud-0003', at: ago(46), kind: 'moderated',
    who: 'Alex Mehta', role: 'Owner', what: 'Deleted a comment', target: '@real_truth_2026',
    asBrand: true, detail: 'On the sustainability post',
    body: null,
    note: 'Same wording as six other accounts within a minute. Deleted rather than hidden \u2014 '
      + 'there is nothing here to reconsider.',
    link: '/app/posts.html?p=pst-0002&c=cmt-2001', where: null,
  },
  {
    refId: 'aud-0004', at: ago(180), kind: 'assigned',
    who: 'Alex Mehta', role: 'Owner', what: 'Assigned 5 conversations', target: 'Sam Okafor',
    asBrand: false, detail: 'The complaint queue from the 28th',
    body: null,
    note: 'One cause and one person, so nobody answers the same courier twice.',
    shows: { of: 'conversation', refIds: ['cnv-0102', 'cnv-0103', 'cnv-0108', 'cnv-0118', 'cnv-0119'] },
    link: '/app/workload.html?p=emp-0002-bbbb', where: null,
  },
  {
    refId: 'aud-0005', at: ago(220), kind: 'settings',
    who: 'Alex Mehta', role: 'Owner', what: 'Changed a saved reply', target: 'Delivery is running late',
    asBrand: false, detail: null,
    body: null,
    note: 'Two working days, not five. The courier has caught up.',
    link: '/app/replies.html?r=rep-0001', where: null,
  },
  {
    refId: 'aud-0006', at: days(1), kind: 'access',
    who: 'Alex Mehta', role: 'Owner', what: 'Signed in', target: null,
    asBrand: false, detail: 'New device',
    body: null, note: null, link: null,
    where: 'London ' + '\u00b7' + ' Chrome on a Mac',
  },
  {
    refId: 'aud-0007', at: days(1), kind: 'read',
    who: 'Sam Okafor', role: 'Agent', what: 'Exported the weekly summary', target: null,
    asBrand: false, detail: 'Dashboard ' + '\u00b7' + ' last 7 days',
    body: null, note: null, link: '/app/dashboard.html?period=7d',
    where: 'London ' + '\u00b7' + ' Chrome on a Mac',
  },
  {
    refId: 'aud-0008', at: days(2), kind: 'access',
    who: 'Alex Mehta', role: 'Owner', what: 'Gave a permission', target: 'Jo Mara',
    asBrand: false, detail: 'Hide or delete comments',
    body: null,
    note: 'She is the one on the sustainability post all week.',
    link: '/app/team.html?e=emp-0003-cccc', where: null,
  },
  {
    refId: 'aud-0009', at: days(3), kind: 'read',
    who: 'Wouchh staff \u00b7 R. Idris', role: 'Platform support', what: 'Opened this business', target: null,
    asBrand: false, detail: 'Support request #4821 ' + '\u00b7' + ' read only',
    body: null,
    note: 'You asked us to look at why story tags were arriving twice. Nothing was changed.',
    link: null, where: 'Read-only visit',
  },
  {
    refId: 'aud-0010', at: days(3), kind: 'said',
    who: 'Jo Mara', role: 'Agent', what: 'Replied under a comment', target: '@tom.whitfield',
    asBrand: true, detail: 'On the sustainability post',
    body: 'Six days is not good enough and I am sorry. It left the depot this morning \u2014 '
      + 'I have sent you the tracking by DM.',
    note: 'Answered in public because he asked in public. Detail went to the DM.',
    link: '/app/posts.html?p=pst-0001&c=cmt-1006', where: null,
  },
  /*
   * THIS ROW NAMED A THREAD THAT IS STILL OPEN.
   *
   * It said Sam closed @aisha.noor's four days ago, and hers is sitting in
   * Needs you unanswered \u2014 which nobody noticed while the link went to the
   * inbox in general. A log whose rows contradict the screens they point at
   * is worth less than no log, because it is the one record somebody brings
   * when they are already being disbelieved.
   */
  {
    refId: 'aud-0011', at: days(4), kind: 'decided',
    who: 'Sam Okafor', role: 'Agent', what: 'Closed a conversation', target: '@s.ferreira',
    asBrand: false, detail: 'Dealt with',
    body: null,
    note: 'Wrong grind went out, the right one went next day. Nothing outstanding.',
    link: '/app/inbox.html?lane=all&c=cnv-0119', where: null,
  },
  {
    refId: 'aud-0012', at: days(5), kind: 'decided',
    who: 'Alex Mehta', role: 'Owner', what: 'Reopened a conversation', target: '@h_okonjo',
    asBrand: false, detail: 'Closed as nothing needed, and it was not',
    body: null,
    note: 'The box genuinely does not fit her letterbox. That is a product fault, not a complaint to close.',
    link: '/app/inbox.html?lane=all&c=cnv-0118', where: null,
  },
  {
    refId: 'aud-0013', at: days(6), kind: 'access',
    who: 'Alex Mehta', role: 'Owner', what: 'Took away access', target: 'D. Hoult',
    asBrand: false, detail: 'Left the business',
    body: null,
    note: 'Last day was Friday. Her open conversations went to Sam.',
    link: '/app/team.html', where: null,
  },
  {
    refId: 'aud-0014', at: days(6), kind: 'settings',
    who: 'Alex Mehta', role: 'Owner', what: 'Changed the time zone', target: 'Europe/London',
    asBrand: false, detail: null,
    body: null, note: null,
    link: '/app/settings.html', where: null,
  },
  {
    refId: 'aud-0015', at: days(8), kind: 'assigned',
    who: 'Jo Mara', role: 'Agent', what: 'Handed conversations to somebody', target: 'Alex Mehta',
    asBrand: false, detail: '3 conversations',
    body: null,
    note: 'All three are wholesale and I cannot price them.',
    shows: { of: 'conversation', refIds: ['cnv-0101', 'cnv-0105', 'cnv-0122'] },
    link: '/app/workload.html?p=emp-0001-aaaa', where: null,
  },
  ...olderSignIns(),
];

/**
 * ──────────────────────────────────────────────────────────────────────────
 * THE REST OF THE LOG — the part nobody reads, which is why it is here.
 *
 * Fifteen curated rows is not an audit log, it is an illustration of one,
 * and every design decision this screen rests on is a decision about VOLUME.
 * The search exists because nine hundred rows cannot be scanned. The person
 * and kind facets exist because the question is always narrow. The public /
 * internal split exists because nine rows where somebody spoke as the brand
 * are buried in three hundred where nobody did. None of that can be seen to
 * be working, or seen to be broken, against a list that fits on one screen —
 * and a pager over fifteen rows is a control that never appears.
 *
 * WHAT MAKES A REAL ONE LONG IS SIGN-INS. Three people, most working days,
 * for a few months. It is the most boring row in the table and the most
 * common, and that is exactly the point: it is the noise the whole screen is
 * designed to let somebody see past.
 *
 * NOTHING HERE IS INVENTED ABOUT A CUSTOMER. No fabricated handles, no
 * fabricated messages, no claims about threads or comments that the rest of
 * the fixtures would contradict. A sign-in involves nobody but the person
 * signing in, which is why it is the one event that can be generated at
 * volume without lying about anything.
 *
 * DETERMINISTIC, with no randomness anywhere: the same rows every load, so a
 * probe can count them and a screenshot can be compared with yesterday's.
 *
 * D. HOULT STOPS. She left the business — see aud-0013 — and her rows end
 * where her access did. The log's whole claim is that a name stays against
 * what it did "whether or not they still work here", and a backfill where
 * everybody signs in forever would quietly contradict it.
 * ──────────────────────────────────────────────────────────────────────────
 */
function olderSignIns() {
  const people = [
    { name: 'Alex Mehta', role: 'Owner', employee: 'emp-0001-aaaa', from: 'Bristol, United Kingdom' },
    { name: 'Sam Okafor', role: 'Agent', employee: 'emp-0002-bbbb', from: 'Bristol, United Kingdom' },
    { name: 'Jo Mara', role: 'Agent', employee: 'emp-0003-cccc', from: 'Manchester, United Kingdom' },
    /* Her last day was the Friday before aud-0013. Nothing after it. */
    { name: 'D. Hoult', role: 'Agent', employee: null, from: 'Bristol, United Kingdom', leftDaysAgo: 6 },
  ];
  const rows = [];
  let seq = 0;
  for (let day = 2; day <= 92; day += 1) {
    for (const [i, who] of people.entries()) {
      if (who.leftDaysAgo && day < who.leftDaysAgo) continue;
      /* Their own two days off, staggered so the log is not four identical
       * columns with the same gaps in it. */
      if ((day + i * 2) % 7 < 2) continue;
      seq += 1;
      rows.push({
        refId: `aud-1${String(seq).padStart(3, '0')}`,
        at: ago(day * 1440 - (8 * 60 + i * 37 + (day % 5) * 11)),
        kind: 'access',
        who: who.name, role: who.role,
        what: 'Signed in', target: null,
        asBrand: false, detail: null, body: null, note: null,
        /*
         * A SIGN-IN HAS NOTHING TO OPEN AND SAYS SO, except the person: who
         * they are and what they may do is the only question anybody brings
         * to one of these rows. Not for D. Hoult, whose employee record went
         * when her access did \u2014 the honest end of that trail is a dead one.
         */
        link: who.employee ? `/app/team.html?e=${who.employee}` : null,
        where: who.from,
      });
    }
  }
  return rows;
}

/* ══════════════════════════════════════════════════════════════════════════
 * PART SIX — THE DASHBOARD'S OWN DATA
 *
 * TODAY AND DASHBOARD ARE NOT THE SAME SCREEN AND MUST NOT BECOME ONE.
 * They have different readers, different clocks, and different jobs:
 *
 *   TODAY      the person who runs the account, six times a day.
 *              "What needs me, now." Everything on it is a door.
 *              It changes hourly and is worthless a day later.
 *
 *   DASHBOARD  the person who pays for the account, on a Monday.
 *              "Are we getting better, and can I show someone?"
 *              It changes weekly, compares periods, and exports.
 *
 * Collapsing them produces the screen this whole category is going broke on:
 * numbers too slow to act on, sat next to tasks too urgent to measure. The
 * split is also the honest answer to who the two buyers are, and the reason
 * the per-seat pricing everybody else uses is the wrong shape for us — the
 * second reader is exactly the seat a per-seat plan tempts you not to buy.
 * ══════════════════════════════════════════════════════════════════════════ */

export const PERIODS = [
  { key: '7d', label: 'Last 7 days', days: 7 },
  { key: '28d', label: 'Last 28 days', days: 28 },
  { key: '90d', label: 'Last 90 days', days: 90 },
];

/* Deterministic, so the same week is the same week on every reload and a
 * screenshot taken today can be compared with one taken in an hour. A chart
 * that reshuffles on refresh teaches people the numbers are decorative. */
const makeSeries = (length, base, drift, wobble, seed) => {
  let s = seed;
  const next = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  return Array.from({ length }, (_, i) =>
    Math.max(0, Math.round(base + drift * i + (next() - 0.5) * wobble)));
};

const buildPeriod = ({ days: n, seed }) => {
  const dates = Array.from({ length: n }, (_, i) =>
    dayKey(new Date(now - (n - 1 - i) * 86400000)));
  const received = makeSeries(n, 380, 2.4, 150, seed);
  /* Answered climbs slowly across the period rather than sitting flat: the
   * story this chart tells is a gap that is closing, not a constant one. */
  const answered = received.map((v, i) => Math.round(v * (0.06 + (i / n) * 0.05)));
  const firstReply = makeSeries(n, 190, -0.9, 70, seed + 7);
  /*
   * NESTED UNDER `series`, and that nesting is a bug fix rather than taste.
   * Flat, the per-day arrays were called `received` and `answered` and so
   * were the period totals, so spreading one object into the other silently
   * replaced seven numbers with one and the chart was handed an integer to
   * iterate. A total and a series are different things and no longer share a
   * name.
   */
  return { dates, series: { received, answered, firstReply } };
};

/**
 * The period series. `received` versus `answered` is deliberately the first
 * chart on the page and deliberately uncomfortable: the gap between those two
 * lines is the product's whole reason to exist, and a dashboard that hides it
 * is flattering its customer instead of helping them.
 */
export const DASHBOARD = {
  '7d': {
    ...buildPeriod({ days: 7, seed: 11 }),
    received: 3184, answered: 288, reach: 11_400_000, reachAnswered: 7_100_000,
    receivedPrev: 2106, answeredPrev: 164, reachPrev: 8_900_000, reachAnsweredPrev: 4_200_000,
    newPeople: 1842, returning: 406,
    partnershipValue: 69_500, partnershipValuePrev: 21_000,
  },
  '28d': {
    ...buildPeriod({ days: 28, seed: 23 }),
    received: 11_920, answered: 902, reach: 38_600_000, reachAnswered: 21_300_000,
    receivedPrev: 9_140, answeredPrev: 611, reachPrev: 29_800_000, reachAnsweredPrev: 13_900_000,
    newPeople: 6_310, returning: 1_488,
    partnershipValue: 184_000, partnershipValuePrev: 96_000,
  },
  '90d': {
    ...buildPeriod({ days: 90, seed: 31 }),
    received: 34_480, answered: 2_410, reach: 104_000_000, reachAnswered: 51_900_000,
    receivedPrev: 28_100, answeredPrev: 1_690, reachPrev: 88_200_000, reachAnsweredPrev: 36_400_000,
    newPeople: 18_900, returning: 4_120,
    partnershipValue: 441_000, partnershipValuePrev: 288_000,
  },
};

/**
 * MAKE THE SERIES ADD UP TO THE TOTAL PRINTED BESIDE IT.
 *
 * Caught by looking at the rendered page rather than by any check: the chart
 * legend summed its own seven days to "2.6k arrived, 209 answered" while the
 * tile directly above it said 3,184 and 288. Both were honest and they were
 * different numbers, which is the one thing this product cannot do — the rule
 * the whole portal keeps is that a header and a chart may never disagree,
 * because a customer who catches them once believes neither again.
 *
 * The remainder goes on the last day rather than being spread, so the shape
 * of the week is untouched and the sum is exact rather than nearly right.
 */
const scaleTo = (series, total) => {
  const sum = series.reduce((a, b) => a + b, 0);
  if (!sum || !total) return series;
  const scaled = series.map((v) => Math.round((v / sum) * total));
  const drift = total - scaled.reduce((a, b) => a + b, 0);
  scaled[scaled.length - 1] += drift;
  return scaled;
};

for (const period of Object.values(DASHBOARD)) {
  period.series.received = scaleTo(period.series.received, period.received);
  period.series.answered = scaleTo(period.series.answered, period.answered);
}

/**
 * WHAT THE READING ITSELF IS WORTH.
 *
 * Not "messages the assistant answered" — nothing here answers anything. The
 * honest claim is narrower and, for this customer, bigger: three thousand
 * things arrived, every one of them was read and sorted, and a person had to
 * open 288. The saving is the reading, and it is the only ROI line in this
 * product that is true.
 */
export const COVERAGE = {
  read: 3184,
  opened: 288,
  /* Minutes a person would need to read and sort the lot themselves, at a
   * deliberately generous 8 seconds each. Stated as an assumption on the
   * page, because an unstated assumption in an ROI number is a lie. */
  secondsEach: 8,
  get hoursSaved() { return Math.round(((this.read - this.opened) * this.secondsEach) / 3600); },
  flaggedCorrectly: 0.94,
  flaggedNote: 'Of the conversations put in front of a person, the share a person agreed needed one.',
};

/**
 * Moderation, which only exists once you give people the verbs.
 *
 * TWO VERBS, NOT FOUR. This listed Block and Report as well, and neither is
 * real: the Instagram Graph API exposes no endpoint for either, and the
 * outbound ledger carries exactly five event types — comment_reply,
 * mention_reply, direct_message, comment_hide, comment_delete.
 *
 * The inbox had already dropped them from what it renders, but they stayed
 * here, which is the more dangerous half: this is the served contract, so
 * `moderation.act()` would have accepted `block`, written it to the log, and
 * closed the thread — recording that an account was blocked when nothing had
 * happened to it. The next screen to render this list would have put the
 * buttons back without anybody deciding to.
 *
 * What is missing is named on the inbox instead. "You cannot block from here,
 * do it in the app" is a usable sentence; a button that lies is not.
 */
export const MODERATION_ACTIONS = [
  /*
   * TWO FORMS OF THE VERB, because the button and the log are different
   * tenses and one string cannot be both. `label` is what the button says
   * and is an instruction: Hide. `did` is what the log says and is a
   * record: Hid. The audit used to write `${label} applied`, which read
   * "Hide applied" — fine in isolation, and then the activity log began
   * setting its entries as sentences with the actor first and it became
   * "Alex Mehta hide applied". Every other phrase this layer writes is
   * already a past-tense verb; this was the one that was not.
   */
  { key: 'hide', label: 'Hide', did: 'Hid', line: 'Hidden from everyone but them. They are not told.', tone: 'warn', api: true },
  { key: 'delete', label: 'Delete', did: 'Deleted', line: 'Gone. Ours to delete only because it is on our post.', tone: 'bad', api: true },
];

export const MODERATION_LOG = [
  { at: ago(44), action: 'hide', count: 19, by: 'Jo Mara', where: 'Sustainability post' },
  { at: ago(46), action: 'delete', count: 6, by: 'Jo Mara', where: 'Accounts created this month' },
  { at: days(5), action: 'hide', count: 3, by: 'Sam Okafor', where: 'Packaging post' },
];

/* ══════════════════════════════════════════════════════════════════════════
 * PART SEVEN — THE ACCOUNT ITSELF
 *
 * Everything above is about the people talking TO the business. This is the
 * business's own account, and the split below is not a design choice — it is
 * exactly what the Graph API will and will not give us today, checked against
 * the backend rather than guessed:
 *
 *   HAVE, DAILY, ALREADY   followers_count, follows_count, media_count, plus
 *                          bio, website, picture, ig_id, is_published. The
 *                          profile refresh job already fetches all of it.
 *
 *   HAVE PER POST, FREE    like_count, comments_count, permalink, caption,
 *                          media_type, timestamp. We currently only ask for
 *                          media we were MENTIONED in; the same fields on the
 *                          account's own media edge need no new permission.
 *
 *   NOT AVAILABLE         reach, impressions, saves, profile views, story
 *                          metrics, follower demographics. The insights edge
 *                          refuses these without `instagram_manage_insights`.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THAT LAST GROUP IS OURS TO SOLVE AND IS NOT ON THE SCREEN.
 *
 * It used to be. There was a card headed "What we cannot show you yet" that
 * listed every blocked field with the Graph error beside it, and the thinking
 * behind it was that naming an absence is more honest than hiding it. The
 * thinking was wrong, and the test it failed is a simple one: NO PRODUCT PUTS
 * ITS OWN UNFINISHED WORK ON THE CUSTOMER'S SCREEN. Nobody buys a tool to
 * read its permission backlog. An App Review submission is our job, our
 * timeline and our problem, and a customer who reads about it has learnt
 * nothing they can act on and one thing they did not need — that the product
 * they are paying for is partly missing.
 *
 * The honest version of the same instinct survives, and it is the rule the
 * rest of this file already follows: NEVER PRINT A NUMBER WE DID NOT MEASURE.
 * Reach is not on this page because we cannot measure it. That is the whole
 * of what the customer needs to know, and the page says it by not being
 * there.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE FOLLOWER SERIES IS NOW REAL, AND `since` IS THE HONEST PART OF IT.
 *
 * One reading per channel per UTC day, kept rather than overwritten. The
 * chart starts the day the readings started and not a day earlier, because
 * backfilling a line we never measured would be inventing the one number
 * people quote in meetings.
 * ══════════════════════════════════════════════════════════════════════════ */

export const ACCOUNT = {
  handle: '@brewandbloom',
  displayName: 'Brew & Bloom',
  platform: 'instagram',
  profilePictureUrl: null,
  biography: 'Small-batch coffee, roasted in Bristol. Compostable everything.',
  website: 'https://brewandbloom.example',
  isPublished: true,

  /* Today's numbers — these are real, in the sense that the job that fetches
   * them runs and stores them. */
  followerCount: 487_200,
  followsCount: 1_104,
  postCount: 842,

  /**
   * The trend. One reading a day, kept.
   *
   * `since` is the day the readings started, which is also the first day
   * there is any history. A chart that began earlier than that would be a
   * guess wearing the clothes of a measurement.
   */
  history: {
    available: true,
    since: days(29),
    dates: Array.from({ length: 30 }, (_, i) => days(29 - i)),
    /* Thirty daily readings. The dip at day 11 is a real shape and not
     * decoration: it is the week the sustainability post went badly, which
     * the moment record on the same prototype also covers. */
    series: [
      462_900, 463_800, 464_400, 465_100, 466_300, 467_000, 468_200, 469_100,
      470_400, 471_200, 472_600, 471_900, 470_300, 469_800, 470_900, 472_400,
      474_100, 475_600, 477_000, 478_300, 479_100, 480_400, 481_600, 482_500,
      483_400, 484_300, 485_100, 485_900, 486_600, 487_200,
    ],
  },
};

/**
 * The account's own posts.
 *
 * Likes and comments only, because that is honestly all the API gives without
 * insights — and it is already enough to answer the question a marketing team
 * actually asks, which is not "what was the reach" but "which of these did
 * people talk about, and what did they say". The second half of that is the
 * thing only we can answer, because we read the comments.
 */
/* ══════════════════════════════════════════════════════════════════════════
 * INTERACTIONS — everything said about you, not only what was said to you.
 *
 * The inbox answers "who is talking TO us". These answer "who is talking
 * ABOUT us", which is a different question with a different shape: there is
 * often nothing to reply to, the thing is public, and most of it expires.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHAT WE CAN ACTUALLY HAVE, WHICH IS LESS THAN THE OBVIOUS DESIGN WANTS.
 *
 * A mention gives us the author's id, username and profile picture, the
 * media, and a timestamp. It does NOT give us their follower count, their
 * following count, or whether their account is private: those come from
 * `business_discovery`, which the Graph API refuses with `(#10)` until App
 * Review grants it. So none of those appear here. They are not rendered as
 * blanks or dashes either — an empty field is a promise that the number
 * exists and we mislaid it.
 *
 * Follower counts DO appear against people already in the audience, because
 * those are people we have a relationship with rather than strangers who
 * tagged us once. Where we have it, it is shown; where we do not, the card
 * simply does not have that line.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE STORY CLOCK, WHICH CUTS BOTH WAYS AND IS A FEATURE.
 *
 * A story is gone from Instagram twenty-four hours after it is posted, and
 * the permalink dies with it. Our copy does not: `GET /{mid}?fields=story`
 * re-issues a freshly signed CDN link on demand, so the media stays viewable
 * long after the story itself has expired.
 *
 * That is worth saying on the card rather than hiding, because it is the one
 * thing this product does that the Instagram app cannot: somebody who posted
 * about you yesterday is unreachable and unseeable by the account itself, and
 * still here. `expired: true` is therefore not an error state and must never
 * be greyed out like one.
 */
export const STORY_MENTIONS = [
  {
    refId: 'stm-0001', conversationRefId: 'cnv-0201', customerRefId: 'cus-0103',
    handle: '@slowbrewdaily', displayName: 'Slow Brew Daily', followerCount: 184_000,
    mediaKind: 'image', at: ago(44), expiresAt: ago(-60 * 23),
    caption: 'the compostable liner actually works', replied: true, mood: 'happy',
    category: 'praise', reading: 'Praised the new liner and says it did compost. Nothing is being asked for.',
    assignedTo: { refId: 'emp-0003-cccc', name: 'Jo Mara' }, handled: 'done', handledBy: 'Jo Mara', handledAt: ago(40),
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    refId: 'stm-0002', conversationRefId: 'cnv-0202', customerRefId: null,
    handle: '@thebeanjournal', displayName: 'The Bean Journal', followerCount: null,
    mediaKind: 'image', at: ago(130), expiresAt: ago(-60 * 20),
    caption: null, replied: false, mood: 'unclear',
    /* NOTHING WRITTEN ON IT, so there is nothing to read. The reading comes
     * from words, and a card with no words gets no category rather than a
     * guessed one. */
    category: null, reading: null,
    assignedTo: null, handled: 'open', handledBy: null, handledAt: null,
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    /* A video stored as an image. Known, unfixed, and written down here so
     * the screen is built against the data we have rather than the data the
     * field name claims: the CDN serves video/mp4 and the front end only
     * renders it because it retries a failed image as a <video>. */
    refId: 'stm-0003', conversationRefId: 'cnv-0203', customerRefId: 'cus-0108',
    handle: '@aisha.noor', displayName: 'Aisha Noor', followerCount: 3_100,
    mediaKind: 'image', actuallyVideo: true, at: ago(260), expiresAt: ago(-60 * 19),
    caption: 'bristol roast, third bag this month', replied: false, mood: 'happy',
    category: 'praise', reading: 'A regular saying so publicly \u2014 third bag this month. No question in it.',
    assignedTo: { refId: 'emp-0002-bbbb', name: 'Sam Okafor' }, handled: 'open', handledBy: null, handledAt: null,
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    refId: 'stm-0004', conversationRefId: 'cnv-0204', customerRefId: null,
    handle: '@cliftonlarder', displayName: 'Clifton Larder', followerCount: null,
    mediaKind: 'image', at: ago(420), expiresAt: ago(-60 * 17),
    caption: 'new on the shelf', replied: false, mood: 'neutral',
    category: 'other', reading: 'A shop showing your bags on their shelf. Nothing is asked here.',
    assignedTo: null, handled: 'open', handledBy: null, handledAt: null,
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    refId: 'stm-0005', conversationRefId: 'cnv-0205', customerRefId: 'cus-0109',
    handle: '@benj_makes', displayName: 'Ben J', followerCount: 2_400,
    mediaKind: 'image', at: ago(700), expiresAt: ago(-60 * 12),
    caption: null, replied: true, mood: 'happy',
    category: null, reading: null,
    assignedTo: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, handled: 'done', handledBy: 'Alex Mehta', handledAt: ago(660),
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    refId: 'stm-0006', conversationRefId: 'cnv-0206', customerRefId: null,
    handle: '@morning.pours', displayName: 'Morning Pours', followerCount: null,
    mediaKind: 'image', at: ago(1180), expiresAt: ago(-60 * 4),
    caption: 'sunday setup', replied: false, mood: 'happy',
    category: 'praise', reading: 'Your bag in a Sunday morning setup. Warm, and asks nothing.',
    assignedTo: null, handled: 'open', handledBy: null, handledAt: null,
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    /* Past twenty-four hours: gone from Instagram, still here. The case the
     * screen exists to make. */
    refId: 'stm-0007', conversationRefId: 'cnv-0207', customerRefId: 'cus-0110',
    handle: '@h_okonjo', displayName: 'Hana Okonjo', followerCount: 9_200,
    mediaKind: 'image', at: ago(1600), expiresAt: ago(160), expired: true,
    caption: 'the box does not fit my letterbox', replied: false, mood: 'unhappy',
    category: 'complaint', reading: 'A complaint about the new box size, put in a story rather than to you.',
    /* CLOSED, THEN REOPENED. The story expired in between, which changes
     * nothing: our copy is why there is still something to reopen. */
    assignedTo: { refId: 'emp-0002-bbbb', name: 'Sam Okafor' }, handled: 'reopened', handledBy: 'Sam Okafor', handledAt: ago(900),
    reopenedAt: ago(200), reopenedBy: 'Alex Mehta', reopenReason: 'She posted the same complaint again.',
  },
  {
    refId: 'stm-0008', conversationRefId: 'cnv-0208', customerRefId: null,
    handle: '@tour_dates_uk', displayName: 'Tour Dates UK', followerCount: null,
    mediaKind: 'image', at: ago(1900), expiresAt: ago(460), expired: true,
    caption: 'wrong tag, different brew & bloom', replied: false, mood: 'unclear',
    category: 'other', reading: 'Tagged the wrong account. Nothing in it is about you.',
    assignedTo: null, handled: 'done', handledBy: 'Alex Mehta', handledAt: ago(1800),
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
];

/**
 * Mentions that are not stories: a tag in somebody's own post, or in a
 * comment under one. These do not expire, and roughly half are not addressed
 * to us at all — being talked about is not being talked to.
 *
 * `mediaRefId` IS THE POST, AND IT IS WHAT MAKES A MENTION MAKE SENSE.
 *
 * Mentions were stored flat, with nothing saying which post each one sat on,
 * so two tags under the same post were two unrelated rows in a grid. That is
 * wrong about the thing being modelled: a post where four people have tagged
 * us is ONE situation, and the risk it carries is two agents opening two of
 * those rows and both replying, neither knowing about the other.
 *
 * With the post on the row, opening any mention can show the rest of its
 * comment section — who else tagged us under it, which of those were answered
 * and by whom, and who is holding the ones that were not.
 *
 * A comment that tags us IS A MENTION, so it is one of these rows and carries
 * its own assignee, its own ending and its own answered flag. It used to be a
 * `taggedComments` entry hanging off the caption mention — a reply target with
 * no state of its own, which meant the question "has anybody dealt with this
 * one?" had no place to be answered. The reply targets are now derived from
 * these rows, so there is one model and not two.
 */
/*
 * A MENTION ON OUR OWN POST IS ALSO A COMMENT ON IT, and `commentRefId` is
 * which one.
 *
 * The same event reaches us down two edges — the mentions edge and the
 * comments edge of our own media — and the fixtures record both, because
 * both screens are real and each needs its own row. What was missing was the
 * join: mnt-0004 and cmt-3002 are the same sentence from the same person at
 * the same second, and nothing said so, so the mention panel could not show
 * the comment section its comment sits in and the two screens could drift
 * without anything noticing.
 *
 * Only `ours` mentions carry it. A tag under somebody else's post has no
 * comment row of ours to point at — we hold the stripped, mostly anonymous
 * copy the platform hands over, and that is `MENTION_POST_COMMENTS`.
 */
export const MENTIONS = [
  {
    refId: 'mnt-0001', kind: 'post', mediaRefId: 'med-ben-01', mediaOwnerHandle: '@benj_makes', mediaOwnerName: 'Ben J', customerRefId: 'cus-0109',
    handle: '@benj_makes', displayName: 'Ben J', followerCount: 2_400,
    at: ago(260), likeCount: 312, commentCount: 18, ours: false,
    caption: 'genuinely the only compostable liner i have used that composts',
    permalink: null, mood: 'happy', replied: false,
    category: 'praise', reading: 'Praised the compostable liner by name and called it the only one that worked.',
    assignedTo: { refId: 'emp-0003-cccc', name: 'Jo Mara' }, handled: 'done', handledBy: 'Jo Mara', handledAt: ago(240),
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  /*
   * TWO MORE TAGS UNDER BEN'S POST, each its own piece of work.
   *
   * This is the case the sibling list exists for. One is answered and has a
   * name against it; the other is sitting open with nobody on it. Opening the
   * caption mention and seeing only the caption mention would hide a live,
   * unanswered question three inches below it in the same comment section.
   */
  {
    refId: 'mnt-0010', kind: 'comment', mediaRefId: 'med-ben-01', mediaOwnerHandle: '@benj_makes', mediaOwnerName: 'Ben J',
    conversationRefId: null, customerRefId: null,
    handle: '@kettle.and.co', displayName: 'Kettle & Co', followerCount: 8_900,
    at: ago(250), likeCount: 1, commentCount: 0, ours: false,
    caption: 'which one is it? @brewandbloom do you ship these on their own?',
    permalink: null, mood: 'neutral', replied: false,
    category: 'enquiry', reading: 'Asked which liner it is and whether you sell them separately.',
    assignedTo: null, handled: 'open', handledBy: null, handledAt: null,
    notes: [
      { by: 'Jo Mara', at: ago(230), body: 'We do not sell the liners separately yet \u2014 checked with ops. Worth saying so rather than leaving it.' },
    ],
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    refId: 'mnt-0011', kind: 'comment', mediaRefId: 'med-ben-01', mediaOwnerHandle: '@benj_makes', mediaOwnerName: 'Ben J',
    conversationRefId: null, customerRefId: null,
    handle: '@dani.l', displayName: 'Dani L.', followerCount: 11_400,
    at: ago(180), likeCount: 0, commentCount: 0, ours: false,
    caption: '@brewandbloom this is the one you sent me right',
    permalink: null, mood: 'neutral', replied: true,
    category: 'enquiry', reading: 'Asking you to confirm this is the item you sent them.',
    assignedTo: { refId: 'emp-0002-bbbb', name: 'Sam Okafor' }, handled: 'done', handledBy: 'Sam Okafor', handledAt: ago(170),
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    refId: 'mnt-0002', kind: 'comment', mediaRefId: 'med-tour-01', mediaOwnerHandle: '@tour_dates_uk', mediaOwnerName: 'Tour Dates UK', customerRefId: 'cus-0117',
    handle: '@tour_dates_uk', displayName: 'Tour Dates UK', followerCount: null,
    at: ago(700), likeCount: 4, commentCount: 0, ours: false,
    caption: 'brew & bloom are playing the Fleece on the 14th',
    permalink: null, mood: 'unclear', replied: false,
    category: 'other', reading: 'A gig listing for a band with your name. Not about this business.',
    assignedTo: null, handled: 'done', handledBy: 'Alex Mehta', handledAt: ago(690),
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    refId: 'mnt-0008', kind: 'comment', mediaRefId: 'med-dani-01', mediaOwnerHandle: '@dani.l', mediaOwnerName: 'Dani L', customerRefId: 'cus-0003',
    handle: '@dani.l', displayName: 'Dani L.', followerCount: 11_400,
    at: ago(92), likeCount: 6, commentCount: 0, ours: false,
    caption: '@brewandbloom has the best flat white in town',
    permalink: null, mood: 'unclear', replied: false,
    category: 'praise', reading: 'Named you as the best flat white in Bristol, under somebody else\u2019s post.',
    assignedTo: null, handled: 'open', handledBy: null, handledAt: null,
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    refId: 'mnt-0003', kind: 'post', mediaRefId: 'med-arch-01', mediaOwnerHandle: '@thecoffeearchive', mediaOwnerName: 'The Coffee Archive', conversationRefId: null, customerRefId: null,
    handle: '@thecoffeearchive', displayName: 'The Coffee Archive', followerCount: 2_100_000,
    at: days(2), likeCount: 9_840, commentCount: 221, ours: false,
    caption: 'six roasters we are watching this spring',
    permalink: null, mood: 'happy', replied: false,
    category: 'praise', reading: 'Listed you among six roasters worth watching. Favourable, and in front of 2.1M.',
    assignedTo: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, handled: 'open', handledBy: null, handledAt: null,
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    refId: 'mnt-0004', kind: 'comment', mediaRefId: 'pst-0003', commentRefId: 'cmt-3002', mediaOwnerHandle: null, mediaOwnerName: null, customerRefId: 'cus-0103',
    handle: '@slowbrewdaily', displayName: 'Slow Brew Daily', followerCount: 184_000,
    at: ago(210), likeCount: 41, commentCount: 3, ours: true,
    caption: 'what time do you open on the 26th?',
    permalink: 'https://instagram.com/p/example1', mood: 'neutral', replied: false,
    category: 'enquiry', reading: 'Asked your opening hours for the 26th. A plain question, still unanswered.',
    assignedTo: { refId: 'emp-0002-bbbb', name: 'Sam Okafor' }, handled: 'open', handledBy: null, handledAt: null,
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    refId: 'mnt-0007', kind: 'post', mediaRefId: 'med-aisha-01', mediaOwnerHandle: '@aisha.noor', mediaOwnerName: 'Aisha Noor', customerRefId: 'cus-0108',
    handle: '@aisha.noor', displayName: 'Aisha Noor', followerCount: 3_100,
    at: ago(130), likeCount: 96, commentCount: 4, ours: false,
    caption: 'third bag this month. the Bristol roast is unreal',
    permalink: null, mood: 'happy', replied: false,
    category: 'praise', reading: 'Praised the Bristol roast and said it is their third bag this month.',
    assignedTo: null, handled: 'open', handledBy: null, handledAt: null,
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    /*
     * A COMPLAINT WE CANNOT PUT IN THE INBOX. It is a post on their own
     * account, so there is no thread to open and no comment of ours to hide
     * \u2014 the only act available is a mention reply. The reading is the whole
     * value of the card: somebody has to know a refund is being demanded in
     * public before they can decide whether to answer it in public.
     */
    refId: 'mnt-0009', kind: 'post', mediaRefId: 'med-priya-01', mediaOwnerHandle: '@priyacooks', mediaOwnerName: 'Priya', conversationRefId: null, customerRefId: null,
    handle: '@priyacooks', displayName: 'Priya R', followerCount: 46_000,
    at: ago(300), likeCount: 870, commentCount: 112, ours: false,
    caption: 'second box from @brewandbloom arrived smashed. two weeks, no refund, no reply.',
    permalink: null, mood: 'unhappy', replied: false,
    category: 'complaint', reading: 'Says a second order arrived broken and a refund is two weeks overdue. Asking for the refund in public.',
    assignedTo: { refId: 'emp-0002-bbbb', name: 'Sam Okafor' }, handled: 'reopened', handledBy: 'Sam Okafor', handledAt: ago(260),
    reopenedAt: ago(90), reopenedBy: 'Alex Mehta', reopenReason: 'Refund still not issued; she has posted again.',
    notes: [
      { by: 'Sam Okafor', at: ago(255), body: 'Refund was approved on the 11th but the payment failed \u2014 finance are re-running it Friday. Do not promise a date before then.' },
      { by: 'Alex Mehta', at: ago(88), body: 'Second person under the same post now saying the same thing. If a third turns up this is a batch problem, not a one-off.' },
    ],
    /* ANSWERED ONCE, AND IT CAME BACK. The reopen reason is the useful
     * part of the record \u2014 "done" that did not stay done is the shape a
     * team learns from. */
  },
  {
    refId: 'mnt-0012', kind: 'comment', mediaRefId: 'med-priya-01', mediaOwnerHandle: '@priyacooks', mediaOwnerName: 'Priya',
    conversationRefId: null, customerRefId: null,
    handle: '@m.castellano', displayName: 'M. Castellano', followerCount: 740,
    at: ago(280), likeCount: 9, commentCount: 0, ours: false,
    caption: 'same here @brewandbloom, mine turned up in bits too',
    permalink: null, mood: 'unhappy', replied: false,
    category: 'complaint', reading: 'A second customer saying their order arrived broken, under the same post.',
    assignedTo: null, handled: 'open', handledBy: null, handledAt: null,
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  /*
   * THE CASE THAT NEEDS TWO PROFILES, AND THEY ARE NOT THE SAME SHAPE.
   *
   * Aisha tagged us in a comment under a city listings account's round-up.
   * Two people are now on our screen and our relationship to them could not
   * be more different:
   *
   *   @aisha.noor has messaged us, tagged us and been replied to. She is a
   *   customer, Instagram hands us her profile because she has been in our
   *   DMs, and everything on her page is ours to know.
   *
   *   @the.bristol.list has never said a word to us. We know the account
   *   exists only because the Graph API names the OWNER of the media a
   *   mention sits on — `media{username}` — and that is the entire extent
   *   of it: no follower count, no verification, no relationship, because
   *   business_discovery is refused until App Review.
   *
   * Both get a page. Only one of them is a customer, and the page has to say
   * which without inventing the difference away.
   */
  {
    refId: 'mnt-0013', kind: 'comment', mediaRefId: 'med-list-01',
    mediaOwnerHandle: '@the.bristol.list', mediaOwnerName: null,
    conversationRefId: null, customerRefId: 'cus-0108',
    handle: '@aisha.noor', displayName: 'Aisha Noor', followerCount: 3_100,
    at: ago(95), likeCount: 31, commentCount: 0, ours: false,
    caption: '@brewandbloom should be on this list, the Bristol roast is the best in the city',
    permalink: null, mood: 'happy', replied: false,
    category: 'praise', reading: 'A regular arguing for you in somebody else\u2019s round-up.',
    assignedTo: null, handled: 'open', handledBy: null, handledAt: null,
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    refId: 'mnt-0005', kind: 'post', mediaRefId: 'med-bfs-01', mediaOwnerHandle: '@bristolfoodscene', mediaOwnerName: 'Bristol Food Scene', conversationRefId: null, customerRefId: null,
    handle: '@bristolfoodscene', displayName: 'Bristol Food Scene', followerCount: null,
    at: days(3), likeCount: 1_420, commentCount: 64, ours: false,
    caption: 'where to get a decent flat white before 8am',
    permalink: null, mood: 'happy', replied: false,
    category: 'praise', reading: 'A city round-up that put you first for early coffee. Favourable, not addressed to you.',
    assignedTo: null, handled: 'done', handledBy: 'Alex Mehta', handledAt: days(2),
    reopenedAt: null, reopenedBy: null, reopenReason: null,
  },
  {
    refId: 'mnt-0006', kind: 'comment', mediaRefId: 'pst-0002', commentRefId: 'cmt-2002', mediaOwnerHandle: null, mediaOwnerName: null, conversationRefId: null, customerRefId: null,
    handle: '@greenwash_watch_', displayName: null, followerCount: null,
    at: days(2), likeCount: 0, commentCount: 0, ours: true,
    caption: null, withheld: 'abusive language',
    permalink: 'https://instagram.com/p/example2', mood: 'unhappy', replied: false,
    /* THE CATEGORY IS SHOWN, THE WORDS ARE NOT. Knowing what it is is the
     * reason somebody opened this screen; reading it is not. */
    category: 'abuse', reading: 'Abuse aimed at the sourcing post. Same wording as five other accounts.',
    assignedTo: null, handled: 'open', handledBy: null, handledAt: null,
    reopenedAt: null, reopenedBy: null, reopenReason: null,
    /* THE SAME EVENT'S OTHER ROW, in the same state. This tag is `cmt-2002`
     * down the comments edge, and that row is hidden; a mentions screen
     * still showing it as live would be the two edges disagreeing about
     * what the public can see. `moderate()` keeps them in step from here
     * on — the fixtures have to start in step. */
    hidden: true, hiddenAt: ago(44), hiddenBy: 'Jo Mara',
  },
];

/**
 * THE ROOM AROUND A MENTION — the comment section of somebody else's post.
 *
 * Instagram does hand us this, and it is the one piece of context that
 * decides how a reply should be written: the same tag under a post full of
 * agreement and under a post full of people saying the same thing went wrong
 * for them are two different jobs. The backend keeps up to
 * `MENTION_POST_COMMENTS_KEPT` (50) of them per mention, which is also all
 * the platform returns in one page.
 *
 * THREE THINGS THE PLATFORM DOES TO THIS LIST, all of which the screen has to
 * survive, and all documented in the API repo's platform-limitations §1.4:
 *
 * 1. NO AUTHOR. `username`, `from` and `user` all come back 200 with the
 *    field simply absent. The one exception is precise and useful: the
 *    comment that tagged us DOES carry its username. The mention is the
 *    grant, and it does not extend to the people around it. So these rows are
 *    anonymous on purpose, not half-loaded, and the screen must not leave a
 *    gap where a name would go.
 *
 * 2. TEXT IS OPTIONAL. Some comments return no `text` at all and no field
 *    combination recovers it — a comment that was a GIF or a sticker arrives
 *    as a timestamp and a like count and nothing else. Rendering it would be
 *    an empty bubble, so the data layer drops it and counts it instead.
 *
 * 3. UNANSWERABLE. A comment on somebody else's post can only be replied to
 *    if it tagged us. Everything else here is readable and nothing more,
 *    which is why no row carries an action.
 *
 * Only mentions on OTHER people's posts get a room. Where the post is ours we
 * hold the real comment section — named, replyable, moderatable — and the
 * screen sends you there rather than showing a worse copy of it.
 *
 * The fixtures ship fewer rows than fifty so this file stays readable; `total`
 * is what Instagram reports for the post, and the screen says both numbers.
 */
export const MENTION_POST_COMMENTS = {
  /* Tagged in the caption of a well-liked post. The two comments that tagged
   * us sit in here in their place in the thread, named, because they are the
   * ones we are allowed to know the author of. */
  'mnt-0001': {
    total: 18,
    comments: [
      { refId: 'rcm-0101', at: ago(41), likeCount: 3, text: 'ok but where do you get them' },
      { refId: 'rcm-0102', at: ago(80), likeCount: 0, text: 'been looking for one that does not go slimy in a week' },
      { refId: 'rcm-0103', at: ago(95), likeCount: 7, text: 'the caddy smell is the real test honestly' },
      /* No text, and no field combination recovers it. Dropped, not drawn. */
      { refId: 'rcm-0104', at: ago(110), likeCount: 2, text: null },
      { refId: 'rcm-0105', at: ago(119), likeCount: 0, text: 'how long did it take to break down?' },
      { refId: 'rcm-0106', at: ago(140), likeCount: 11, text: 'mine composted in about nine weeks in a council bin' },
    ],
  },

  /* THE CASE THE ROOM EXISTS FOR. A refund complaint we were tagged into,
   * under a post where several other people are saying the same thing. The
   * mention on its own reads as one unhappy customer; the room says it is a
   * thread about us, and that changes what a reply has to do. */
  'mnt-0009': {
    total: 112,
    comments: [
      { refId: 'rcm-0901', at: ago(58), likeCount: 4, text: 'same, two weeks and nothing back' },
      { refId: 'rcm-0902', at: ago(90), likeCount: 1, text: 'did you try the website form? took them a while but i got mine' },
      { refId: 'rcm-0903', at: ago(96), likeCount: 22, text: 'the packaging is genuinely not up to it for glass' },
      { refId: 'rcm-0904', at: ago(101), likeCount: 0, text: null },
      { refId: 'rcm-0905', at: ago(112), likeCount: 6, text: 'mine was fine fwiw, maybe a bad batch' },
      { refId: 'rcm-0906', at: ago(126), likeCount: 3, text: 'second time this has happened to me too' },
      { refId: 'rcm-0907', at: ago(133), likeCount: 0, text: 'how long did they take to answer you' },
      { refId: 'rcm-0908', at: ago(151), likeCount: 14, text: 'they sorted mine out in the end but it took chasing' },
    ],
  },

  /* A roundup post with a very long comment section. Fifty of two hundred and
   * twenty-one is the honest headline, and the screen says so rather than
   * implying it has the lot. */
  'mnt-0003': {
    total: 221,
    comments: [
      { refId: 'rcm-0301', at: ago(150), likeCount: 2, text: 'saving this whole list' },
      { refId: 'rcm-0302', at: ago(162), likeCount: 0, text: 'no south west roasters on here at all?' },
      { refId: 'rcm-0303', at: ago(171), likeCount: 18, text: 'number four is doing the best filter in the country right now' },
      { refId: 'rcm-0304', at: ago(180), likeCount: 1, text: 'any of these do decaf properly' },
      { refId: 'rcm-0305', at: ago(190), likeCount: 5, text: 'tried three of these on your recommendation and all three were good' },
      { refId: 'rcm-0306', at: ago(204), likeCount: 0, text: null },
    ],
  },

  'mnt-0005': {
    total: 64,
    comments: [
      { refId: 'rcm-0501', at: ago(300), likeCount: 8, text: 'the one on park street opens at seven' },
      { refId: 'rcm-0502', at: ago(312), likeCount: 0, text: 'adding this to my list thank you' },
      { refId: 'rcm-0503', at: ago(330), likeCount: 3, text: 'is anywhere actually open before 8 on a sunday though' },
      { refId: 'rcm-0504', at: ago(349), likeCount: 12, text: 'best flat white in the city and it is not close' },
      { refId: 'rcm-0505', at: ago(366), likeCount: 1, text: 'does anyone know if they do oat' },
    ],
  },

  /* Four comments, four kept. Nothing is truncated, and the screen must not
   * imply otherwise just because the other rooms are. */
  'mnt-0007': {
    total: 4,
    comments: [
      { refId: 'rcm-0701', at: ago(210), likeCount: 1, text: 'the bristol roast is the one' },
      { refId: 'rcm-0702', at: ago(230), likeCount: 0, text: 'third bag this month is dedication' },
      { refId: 'rcm-0703', at: ago(258), likeCount: 4, text: 'how do you take it?' },
      { refId: 'rcm-0704', at: ago(266), likeCount: 0, text: 'they do a subscription now i think' },
    ],
  },

  /* A COMMENT mention, not a caption one: we were tagged in a comment, and the
   * room is the post that comment sits under. Same edge, same anonymity. */
  'mnt-0002': {
    total: 31,
    comments: [
      { refId: 'rcm-0201', at: ago(420), likeCount: 0, text: 'are these dates confirmed or still provisional' },
      { refId: 'rcm-0202', at: ago(441), likeCount: 6, text: 'the manchester one sold out in about four minutes' },
      { refId: 'rcm-0203', at: ago(460), likeCount: 0, text: 'any chance of a second night' },
      { refId: 'rcm-0204', at: ago(488), likeCount: 2, text: 'please come back to glasgow' },
    ],
  },
};

/**
 * Comments under our own posts, newest first.
 *
 * `answered` is observed — it means a reply went out through this product and
 * has a name against it. A reply typed in the Instagram app is invisible to
 * us and must not be counted, which is why the number here will sometimes be
 * lower than what the account can see in the app.
 */
export const POST_COMMENTS = {
  'pst-0001': [
    { refId: 'cmt-1001', handle: '@benj_makes', at: ago(40), likeCount: 12, body: 'the liner actually composts. tested it. unreal.', mood: 'happy', answered: false, category: 'praise', reading: 'Says the liner composted as claimed, and says they tested it.', assignedTo: null, handled: 'open', handledBy: null, handledAt: null },
    { refId: 'cmt-1006', conversationRefId: 'cnv-0106', handle: '@tom.whitfield', at: ago(90), likeCount: 27, body: 'anyone else still waiting on an order from the 28th? mine has not moved in six days', mood: 'unhappy', answered: true, answeredBy: 'Jo Mara', category: 'complaint', reading: 'An order six days late, asked in public under our own post.', assignedTo: { refId: 'emp-0003-cccc', name: 'Jo Mara' }, handled: 'done', handledBy: 'Jo Mara', handledAt: ago(88) },
    { refId: 'cmt-1007', conversationRefId: 'cnv-0109', handle: '@slowbrewdaily', at: ago(44), likeCount: 64, body: 'unboxed this on my story \u2014 the compostable liner actually works', mood: 'happy', answered: true, answeredBy: 'Jo Mara', category: 'praise', reading: 'Praised the liner and says they put it on their story.', assignedTo: { refId: 'emp-0003-cccc', name: 'Jo Mara' }, handled: 'done', handledBy: 'Jo Mara', handledAt: ago(42) },
    { refId: 'cmt-1002', conversationRefId: 'cnv-0118', handle: '@h_okonjo', at: ago(520), likeCount: 31, body: 'lovely box but it does not fit my letterbox any more', mood: 'unhappy', answered: false, category: 'complaint', reading: 'The new box no longer fits her letterbox. A real fault with the change.', assignedTo: { refId: 'emp-0002-bbbb', name: 'Sam Okafor' }, handled: 'open', handledBy: null, handledAt: null },
    { refId: 'cmt-1003', handle: '@dani.l', at: ago(640), likeCount: 2, body: 'is the liner nut free? severe allergy here', mood: 'neutral', answered: true, answeredBy: 'Jo Mara', category: 'enquiry', reading: 'Asked whether the liner is nut free, and says the allergy is severe.', assignedTo: { refId: 'emp-0003-cccc', name: 'Jo Mara' }, handled: 'done', handledBy: 'Jo Mara', handledAt: ago(630) },
    { refId: 'cmt-1004', handle: '@morningritual', at: ago(900), likeCount: 88, body: 'who designed this, genuinely beautiful', mood: 'happy', answered: true, answeredBy: 'Alex Mehta', category: 'praise', reading: 'Admired the design. Nothing is being asked for.', assignedTo: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, handled: 'done', handledBy: 'Alex Mehta', handledAt: ago(880) },
    { refId: 'cmt-1005', handle: '@kettle.and.co', at: days(1), likeCount: 5, body: 'do you do this for wholesale orders too?', mood: 'neutral', answered: false, category: 'enquiry', reading: 'Asked whether the packaging comes on wholesale orders too.', assignedTo: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, handled: 'open', handledBy: null, handledAt: null },
  ],
  'pst-0002': [
    { refId: 'cmt-2001', conversationRefId: 'cnv-0123', handle: '@real_truth_2026', at: days(2), likeCount: 0, body: null, withheld: 'coordinated, same wording as six others', mood: 'unhappy', answered: false, category: 'abuse', reading: 'Copied wording, posted by six accounts within a minute.', assignedTo: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, handled: 'not_valid', handledBy: 'Alex Mehta', handledAt: ago(46), deleted: true, deletedAt: ago(46), deletedBy: 'Alex Mehta' },
    { refId: 'cmt-2002', conversationRefId: 'cnv-0107', handle: '@greenwash_watch_', at: days(2), likeCount: 0, body: null, withheld: 'abusive language', mood: 'unhappy', answered: false, category: 'abuse', reading: 'Abuse aimed at the sourcing report.', assignedTo: null, handled: 'open', handledBy: null, handledAt: null, hidden: true, hiddenAt: ago(44), hiddenBy: 'Jo Mara' },
    { refId: 'cmt-2003', handle: '@thebeanjournal', at: days(2), likeCount: 44, body: 'appreciate that you published the whole thing rather than a summary', mood: 'happy', answered: true, answeredBy: 'Alex Mehta', category: 'praise', reading: 'Credited us for publishing the report in full rather than a summary.', assignedTo: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, handled: 'done', handledBy: 'Alex Mehta', handledAt: days(2) },
  ],
  'pst-0003': [
    { refId: 'cmt-3001', handle: '@aisha.noor', at: ago(130), likeCount: 19, body: 'third bag this month. the Bristol roast is unreal', mood: 'happy', answered: false, category: 'praise', reading: 'A regular saying so \u2014 third bag this month.', assignedTo: { refId: 'emp-0002-bbbb', name: 'Sam Okafor' }, handled: 'no_action', handledBy: 'Sam Okafor', handledAt: ago(120) },
    { refId: 'cmt-3002', conversationRefId: 'cnv-0115', handle: '@slowbrewdaily', at: ago(210), likeCount: 7, body: 'what time do you open on the 26th?', mood: 'neutral', answered: false, category: 'enquiry', reading: 'Asked the opening time on the 26th. Still unanswered.', assignedTo: { refId: 'emp-0002-bbbb', name: 'Sam Okafor' }, handled: 'open', handledBy: null, handledAt: null },
    { refId: 'cmt-3003', handle: '@cliftonlarder', at: ago(2100), likeCount: 3, body: 'any chance of stocking you in Clifton?', mood: 'neutral', answered: false, category: 'enquiry', reading: 'A shop asking to stock you in Clifton. A wholesale enquiry in a comment.', assignedTo: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, handled: 'open', handledBy: null, handledAt: null },
    { refId: 'cmt-3004', conversationRefId: 'cnv-0002', handle: '@j.reddick', at: ago(37), likeCount: 9, body: 'this place saved my morning \u2615', mood: 'happy', answered: false, category: 'praise', reading: 'Warm, unprompted, and asks for nothing.', assignedTo: null, handled: 'open', handledBy: null, handledAt: null },
  ],
  'pst-0004': [
    { refId: 'cmt-4001', handle: '@priyacooks', at: ago(410), likeCount: 61, body: 'oat, and i will not be taking questions', mood: 'happy', answered: false, category: 'other', reading: 'Joining in with the post. Not addressed to the business.', assignedTo: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, handled: 'no_action', handledBy: 'Alex Mehta', handledAt: ago(400) },
    { refId: 'cmt-4002', handle: '@m.castellano', at: ago(1100), likeCount: 8, body: 'neither. straight espresso or nothing.', mood: 'neutral', answered: false, category: 'other', reading: 'Joining in with the post. Not addressed to the business.', assignedTo: null, handled: 'open', handledBy: null, handledAt: null },
  ],
};

export const POSTS = [
  {
    refId: 'pst-0001', mediaType: 'carousel', permalink: 'https://instagram.com/p/example1',
    caption: 'Same coffee. New box. Ninety per cent less plastic.',
    publishedAt: days(4), likeCount: 18_400, commentCount: 612,
    /* What the Eye adds to a number anybody can see on the app. */
    mood: { happy: 441, neutral: 108, unhappy: 38, unclear: 25 },
    topTopic: 'The new packaging', momentRefId: 'mom-0001', watchKeys: ['wat-1'], unanswered: 84,
  },
  {
    refId: 'pst-0002', mediaType: 'image', permalink: 'https://instagram.com/p/example2',
    caption: 'Our 2026 sourcing report, in full. No summary, no spin.',
    publishedAt: days(3), likeCount: 2_100, commentCount: 88,
    mood: { happy: 14, neutral: 19, unhappy: 48, unclear: 7 },
    topTopic: 'Brigading', momentRefId: 'mom-0003', watchKeys: [], unanswered: 11,
  },
  {
    refId: 'pst-0003', mediaType: 'reel', permalink: 'https://instagram.com/p/example3',
    caption: 'How the Bristol roastery actually smells at 6am.',
    publishedAt: days(8), likeCount: 41_900, commentCount: 1_204,
    mood: { happy: 902, neutral: 214, unhappy: 31, unclear: 57 },
    topTopic: 'Bristol', momentRefId: 'mom-0004', watchKeys: ['wat-3'], unanswered: 310,
  },
  {
    refId: 'pst-0004', mediaType: 'image', permalink: 'https://instagram.com/p/example4',
    caption: 'Oat, almond, or neither. You decide, we are staying out of it.',
    publishedAt: days(11), likeCount: 8_750, commentCount: 441,
    mood: { happy: 180, neutral: 198, unhappy: 22, unclear: 41 },
    topTopic: 'Oat milk', momentRefId: 'mom-0006', watchKeys: ['wat-4'], unanswered: 96,
  },
  /*
   * A CAMPAIGN IS NOT ONE POST, and a finding that says otherwise cannot be
   * acted on. The packaging change was a teaser, the reveal and a follow-up
   * over five days; the thing worth spotting is that the follow-up is
   * carrying a third of the conversation with nobody answering it, which is
   * invisible while only the reveal is on the page.
   */
  {
    refId: 'pst-0005', mediaType: 'image', permalink: 'https://instagram.com/p/example5',
    caption: 'Something is changing on Thursday. No, the coffee is staying exactly the same.',
    publishedAt: days(6), likeCount: 6_200, commentCount: 143,
    mood: { happy: 61, neutral: 68, unhappy: 6, unclear: 8 },
    topTopic: 'The new packaging', momentRefId: 'mom-0001', watchKeys: ['wat-1'], unanswered: 12,
  },
  {
    refId: 'pst-0006', mediaType: 'carousel', permalink: 'https://instagram.com/p/example6',
    caption: 'Your boxes, on your shelves. Thank you for every single one of these.',
    publishedAt: days(1), likeCount: 11_300, commentCount: 388,
    mood: { happy: 291, neutral: 71, unhappy: 14, unclear: 12 },
    topTopic: 'The new packaging', momentRefId: 'mom-0001', watchKeys: ['wat-1'], unanswered: 203,
  },
  {
    refId: 'pst-0007', mediaType: 'image', permalink: 'https://instagram.com/p/example7',
    caption: 'Orders placed over the bank holiday are running two days behind. We are sorry, '
      + 'and here is where yours is.',
    publishedAt: days(3), likeCount: 1_900, commentCount: 274,
    mood: { happy: 18, neutral: 96, unhappy: 148, unclear: 12 },
    topTopic: 'Delivery and tracking', momentRefId: 'mom-0002', watchKeys: [], unanswered: 131,
  },
  {
    refId: 'pst-0008', mediaType: 'reel', permalink: 'https://instagram.com/p/example8',
    caption: 'Bristol. Doors open at seven. The queue is your problem, sorry.',
    publishedAt: days(2), likeCount: 22_700, commentCount: 516,
    mood: { happy: 402, neutral: 88, unhappy: 9, unclear: 17 },
    topTopic: 'Bristol', momentRefId: 'mom-0004', watchKeys: ['wat-3'], unanswered: 188,
  },
  {
    refId: 'pst-0009', mediaType: 'image', permalink: 'https://instagram.com/p/example9',
    caption: 'Refunds now land back on your card in three days, not ten. It took us too long.',
    publishedAt: days(6), likeCount: 3_400, commentCount: 97,
    mood: { happy: 44, neutral: 31, unhappy: 18, unclear: 4 },
    topTopic: 'Refunds', momentRefId: 'mom-0007', watchKeys: ['wat-2'], unanswered: 9,
  },
  {
    refId: 'pst-0010', mediaType: 'image', permalink: 'https://instagram.com/p/example10',
    caption: 'We are working with four people this spring. If that could be you, the inbox is open.',
    publishedAt: days(5), likeCount: 5_600, commentCount: 602,
    mood: { happy: 388, neutral: 191, unhappy: 7, unclear: 16 },
    topTopic: 'Collaboration offers', momentRefId: 'mom-0005', watchKeys: [], unanswered: 247,
  },
];


/*
 * ══════════════════════════════════════════════════════════════════════════
 *  EVERYWHERE THIS IS LANDING THAT WE DO NOT OWN
 * ══════════════════════════════════════════════════════════════════════════
 *
 * WHY THIS TABLE HAD TO EXIST AT ALL.
 *
 * "Where it is piling up" was built out of `POSTS` and the finding's own
 * driver list, and the driver half of it was wrong in a way that is worth
 * writing down, because it is a mistake anybody would make twice.
 *
 * Having one list of accounts already in hand, it got asked a second
 * question — "how many times did each of these say it?" — sorted by the
 * answer, and printed under a different heading. Two sections, one table,
 * two sort orders. Everybody who read the page said the same thing: these
 * are the same thing. They were. "Who drove it" and "Accounts" were
 * eighteen identical handles, once by following and once by volume, and a
 * reader who spotted that stopped trusting the second one.
 *
 * A PLACE IS NOT A PERSON. The question this section exists to answer is
 * not who is talking, which the table above already answers. It is WHERE
 * the talking is collecting — and the answer is almost never one of our
 * own posts. It is somebody else's: a review, a round-up, a list, a
 * comparison, under which thirty different people are arguing about us. We
 * do not own that post, we cannot see its like count, we get no permalink
 * for it, and it may be carrying more of this week than anything we
 * published. Nothing in the product could show it.
 *
 * `voices` IS THE FIELD THAT MAKES THIS A PLACE. Twenty-two mentions from
 * one account is that account; twenty-two from nine is a room. One number
 * on the card keeps the two sections from ever collapsing into each other
 * again, and it is the number somebody actually needs: a post nine people
 * are arguing under is where to go this morning.
 *
 * TWO SHAPES.
 *   post    — one piece of media, recognisable by its caption. Where this
 *             is collecting under one thing somebody else published.
 *   account — a whole account, for when it is spread across several of
 *             their posts and stories and no single one of them carries
 *             it. `across` says how many. The way in is their profile.
 *
 * NO PERMALINKS, ON PURPOSE. The platform hands over a mention under
 * somebody else's media without a resolvable link to that media, so a
 * "See it on Instagram" here would be a button that cannot be built. The
 * way in is the mentions we hold, which is a thing this product can
 * actually open.
 */
export const ELSEWHERE = [
  /* ═══ The packaging reveal — mom-0001, and the word wat-1 ═══
     The hotspot is a 2.4k-follower post, which is the entire argument for
     this section: it is carrying more than any of ours and it would never
     have surfaced in a list ordered by reach. */
  {
    refId: 'med-ben-01', kind: 'post',
    ownerHandle: '@benj_makes', ownerName: 'Ben J',
    ownerFollowerCount: 2_400, ownerVerified: false,
    caption: 'genuinely the only compostable liner i have used that composts',
    publishedAt: ago(260), across: null,
    momentRefId: 'mom-0001', watchKeys: ['wat-1'],
    landed: 22, voices: 9, unanswered: 5,
  },
  {
    refId: 'med-arch-01', kind: 'post',
    ownerHandle: '@thecoffeearchive', ownerName: 'The Coffee Archive',
    ownerFollowerCount: 2_100_000, ownerVerified: true,
    caption: 'six roasters we are watching this spring',
    publishedAt: days(2), across: null,
    momentRefId: 'mom-0001', watchKeys: ['wat-1'],
    landed: 9, voices: 7, unanswered: 3,
  },
  {
    refId: 'acc-slowbrewdaily', kind: 'account',
    ownerHandle: '@slowbrewdaily', ownerName: 'Slow Brew Daily',
    ownerFollowerCount: 184_000, ownerVerified: false,
    caption: null, publishedAt: null, across: 5,
    momentRefId: 'mom-0001', watchKeys: ['wat-1'],
    landed: 7, voices: 1, unanswered: 2,
  },
  {
    refId: 'med-pack-01', kind: 'post',
    ownerHandle: '@packaginglove', ownerName: 'Packaging Love',
    ownerFollowerCount: 140_000, ownerVerified: true,
    caption: 'unboxing the new brew & bloom box \u2014 the liner is the whole story',
    publishedAt: days(3), across: null,
    momentRefId: 'mom-0001', watchKeys: ['wat-1'],
    landed: 5, voices: 4, unanswered: 1,
  },
  {
    refId: 'acc-the.unboxing.edit', kind: 'account',
    ownerHandle: '@the.unboxing.edit', ownerName: 'The Unboxing Edit',
    ownerFollowerCount: 76_000, ownerVerified: false,
    caption: null, publishedAt: null, across: 3,
    momentRefId: 'mom-0001', watchKeys: ['wat-1'],
    landed: 4, voices: 1, unanswered: 0,
  },
  {
    refId: 'med-design-01', kind: 'post',
    ownerHandle: '@designforbreakfast', ownerName: 'Design for Breakfast',
    ownerFollowerCount: 98_000, ownerVerified: false,
    caption: 'three rebrands that actually said something this year',
    publishedAt: days(5), across: null,
    momentRefId: 'mom-0001', watchKeys: ['wat-1'],
    landed: 3, voices: 3, unanswered: 0,
  },

  /* ═══ Delivery delays — mom-0002, and the word wat-2 ═══
     Mostly a direct-message finding, so there are few places and the
     section's closing line is doing most of the work. The one post that
     exists is a public complaint thread, which is exactly the one somebody
     needs to know about. */
  {
    refId: 'med-list-01', kind: 'post',
    ownerHandle: '@the.bristol.list', ownerName: 'The Bristol List',
    ownerFollowerCount: 47_000, ownerVerified: false,
    caption: 'anyone else still waiting on orders from the 28th?',
    publishedAt: days(2), across: null,
    momentRefId: 'mom-0002', watchKeys: ['wat-2'],
    landed: 12, voices: 10, unanswered: 6,
  },
  {
    refId: 'acc-dani.l', kind: 'account',
    ownerHandle: '@dani.l', ownerName: 'Dani L.',
    ownerFollowerCount: 11_400, ownerVerified: false,
    caption: null, publishedAt: null, across: 3,
    momentRefId: 'mom-0002', watchKeys: ['wat-2'],
    landed: 3, voices: 1, unanswered: 2,
  },
  {
    refId: 'acc-priyacooks', kind: 'account',
    ownerHandle: '@priyacooks', ownerName: 'Priya',
    ownerFollowerCount: 33_000, ownerVerified: false,
    caption: null, publishedAt: null, across: 2,
    momentRefId: 'mom-0002', watchKeys: ['wat-2'],
    landed: 2, voices: 1, unanswered: 1,
  },

  /* ═══ Brigading — mom-0003 ═══
     One post on somebody else's account is more than half of the whole
     finding, which is what a brigade looks like from the outside and is
     unreadable from an inbox. */
  {
    refId: 'med-gw-01', kind: 'post',
    ownerHandle: '@greenwash_watch_', ownerName: 'Greenwash Watch',
    ownerFollowerCount: 3_100, ownerVerified: false,
    caption: 'thread: what \u201ccarbon neutral\u201d actually means on a coffee bag',
    publishedAt: days(3), across: null,
    momentRefId: 'mom-0003', watchKeys: [],
    landed: 13, voices: 6, unanswered: 0,
  },
  {
    refId: 'acc-real_truth_2026', kind: 'account',
    ownerHandle: '@real_truth_2026', ownerName: null,
    ownerFollowerCount: 212, ownerVerified: false,
    caption: null, publishedAt: null, across: 2,
    momentRefId: 'mom-0003', watchKeys: [],
    landed: 3, voices: 1, unanswered: 0,
  },
  {
    refId: 'acc-acct_8821', kind: 'account',
    ownerHandle: '@acct_8821', ownerName: null,
    ownerFollowerCount: 64, ownerVerified: false,
    caption: null, publishedAt: null, across: 2,
    momentRefId: 'mom-0003', watchKeys: [],
    landed: 2, voices: 1, unanswered: 0,
  },

  /* ═══ The Bristol shop \u2014 mom-0004, and the word wat-3 ═══ */
  {
    refId: 'med-bfs-01', kind: 'post',
    ownerHandle: '@bristolfoodscene', ownerName: 'Bristol Food Scene',
    ownerFollowerCount: 62_000, ownerVerified: true,
    caption: 'the ten best flat whites in Bristol, argued about properly',
    publishedAt: days(4), across: null,
    momentRefId: 'mom-0004', watchKeys: ['wat-3'],
    landed: 11, voices: 8, unanswered: 2,
  },
  {
    refId: 'med-aisha-01', kind: 'post',
    ownerHandle: '@aisha.noor', ownerName: 'Aisha Noor',
    ownerFollowerCount: 9_400, ownerVerified: false,
    caption: 'my Bristol coffee map, finally finished',
    publishedAt: days(6), across: null,
    momentRefId: 'mom-0004', watchKeys: ['wat-3'],
    landed: 6, voices: 4, unanswered: 1,
  },
  {
    refId: 'acc-cliftonlarder', kind: 'account',
    ownerHandle: '@cliftonlarder', ownerName: 'Clifton Larder',
    ownerFollowerCount: 14_000, ownerVerified: false,
    caption: null, publishedAt: null, across: 2,
    momentRefId: 'mom-0004', watchKeys: ['wat-3'],
    landed: 3, voices: 1, unanswered: 0,
  },
  {
    refId: 'med-list-02', kind: 'post',
    ownerHandle: '@the.bristol.list', ownerName: 'The Bristol List',
    ownerFollowerCount: 47_000, ownerVerified: false,
    caption: 'where to drink coffee in Bristol in January',
    publishedAt: days(9), across: null,
    momentRefId: 'mom-0004', watchKeys: ['wat-3'],
    landed: 2, voices: 2, unanswered: 0,
  },

  /* ═══ Oat milk \u2014 mom-0006, and the word wat-4 ═══ */
  {
    refId: 'med-ben-02', kind: 'post',
    ownerHandle: '@benj_makes', ownerName: 'Ben J',
    ownerFollowerCount: 2_400, ownerVerified: false,
    caption: 'the oat milk test: nine brands, one week, one very tired man',
    publishedAt: days(4), across: null,
    momentRefId: 'mom-0006', watchKeys: ['wat-4'],
    landed: 12, voices: 8, unanswered: 3,
  },
  {
    refId: 'med-label-01', kind: 'post',
    ownerHandle: '@the.label.lab', ownerName: 'The Label Lab',
    ownerFollowerCount: 21_000, ownerVerified: false,
    caption: 'reading the back of the carton so you do not have to',
    publishedAt: days(7), across: null,
    momentRefId: 'mom-0006', watchKeys: ['wat-4'],
    landed: 5, voices: 4, unanswered: 1,
  },
  {
    refId: 'acc-kettle.and.co', kind: 'account',
    ownerHandle: '@kettle.and.co', ownerName: 'Kettle & Co',
    ownerFollowerCount: 8_900, ownerVerified: false,
    caption: null, publishedAt: null, across: 2,
    momentRefId: 'mom-0006', watchKeys: ['wat-4'],
    landed: 4, voices: 1, unanswered: 1,
  },
  {
    refId: 'acc-r.castellanos', kind: 'account',
    ownerHandle: '@r.castellanos', ownerName: 'Rafa Castellanos',
    ownerFollowerCount: 4_800, ownerVerified: false,
    caption: null, publishedAt: null, across: 2,
    momentRefId: 'mom-0006', watchKeys: ['wat-4'],
    landed: 3, voices: 1, unanswered: 0,
  },

  /* ═══ Refunds easing off \u2014 mom-0007 ═══
     A flat distribution, deliberately. Nothing here is hot, and a section
     that says so is doing its job — the alternative is a product that
     finds a hotspot in every finding and is therefore never believed. */
  {
    refId: 'med-mc-01', kind: 'post',
    ownerHandle: '@m.castellano', ownerName: 'Marco Castellano',
    ownerFollowerCount: 15_000, ownerVerified: false,
    caption: 'update: the refund did come through, three days like they said',
    publishedAt: days(5), across: null,
    momentRefId: 'mom-0007', watchKeys: [],
    landed: 4, voices: 3, unanswered: 0,
  },
  {
    refId: 'acc-s.ferreira', kind: 'account',
    ownerHandle: '@s.ferreira', ownerName: 'Sofia Ferreira',
    ownerFollowerCount: 6_200, ownerVerified: false,
    caption: null, publishedAt: null, across: 2,
    momentRefId: 'mom-0007', watchKeys: [],
    landed: 3, voices: 1, unanswered: 1,
  },
];



/*
 * WHAT COLLEAGUES HAVE WRITTEN ABOUT A PERSON, keyed by handle in lower case.
 *
 * Two of them on one customer, by two different people, days apart — which
 * is the case the feature exists for and the one a single editable field
 * would have destroyed. Everybody else starts empty, because most people you
 * have spoken to once need no note and a page that implies otherwise invites
 * somebody to write one.
 */
export const PERSON_NOTES = {
  '@kettle.and.co': [
    {
      refId: 'pnt-seed01', at: ago(3_600), by: 'Jo Mara',
      body: 'Wholesale, not retail — they run 40 cafés across the south west. '
        + 'Do not send them the consumer discount code, it does not apply and it has '
        + 'annoyed them before.',
    },
    {
      refId: 'pnt-seed02', at: ago(1_440), by: 'Sam Okafor',
      body: 'Spoke to ops: we can do trade pricing from 20 units. Nobody has told '
        + 'them yet — worth leading with it when somebody answers.',
    },
  ],
  '@priyacooks': [
    {
      refId: 'pnt-seed03', at: ago(2_900), by: 'Sam Okafor',
      body: 'Third delivery problem this year. She has been patient every time. '
        + 'If it happens again this needs more than an apology.',
    },
  ],
};
