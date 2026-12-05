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
export const WEEK = Array.from({ length: 7 }, (_, i) => {
  const at = new Date(now - (6 - i) * 86400000);
  return at.toISOString().slice(0, 10);
});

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
    action: { text: 'Open the thread', href: '/app/inbox.html?c=cnv-0101' },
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
    headline: 'Sam is carrying 23 threads. Everyone else is under ten.',
    detail:
      'The oldest thing in their queue has been open 31 hours. Nothing is wrong with the work; '
      + 'there is just too much of it on one person.',
    metric: { value: '23', unit: 'threads', change: null },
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
 * per day. One series, so the title names it and no legend is needed.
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
    momentRefId: null,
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
    momentRefId: null,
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
    momentRefId: null,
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
    momentRefId: null,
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
 */
export const WATCHLIST = [
  { key: 'wat-1', term: 'new packaging', count: 140, previous: 31, addedBy: 'Alex Mehta', addedAt: days(9) },
  { key: 'wat-2', term: 'refund', count: 28, previous: 31, addedBy: 'Alex Mehta', addedAt: days(40) },
  { key: 'wat-3', term: 'bristol', count: 19, previous: 2, addedBy: 'Sam Okafor', addedAt: days(5) },
  { key: 'wat-4', term: 'oat milk', count: 44, previous: 38, addedBy: 'Alex Mehta', addedAt: days(120) },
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
      { handle: '@slowbrewdaily', followerCount: 184_000, posts: 4, isVerified: false },
      { handle: '@kettle.and.co', followerCount: 96_000, posts: 1, isVerified: false },
    ],
    related: {
      caption: 'Same coffee. New box. Ninety per cent less plastic.',
      publishedAt: days(4),
      commentCount: 612,
      likeCount: 18_400,
    },
    quotes: [
      { handle: '@morningritual', followerCount: 418_000, text: 'ok the new packaging is genuinely beautiful, who did this', mood: 'happy' },
      { handle: '@slowbrewdaily', followerCount: 184_000, text: 'unboxed this on my story — the compostable liner actually works', mood: 'happy' },
      { handle: '@benj_makes', followerCount: 2_400, text: 'love it but the resealable strip tears if you open it wrong', mood: 'neutral' },
    ],
    sample: ['cnv-0104', 'cnv-0109'],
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
    ],
    related: null,
    quotes: [
      { handle: '@priyacooks', followerCount: 132_000, text: 'day six, no tracking update, no reply to my DM. this is the third time.', mood: 'unhappy' },
      { handle: '@tom.whitfield', followerCount: 58_000, text: 'anyone else still waiting on an order from the 28th?', mood: 'unhappy' },
      { handle: '@h_okonjo', followerCount: 1_100, text: 'mine arrived eventually but took 9 days and nobody told me anything', mood: 'unhappy' },
    ],
    sample: ['cnv-0102', 'cnv-0106', 'cnv-0111'],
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
    ],
    related: {
      caption: 'Our 2026 sourcing report, in full. No summary, no spin.',
      publishedAt: days(3),
      commentCount: 88,
      likeCount: 2_100,
    },
    quotes: [],
    sample: ['cnv-0107'],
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
  unreadCount: extra.unread ?? 0,
  messageCount: extra.messages ?? 2,
  lastMessageAt: extra.lastAt,
  waitingSince: extra.waitingSince ?? null,
});

const SAM = { refId: 'emp-0002-bbbb', name: 'Sam Okafor' };
const JO = { refId: 'emp-0003-cccc', name: 'Jo Mara' };

export const EYE_CONVERSATIONS = [
  thread('cnv-0101', {
    lane: 'opportunities', category: 'business_proposal', mood: 'neutral', trajectory: 'stalled',
    subject: 'Collaboration for the spring series — budget attached',
    handle: '@thecoffeearchive', displayName: 'The Coffee Archive', customerRefId: 'cus-0101',
    followerCount: 2_100_000, isVerified: true, followsUs: true, standing: 'champion',
    needsHuman: true, needsHumanReason: 'A commercial offer with a budget in it. Somebody has to decide a number.',
    assignedTo: null, unread: 1, messages: 3, lastAt: ago(1260), waitingSince: ago(1260),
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
    assignedTo: null, unread: 1, messages: 2, lastAt: ago(1310), waitingSince: ago(1310),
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
];

/** Who is carrying what, for the one brief line about load. */
export const TEAM_LOAD = [
  { employeeRefId: 'emp-0002-bbbb', name: 'Sam Okafor', open: 23, oldestHours: 31, handledToday: 41 },
  { employeeRefId: 'emp-0003-cccc', name: 'Jo Mara', open: 9, oldestHours: 6, handledToday: 28 },
  { employeeRefId: 'emp-0001-aaaa', name: 'Alex Mehta', open: 4, oldestHours: 2, handledToday: 11 },
];

export { ago as eyeAgo, days as eyeDays };

/**
 * Messages for the lane threads, so drilling all the way down lands on
 * something real.
 *
 * Only the threads a brief line points at are written out. The rest open on
 * their last message, which is also what a real inbox does before you scroll.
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
     * THE LIMIT IS ON US, NOT ON THE BUSINESS. Meta stops accepting a DM sent
     * through the API 24 hours after the customer's last message. The account
     * itself is not restricted: somebody can open the Instagram app and reply
     * at hour thirty. So the honest sentence is about where a reply has to be
     * typed, not about whether the person can be reached.
     */
    fallback: isPublic
      ? 'Sending from here has closed, but you can still reply publicly under the comment.'
      : 'We can no longer send this one for you — Instagram stops accepting API replies after '
        + '24 hours. The account can still answer in the Instagram app, where nothing is '
        + 'recorded against a name. A new message from them reopens it here.',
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
      { at: days(3), by: 'Alex Mehta', kind: 'recorded', what: 'Sent a saved reply with the real delay on 38 threads.' },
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
export const PIPELINE = [
  { key: 'new', label: 'New', line: 'Arrived, nobody has looked.' },
  { key: 'reviewing', label: 'Reviewing', line: 'Somebody is deciding whether it is worth a reply.' },
  { key: 'talking', label: 'Talking', line: 'In conversation about terms.' },
  { key: 'agreed', label: 'Agreed', line: 'Said yes. Handed to whoever delivers it.' },
  { key: 'declined', label: 'Declined', line: 'Said no, or let it go. Kept so the same offer is recognised next time.' },
];

export const PARTNERSHIPS = [
  {
    refId: 'par-0001', conversationRefId: 'cnv-0101',
    handle: '@thecoffeearchive', displayName: 'The Coffee Archive',
    followerCount: 2_100_000, isVerified: true,
    stage: 'new', value: 12_000, valueNote: 'Budget named in the first message: three posts and a reel.',
    receivedAt: days(2), owner: null, standing: 'champion',
    summary: 'Spring series on single-origin roasters. Wants to know who handles partnerships.',
    /* The fact that makes the row urgent, and it is ours alone to know. */
    firstAskedAt: days(2),
  },
  {
    refId: 'par-0002', conversationRefId: 'cnv-0105',
    handle: '@kettle.and.co', displayName: 'Kettle & Co',
    followerCount: 96_000, isVerified: false,
    stage: 'reviewing', value: 48_000, valueNote: 'Trade supply for 40 sites. Estimated from the volume they described.',
    receivedAt: ago(300), owner: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, standing: 'neutral',
    summary: 'Reviewing suppliers for next year across 40 sites. Asked for trade pricing.',
    firstAskedAt: ago(300),
  },
  {
    refId: 'par-0003', conversationRefId: 'cnv-0112',
    handle: '@lena.varga', displayName: 'Lena Varga · The Grocer',
    followerCount: 4_800, isVerified: true,
    stage: 'talking', value: null, valueNote: 'Press, not paid. Value is the coverage.',
    receivedAt: ago(55), owner: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, standing: 'neutral',
    summary: 'Writing about compostable packaging that actually composts. Wants a call today.',
    firstAskedAt: ago(55),
  },
  {
    refId: 'par-0004', conversationRefId: null,
    handle: '@morningritual', displayName: 'Morning Ritual',
    followerCount: 418_000, isVerified: true,
    stage: 'agreed', value: 6_500, valueNote: 'Two reels, agreed last week.',
    receivedAt: days(9), owner: { refId: 'emp-0003-cccc', name: 'Jo Mara' }, standing: 'champion',
    summary: 'Packaging unboxing, agreed and scheduled.',
    firstAskedAt: days(9),
  },
  {
    refId: 'par-0005', conversationRefId: null,
    handle: '@fastfit.supps', displayName: 'FastFit Supplements',
    followerCount: 61_000, isVerified: false,
    stage: 'declined', value: 3_000, valueNote: 'Offered a flat fee for a product swap.',
    receivedAt: days(12), owner: { refId: 'emp-0001-aaaa', name: 'Alex Mehta' }, standing: 'neutral',
    summary: 'Cross-promotion with a supplements brand. Declined — wrong fit.',
    firstAskedAt: days(12),
  },
];

/* ══════════════════════════════════════════════════════════════════════════
 * PART FIVE — PUSH, PHRASES, PROOF
 * ══════════════════════════════════════════════════════════════════════════ */

/**
 * ALERT RULES — because a product you have to remember to open is a product
 * you stop opening.
 *
 * This is the correction to the whole dashboard genre. The customer's own
 * words for what they wanted were "you've been tagged N times in the last two
 * days" — which is a SENTENCE THAT ARRIVES, not a screen you visit. Every
 * rule here is phrased as one, and every one of them is a threshold we can
 * already compute from what the backend writes per message.
 *
 * `quiet` exists because the fastest way to get alerts switched off entirely
 * is to send one at 3am that nobody could have acted on.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * ONE RULE WAS DELETED FROM THIS LIST AND THE REASON IS A STANDING ONE.
 *
 * It was "a reply window is about to shut" — fire when a thread worth over
 * 50k followers has under three hours of API window left. It looked like the
 * sharpest rule here and it was the worst, because the deadline it was
 * counting down is OURS. Instagram stops accepting replies through the API
 * 24 hours after the customer's last message; the brand's own account is
 * under no such limit and can answer in the app at hour thirty. We would have
 * been paging somebody at 2am, ignoring their quiet hours, about a constraint
 * on our own integration — and dressing it up as their emergency.
 *
 * NEVER BUILD A PRODUCT SURFACE ON ONE OF OUR OWN CONSTRAINTS AND PRESENT IT
 * AS THE CUSTOMER'S PROBLEM. The window still exists where it belongs: on the
 * thread, as a note about where the reply has to be typed. It is not a
 * deadline, it is routing, and nothing alerts on it.
 *
 * Every rule left is a threshold on the customer's own business, computed
 * from what the backend already writes per message.
 */
export const ALERT_RULES = [
  {
    refId: 'alr-0001', on: true,
    name: 'Abuse spikes',
    sentence: 'Tell me when abuse goes over 10 in an hour.',
    metric: 'lane.abuse', window: '1h', threshold: 10,
    to: ['email', 'slack'], quiet: false,
    note: 'Ignores quiet hours on purpose. This is the one you want at 3am.',
    lastFired: days(2), firedCount: 1,
  },
  {
    refId: 'alr-0002', on: true,
    name: 'Somebody big is waiting',
    sentence: 'Tell me when anyone over 100k followers has waited more than 2 hours.',
    metric: 'reach.waiting', window: '2h', threshold: 100_000,
    to: ['email'], quiet: true,
    note: 'The rule that pays for the product.',
    lastFired: ago(140), firedCount: 6,
  },
  {
    refId: 'alr-0003', on: true,
    name: 'A champion turns unhappy',
    sentence: 'Tell me when somebody who has praised you before sends an unhappy message.',
    metric: 'standing.champion.unhappy', window: 'instant', threshold: 1,
    to: ['email', 'slack'], quiet: true,
    note: 'Rare, and the one you do not want to read about a week late. Honours quiet hours — '
      + 'it will still be true at eight.',
    lastFired: days(3), firedCount: 2,
  },
  {
    refId: 'alr-0004', on: false,
    name: 'A topic triples',
    sentence: 'Tell me when any topic runs at 3x its own normal for a day.',
    metric: 'signal.lift', window: '24h', threshold: 3,
    to: ['email'], quiet: true,
    note: 'Off while the baselines settle. Turning it on early trains people to ignore it.',
    lastFired: null, firedCount: 0,
  },
];

export const ALERT_CHANNELS = [
  { key: 'email', label: 'Email', detail: 'To everyone with the permission to see what the alert is about.' },
  { key: 'slack', label: 'Slack', detail: 'To one channel. Nothing in the message that the channel should not see.' },
];

export const QUIET_HOURS = { from: '21:00', to: '07:30', timezone: 'Europe/London' };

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
export const SAVED_REPLIES = [
  {
    refId: 'rep-0001', title: 'Delivery is running late',
    body: 'I am really sorry — orders from the 28th are delayed at the courier, not with us. '
      + 'Yours is moving again and should be with you in two working days. If it is not, reply here and I will refund the postage.',
    tags: ['delivery', 'complaint'], usedCount: 38, lastUsed: ago(120), answers: 'shipping',
    author: 'Alex Mehta',
  },
  {
    refId: 'rep-0002', title: 'Trade and wholesale pricing',
    body: 'Thanks for asking — we do have trade pricing. The quickest route is our wholesale team: '
      + 'tell me roughly how many sites and I will put the right person onto it today.',
    tags: ['partnerships', 'price'], usedCount: 12, lastUsed: days(1), answers: 'price',
    author: 'Alex Mehta',
  },
  {
    refId: 'rep-0003', title: 'Opening hours, Bristol',
    body: 'Bristol is open 8–6 Monday to Saturday and 9–4 on Sundays. Kitchen stops an hour before close.',
    tags: ['hours'], usedCount: 4, lastUsed: ago(600), answers: 'hours',
    author: 'Jo Mara',
  },
  {
    refId: 'rep-0004', title: 'Who handles partnerships',
    body: 'That would be us — send the brief and a rough budget and I will come back within two working days. '
      + 'If it is time-sensitive, say so and I will move it up.',
    tags: ['partnerships'], usedCount: 2, lastUsed: days(3), answers: 'partnership',
    author: 'Alex Mehta',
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
export const AUDIT = [
  { refId: 'aud-0001', at: ago(12), who: 'Sam Okafor', what: 'Replied on a thread', target: '@priyacooks', asBrand: true, detail: 'Instagram DM · sent' },
  { refId: 'aud-0002', at: ago(44), who: 'Jo Mara', what: 'Hid a comment', target: '@real_truth_2026', asBrand: true, detail: 'On the sustainability post' },
  { refId: 'aud-0003', at: ago(46), who: 'Jo Mara', what: 'Blocked an account', target: '@acct_8821', asBrand: true, detail: 'Brigading · 5 comments' },
  { refId: 'aud-0004', at: ago(180), who: 'Alex Mehta', what: 'Assigned 38 threads', target: 'Sam Okafor', asBrand: false, detail: 'Complaints · delivery' },
  { refId: 'aud-0005', at: ago(220), who: 'Alex Mehta', what: 'Changed a saved reply', target: 'Delivery is running late', asBrand: false, detail: null },
  { refId: 'aud-0006', at: days(1), who: 'Alex Mehta', what: 'Signed in', target: null, asBrand: false, detail: 'New device · London' },
  { refId: 'aud-0007', at: days(1), who: 'Sam Okafor', what: 'Exported the weekly summary', target: null, asBrand: false, detail: 'Dashboard · last 7 days' },
  { refId: 'aud-0008', at: days(2), who: 'Alex Mehta', what: 'Gave a permission', target: 'Jo Mara', asBrand: false, detail: 'comments.moderate' },
  { refId: 'aud-0009', at: days(3), who: 'Wouchh staff · R. Idris', what: 'Opened this business', target: null, asBrand: false, detail: 'Support request #4821 · read only' },
];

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
    new Date(now - (n - 1 - i) * 86400000).toISOString().slice(0, 10));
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
  flaggedNote: 'Of the threads put in front of a person, the share a person agreed needed one.',
};

/** Moderation, which only exists once you give people the verbs. */
export const MODERATION_ACTIONS = [
  { key: 'hide', label: 'Hide', line: 'Hidden from everyone but them. They are not told.', tone: 'warn', api: true },
  { key: 'delete', label: 'Delete', line: 'Gone. Ours to delete only because it is on our post.', tone: 'bad', api: true },
  { key: 'block', label: 'Block the account', line: 'They cannot comment or message again.', tone: 'bad', api: true },
  { key: 'report', label: 'Report to the platform', line: 'Sent to Meta. We cannot promise what they do with it.', tone: null, api: true },
];

export const MODERATION_LOG = [
  { at: ago(44), action: 'hide', count: 19, by: 'Jo Mara', where: 'Sustainability post' },
  { at: ago(46), action: 'block', count: 6, by: 'Jo Mara', where: 'Accounts created this month' },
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
export const POSTS = [
  {
    refId: 'pst-0001', mediaType: 'carousel', permalink: 'https://instagram.com/p/example1',
    caption: 'Same coffee. New box. Ninety per cent less plastic.',
    publishedAt: days(4), likeCount: 18_400, commentCount: 612,
    /* What the Eye adds to a number anybody can see on the app. */
    mood: { happy: 441, neutral: 108, unhappy: 38, unclear: 25 },
    topTopic: 'The new packaging', momentRefId: 'mom-0001', unanswered: 84,
  },
  {
    refId: 'pst-0002', mediaType: 'image', permalink: 'https://instagram.com/p/example2',
    caption: 'Our 2026 sourcing report, in full. No summary, no spin.',
    publishedAt: days(3), likeCount: 2_100, commentCount: 88,
    mood: { happy: 14, neutral: 19, unhappy: 48, unclear: 7 },
    topTopic: 'Brigading', momentRefId: 'mom-0003', unanswered: 11,
  },
  {
    refId: 'pst-0003', mediaType: 'reel', permalink: 'https://instagram.com/p/example3',
    caption: 'How the Bristol roastery actually smells at 6am.',
    publishedAt: days(8), likeCount: 41_900, commentCount: 1_204,
    mood: { happy: 902, neutral: 214, unhappy: 31, unclear: 57 },
    topTopic: 'Bristol', momentRefId: null, unanswered: 310,
  },
  {
    refId: 'pst-0004', mediaType: 'image', permalink: 'https://instagram.com/p/example4',
    caption: 'Oat, almond, or neither. You decide, we are staying out of it.',
    publishedAt: days(11), likeCount: 8_750, commentCount: 441,
    mood: { happy: 180, neutral: 198, unhappy: 22, unclear: 41 },
    topTopic: 'Oat milk', momentRefId: null, unanswered: 96,
  },
];
