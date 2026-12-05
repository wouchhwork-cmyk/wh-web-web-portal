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
    line: 'The assistant stopped and asked for a person.',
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
    headline: 'A 2.1M account has been waiting two days.',
    detail:
      '@thecoffeearchive asked about a collaboration on Monday. It was never assigned to '
      + 'anybody, so nobody has read it.',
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
    assistant: {
      needsHuman: extra.needsHuman ?? false,
      needsHumanReason: extra.needsHumanReason ?? null,
      paused: false,
      resumesAt: null,
      settledSince: null,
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
    needsHuman: true, needsHumanReason: 'A commercial offer. The assistant does not negotiate.',
    assignedTo: null, unread: 1, messages: 3, lastAt: days(2), waitingSince: days(2),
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
    needsHuman: true, needsHumanReason: 'Money. The assistant never moves money.',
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
    needsHuman: true, needsHumanReason: 'A commercial offer. The assistant does not negotiate.',
    assignedTo: null, unread: 1, messages: 2, lastAt: ago(300), waitingSince: ago(300),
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
    needsHuman: true, needsHumanReason: 'Nobody has told the assistant the opening hours yet.',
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
    { refId: 'msg-102b', direction: 'outbound', body: 'I am sorry about that — I can see the order and it has not moved. I am passing this to somebody who can chase the courier.', sentAt: ago(2790), authorName: 'Assistant', deliveryStatus: 'sent', attachments: [] },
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
