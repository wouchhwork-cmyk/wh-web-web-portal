/**
 * The dummy data.
 *
 * SHAPED LIKE THE API, NOT LIKE THE SCREENS. Field names, nesting and nulls
 * follow the real responses (`toConversationSummary` in inbox.controller.ts,
 * `AiCredentialView`, `/auth/me`), because the point of fixtures that match is
 * that swapping them for HTTP changes a config flag and nothing else. Where a
 * fixture and a real response disagree, the fixture is wrong.
 *
 * It lives only in the browser. Nothing here is ever written to a database —
 * the dev database holds real traffic and keeps holding only real traffic.
 *
 * Three things are modelled deliberately rather than happily:
 *   - nulls the API really returns (an unnamed customer, an unassigned thread,
 *     counts the platform refused),
 *   - a conversation that CANNOT be replied to, because the reply window is a
 *     server decision the screen has to honour rather than discover,
 *   - a business whose chosen AI key has been disabled, which is the state the
 *     settings screen exists to make visible.
 */

/*
 * The Eye's own data lives next door, in `eye.js`: lanes, signals, moments,
 * the brief and the audience. Split out because it is a different kind of
 * thing — these fixtures imitate single API responses, those imitate an
 * aggregation layer — and because together they are too long to read.
 */
export * from './eye.js';

const now = Date.now();
const ago = (minutes) => new Date(now - minutes * 60000).toISOString();

/* --- who is signed in ----------------------------------------------------- */

export const ENTERPRISES = [
  { refId: 'ent-0001-aaaa', name: 'Brew & Bloom', slug: 'brew-and-bloom', status: 'active' },
  { refId: 'ent-0002-bbbb', name: 'Northside Dental', slug: 'northside-dental', status: 'active' },
  { refId: 'ent-0003-cccc', name: 'Kite Surf Co', slug: 'kite-surf-co', status: 'suspended' },
];

/** Every permission code the catalogue seeds, as /roles/permissions returns it. */
export const PERMISSIONS = [
  { code: 'conversations.view', description: 'See the inbox and read conversations', scope: 'enterprise' },
  { code: 'conversations.reply', description: 'Send replies to customers', scope: 'enterprise' },
  { code: 'conversations.assign', description: 'Assign conversations to colleagues', scope: 'enterprise' },
  { code: 'conversations.moderate', description: 'Hide or delete comments', scope: 'enterprise' },
  { code: 'employees.view', description: 'See the team', scope: 'enterprise' },
  { code: 'employees.manage', description: 'Invite and deactivate colleagues', scope: 'enterprise' },
  { code: 'roles.view', description: 'See roles and their permissions', scope: 'enterprise' },
  { code: 'roles.manage', description: 'Create roles and assign them', scope: 'enterprise' },
  { code: 'connections.view', description: 'See connected channels', scope: 'enterprise' },
  { code: 'connections.manage', description: 'Connect and disconnect channels', scope: 'enterprise' },
  { code: 'customers.view', description: 'See the people talking about you', scope: 'enterprise' },
  /*
   * TWO AREAS THAT HAD NO CODE OF THEIR OWN, AND WHAT THAT COST.
   *
   * Partnerships and the signal watchlist are both screens with writes on
   * them — tagging an account into the pipeline, moving a deal, adding a
   * term, writing an alert rule — and neither had a permission. All four
   * acts were gated on `conversations.view`, the code whose description is
   * "See the inbox and read conversations". So the Analyst role, whose
   * description is "Sees everything, touches nothing", could do every one
   * of them, and the role editor offered no way to say otherwise: there
   * was no box to untick.
   *
   * `shared/asrole.js` named this exact fault — a write gated on a read —
   * as the first of three it was built to find, and named these same
   * surfaces. Finding it and giving it a name is not the same as fixing
   * it, and for a while this portal had the first without the second.
   *
   * ONE CODE EACH, AND IT IS THE WRITE. Reading a pipeline or a watchlist
   * is not the problem and keeps the gate it had; what needed its own name
   * is the half that changes something. That also makes the refusal
   * sayable: "you may look at the pipeline but not move anything in it" is
   * a sentence the permissions screen can now print, because it is a
   * sentence the model can hold.
   */
  { code: 'partnerships.manage', description: 'Tag accounts into the partnership pipeline and move them through it', scope: 'enterprise' },
  { code: 'signals.manage', description: 'Add watchlist terms and write alert rules', scope: 'enterprise' },
  /*
   * SAVED REPLIES GET TWO CODES, NOT ONE, and the split is the whole point.
   *
   * Reading the library is what an agent does forty times a day; EDITING it
   * changes the words that go out under the business's name from everybody's
   * keyboard at once. A single `replies.manage` would have made the second
   * the price of the first, so either agents cannot use the library or every
   * agent can rewrite the refund wording for the whole team. Neither is a
   * choice anybody would make on purpose.
   */
  { code: 'replies.view', description: 'Use the saved replies when answering', scope: 'enterprise' },
  { code: 'replies.manage', description: 'Write, change and delete saved replies', scope: 'enterprise' },
  { code: 'billing.view', description: 'See what this business pays for and its invoices', scope: 'enterprise' },
  { code: 'billing.manage', description: 'Change billing details and the payment method', scope: 'enterprise' },
  { code: 'enterprise.view', description: 'See business settings', scope: 'enterprise' },
  { code: 'enterprise.manage', description: 'Change business settings', scope: 'enterprise' },
];

const ALL_CODES = PERMISSIONS.map((p) => p.code);

export const ME = {
  enterprise: {
    actorKind: 'employee',
    isPlatformAdmin: false,
    isImpersonated: false,
    enterprise: ENTERPRISES[0],
    employeeRefId: 'emp-0001-aaaa',
    /*
     * WHO, not just what they may do. The chrome has to greet somebody by
     * name and show the address they signed in with — a portal that knows
     * your permissions and not your name is a portal you never feel signed
     * in to. The email matches the fixture account, so the menu agrees with
     * what you typed at the door.
     */
    person: { name: 'Alex Mehta', email: 'a@a.com' },
    permissions: ALL_CODES,
    /*
     * WHICH ROLES THESE CAME FROM, carried alongside the flat list.
     *
     * The flat list is what every guard checks and it stays. But the
     * Permissions screen's closing line is "ask an owner to change them",
     * and that is only actionable if somebody can say WHICH grant they are
     * missing and which role carries it. Without this, the screen ends on
     * an instruction nobody can follow.
     */
    roles: ['Owner'],
  },
  /*
   * Staff inside the enterprise portal: no employeeRefId, and the permission
   * list is still the business's. Platform access REACHES a tenant's surface;
   * it does not entitle a feature. The screens have to tell these apart, which
   * is why staff get a fixture of their own rather than a flag on the first.
   */
  staffInEnterprise: {
    actorKind: 'staff',
    isPlatformAdmin: true,
    isImpersonated: false,
    enterprise: ENTERPRISES[0],
    employeeRefId: null,
    person: { name: 'Platform Admin', email: 'staff@a.com' },
    permissions: ALL_CODES,
  },
  staff: {
    actorKind: 'staff',
    isPlatformAdmin: true,
    isImpersonated: false,
    enterprise: null,
    employeeRefId: null,
    person: { name: 'Platform Admin', email: 'staff@a.com' },
    permissions: [],
  },
};

/**
 * The accounts the prototype accepts, one per login outcome.
 *
 * /auth/login has THREE outcomes and they are a discriminated union, not one
 * shape with optional fields — so a screen cannot misread which it got. Each
 * account below reaches a different branch, because a front door that only ever
 * demonstrates the happy one is a front door whose other two are untested.
 *
 * TRIVIAL CREDENTIALS, AND THEY MUST STAY THAT WAY. `1234` would not survive
 * the real password rule for a second — which is exactly the point. These
 * only work against `fixtures.source.js`, which compares two strings and
 * talks to nothing; the moment `CONFIG.dataSource` is `'http'` this file is
 * not loaded and none of them exist. A fixture password that LOOKED real is
 * the one somebody eventually tries somewhere real.
 */
export const ACCOUNTS = [
  {
    email: 'a@a.com',
    password: '1234',
    outcome: 'authenticated',
    enterpriseRefIds: ['ent-0001-aaaa'],
    note: 'One business, already verified — straight in. The usual one to use.',
  },
  {
    email: 'multi@a.com',
    password: '1234',
    outcome: 'enterprise_selection_required',
    enterpriseRefIds: ['ent-0001-aaaa', 'ent-0002-bbbb', 'ent-0003-cccc'],
    note: 'Employed by three businesses — must choose one.',
  },
  {
    email: 'new@a.com',
    password: '1234',
    outcome: 'verification_required',
    enterpriseRefIds: ['ent-0002-bbbb'],
    note: 'Never verified this address — a code is sent first.',
  },
  {
    email: 'staff@a.com',
    password: '1234',
    outcome: 'authenticated',
    staff: true,
    enterpriseRefIds: [],
    note: 'Platform staff, for the staff portal on its own origin.',
  },
];

/**
 * What the portal has to tell you, per portal.
 *
 * NOT A FEED AND NOT A LOG. Every row is something with a consequence and,
 * where there is one, a place to go and deal with it. A notification you can
 * only acknowledge trains people to dismiss the bar without reading it, and
 * then the one that mattered goes with the rest.
 *
 * `tone` drives the colour and is a status, not decoration: `bad` is
 * something already broken, `warn` is something about to break, `info` is
 * something that happened. Each row also says its tone in words, because a
 * bar read by colour alone is a bar some people cannot read.
 *
 * `dismissible: false` for the ones that must not be swiped away — a channel
 * whose token has expired is not news, it is a broken integration, and it
 * belongs on screen until it is fixed.
 */
export const NOTIFICATIONS = {
  enterprise: [
    {
      refId: 'ntf-0001',
      tone: 'warn',
      toneLabel: 'Expiring',
      title: 'Instagram needs reconnecting within ten days',
      body: 'The permission lapses on the 16th. When it does, messages stop arriving and '
        + 'nothing else on any screen will say why — it just goes quiet.',
      action: { href: '/app/connections.html', text: 'Reconnect' },
      /* Not dismissible, and this is the one that earns it: the failure is
       * silent, so a notice somebody can wave away is a notice that will be
       * waved away and then missed. */
      dismissible: false,
      at: ago(140),
    },
    {
      refId: 'ntf-0002',
      tone: 'warn',
      toneLabel: 'Needs you',
      title: 'Two conversations have nobody on them',
      body: 'Nobody has replied, and nobody\u2019s name is against them.',
      action: { href: '/app/inbox.html', text: 'Open the inbox' },
      dismissible: true,
      at: ago(22),
    },
    {
      refId: 'ntf-0003',
      tone: 'info',
      toneLabel: 'New',
      title: 'Mentions are now read as well as comments',
      body: 'When somebody tags you on their own post, it arrives in the inbox with the post it came from.',
      action: { href: '/app/inbox.html', text: 'Open the inbox' },
      dismissible: true,
      at: ago(2600),
    },
  ],
  staff: [
    /*
     * THIS USED TO BE "ONE BUSINESS IS WAITING TO BE ONBOARDED", and it was
     * two faults in one row.
     *
     * It carried `action: null` — the only notice in the product that did.
     * A bar headed "Needs you" with nothing to press teaches somebody that
     * the notice area is decoration, which costs the next notice as well as
     * itself. And the state it announced does not exist anywhere in this
     * console: there is no onboarding queue, no `waiting` status on a
     * business, and no way to create one. It was our own unbuilt surface,
     * written up as staff's to-do.
     *
     * What replaced it is true, is already in the fixtures, and has a door.
     * The expired OpenAI trial is disabled and still carries `inUseBy: 1` —
     * a key switched off with a business still pointing at it. The AI keys
     * screen already calls that stranded and sorts it to the top; nothing
     * tells anybody to go and look.
     *
     * IT IS WRITTEN ABOUT THE KEY, NOT THE BUSINESS, and that is the second
     * draft. The first said "one business is running on a key that no
     * longer works" and pointed at Kite Surf Co — which the table two
     * panels below shows as SUSPENDED. A notice about live cost, over a
     * business that is not running, is a notice a staff member disproves in
     * one glance and stops believing the next time. The dangling assignment
     * is the true fact and is true either way; the suspension is what
     * decides when it bites, so it is in the sentence.
     *
     * When an onboarding queue exists, bring the old notice back WITH it.
     */
    {
      refId: 'ntf-1001',
      tone: 'warn',
      toneLabel: 'Needs you',
      title: 'A key that is switched off still has a business pointing at it',
      body: 'The expired OpenAI trial is disabled and one business is still assigned '
        + 'to it. They are suspended, so nothing is breaking today — the day they '
        + 'come back is the day they start silently running on the platform default.',
      action: { href: '/app/ai-credentials.html', text: 'Open AI keys' },
      dismissible: true,
      at: ago(180),
    },
    {
      refId: 'ntf-1002',
      tone: 'info',
      toneLabel: 'New',
      title: 'A model has been failing more than usual',
      body: 'Nothing is down, but the error rate is above where it normally sits.',
      action: { href: '/app/model-health.html', text: 'Model health' },
      dismissible: true,
      at: ago(60),
    },
  ],
};

/** The code every fixture challenge accepts. */
export const OTP = '000000';

/**
 * A short country list. THE REAL ONE COMES FROM THE API —
 * `GET /enterprises/settings/options` returns the canonical ISO list the
 * settings endpoint validates against, precisely so a client does not hardcode
 * one that drifts. This is a stand-in until the HTTP source is written.
 */
export const COUNTRIES = [
  { code: 'IN', name: 'India' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'US', name: 'United States' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'SG', name: 'Singapore' },
];

/**
 * Onboarding requests already taken, so the "we have you already" screen can
 * be seen without filling the form twice.
 *
 * A request is keyed by EMAIL, lower-cased. That is the deduplication rule the
 * screen depends on: somebody who fills the form again — because they forgot,
 * or the tab was left open, or they were not sure it went through — must be
 * told we have them, not quietly queued a second time for the same business.
 */
export const ONBOARDING_REQUESTS = [
  {
    referenceId: 'onb-0001',
    email: 'already@a.com',
    businessName: 'Brew & Bloom',
    mobile: { countryCode: 'IN', number: '9876543210' },
    websiteUrl: 'https://brewandbloom.test',
    requestedAt: '2026-11-28T09:14:00.000Z',
  },
];

/**
 * Demo requests already taken, so the "we already have you" screen can be seen
 * without filling the form twice.
 *
 * KEYED BY EMAIL, the same rule as an onboarding request and for the same
 * reason: a second booking for one business is two people preparing the same
 * walkthrough. The two lists stay separate because asking to be shown the
 * product and asking to be set up on it are different things — somebody can
 * do one, both, or one then the other, and collapsing them loses which.
 */
export const DEMO_REQUESTS = [
  {
    referenceId: 'dem-0001',
    email: 'already@a.com',
    name: 'Priya Raman',
    businessName: 'Brew & Bloom',
    mobile: { countryCode: 'IN', number: '9876543210' },
    requestedAt: '2026-11-30T11:02:00.000Z',
  },
];

/**
 * What a public form was. ONE TABLE, ONE ENUM — not three.
 *
 * Contact, Help and Careers ask almost the same four questions and differ in
 * who reads the answer. Three endpoints and three tables would make routing a
 * deploy; one row with a kind on it makes routing a filter, and the staff
 * screen that reads them is one list with a dropdown rather than three screens
 * that drift apart.
 *
 * The values are the enum the backend will store. Keeping the FE's spelling
 * identical to the column's is the whole reason they are written down here
 * rather than typed into each page.
 */
export const ENQUIRY_KINDS = ['contact', 'help', 'careers'];

/**
 * Requests already sent, so a signed-in person has a history to look at.
 *
 * KEYED BY EMAIL, because that is the only thing a public form and a
 * signed-in one share. Somebody who wrote in before they had an account, then
 * signed up with the same address, should find that first request waiting for
 * them — the alternative is a history that starts the day we learned who they
 * were, which is exactly the request they are most likely to be chasing.
 *
 * `answer` is what we said back. A ticket list that shows only what you sent
 * is a list you have to leave to find out what happened, which is the moment
 * people give up and send the same question again.
 */
export const ENQUIRIES = [
  {
    referenceId: 'enq-0001',
    kind: 'help',
    name: 'Alex Mehta',
    email: 'a@a.com',
    businessName: 'Brew & Bloom',
    role: '',
    link: '',
    message: 'A comment reply failed with "reply window expired" but the comment was from this morning.',
    status: 'answered',
    answer: 'Instagram closes the reply window 7 days after the LAST customer message, not the first. That conversation had been quiet since the 2nd.',
    receivedAt: ago(8600),
    answeredAt: ago(8300),
  },
  {
    referenceId: 'enq-0002',
    kind: 'help',
    name: 'Alex Mehta',
    email: 'a@a.com',
    businessName: 'Brew & Bloom',
    role: '',
    link: '',
    message: 'Can we stop the assistant replying on weekends?',
    status: 'open',
    answer: null,
    receivedAt: ago(2800),
    answeredAt: null,
  },
];

/* --- the inbox ------------------------------------------------------------ */

function customer(refId, displayName, extra = {}) {
  return {
    refId,
    displayName,
    avatarUrl: null,
    followsUs: extra.followsUs ?? null,
    isVerified: extra.isVerified ?? false,
    followerCount: extra.followerCount ?? null,
    assistant: {
      needsHuman: extra.needsHuman ?? false,
      needsHumanReason: extra.needsHumanReason ?? null,
      paused: extra.paused ?? false,
      resumesAt: extra.resumesAt ?? null,
      settledSince: extra.settledSince ?? null,
    },
  };
}

/**
 * `reading` is what the Eye made of the thread: the literal `CustomerMood`,
 * `TopicTrajectory` and `TurnReading` values the API returns.
 *
 * ONE OF THEM IS `unclear` ON PURPOSE. It is the default and the most common
 * answer in real traffic — most of what arrives is too short to read — so a
 * fixture set where every thread has a confident mood would make the dashboard
 * look better than the product is and hide the column that has to cope with
 * "I cannot tell".
 */
export const CONVERSATIONS = [
  {
    refId: 'cnv-0001',
    reading: { mood: 'neutral', trajectory: 'in_progress', turn: 'moving' },
    conversationKind: 'direct_message',
    platform: 'instagram',
    status: 'open',
    canReply: true,
    canModerateComments: false,
    replyBlockedReason: null,
    subject: 'Do you do oat milk?',
    mentionContext: null,
    customer: customer('cus-0001', 'Priya Raman', { followsUs: true, followerCount: 820 }),
    assignedTo: { refId: 'emp-0002-bbbb', name: 'Sam Okafor' },
    unreadCount: 2,
    messageCount: 6,
    lastMessageAt: ago(4),
  },
  {
    refId: 'cnv-0002',
    reading: { mood: 'happy', trajectory: 'closing', turn: 'resolving' },
    conversationKind: 'comment_thread',
    platform: 'instagram',
    status: 'open',
    canReply: true,
    canModerateComments: true,
    replyBlockedReason: null,
    subject: 'this place saved my morning ☕',
    mentionContext: null,
    customer: customer('cus-0002', null, { isVerified: false }),
    assignedTo: null,
    unreadCount: 1,
    messageCount: 2,
    lastMessageAt: ago(37),
  },
  {
    /*
     * A mention on somebody else's post. canModerateComments is false even
     * though it is a comment thread: Instagram allows moderation only to the
     * owner of the media, and the projector left postId null.
     */
    refId: 'cnv-0003',
    reading: { mood: 'unclear', trajectory: 'in_progress', turn: 'moving' },
    conversationKind: 'comment_thread',
    platform: 'instagram',
    status: 'open',
    canReply: true,
    canModerateComments: false,
    replyBlockedReason: null,
    subject: '@brewandbloom has the best flat white in town',
    mentionContext: {
      mentionKind: 'comment_mention',
      post: { caption: 'Sunday coffee crawl', permalink: null, authorName: 'Dani L.', likeCount: null },
      parent: null,
    },
    customer: customer('cus-0003', 'Dani L.', { followerCount: 11400, isVerified: true }),
    assignedTo: null,
    unreadCount: 0,
    messageCount: 1,
    lastMessageAt: ago(92),
  },
  {
    /* The window closed. The screen must disable the box, not discover a 409. */
    refId: 'cnv-0004',
    reading: { mood: 'unhappy', trajectory: 'escalating', turn: 'struggling' },
    conversationKind: 'direct_message',
    platform: 'instagram',
    status: 'open',
    canReply: false,
    canModerateComments: false,
    replyBlockedReason: 'REPLY_WINDOW_EXPIRED',
    subject: 'Lost property — a blue scarf?',
    mentionContext: null,
    customer: customer('cus-0004', 'Tom Whitfield', {
      needsHuman: true,
      needsHumanReason: 'Asked for a refund the assistant could not promise',
      settledSince: { subject: 'Refund for the 12th', category: 'billing', at: ago(300) },
    }),
    assignedTo: { refId: 'emp-0001-aaaa', name: 'You' },
    unreadCount: 0,
    messageCount: 14,
    lastMessageAt: ago(2880),
  },
  {
    refId: 'cnv-0005',
    reading: { mood: 'happy', trajectory: 'closing', turn: 'resolving' },
    conversationKind: 'direct_message',
    platform: 'instagram',
    status: 'resolved',
    /*
     * RESOLVED, AND STILL ANSWERABLE. This shipped as
     * `canReply: false, replyBlockedReason: 'CONVERSATION_RESOLVED'`, which
     * is our own filing dressed up as a refusal from Instagram — the one
     * thing this product is not allowed to do. Marking a thread resolved
     * says we are finished with it, not that the platform has shut the door.
     * The only thing that shuts the door is the 24-hour window.
     */
    canReply: true,
    canModerateComments: false,
    replyBlockedReason: null,
    subject: 'Booking for six on Friday',
    mentionContext: null,
    customer: customer('cus-0005', 'Aisha Noor', { paused: true, resumesAt: ago(-45) }),
    assignedTo: { refId: 'emp-0002-bbbb', name: 'Sam Okafor' },
    unreadCount: 0,
    messageCount: 9,
    lastMessageAt: ago(5000),
  },
];

export const MESSAGES = {
  'cnv-0001': [
    { refId: 'msg-1a', direction: 'inbound', body: 'Hi! Do you do oat milk?', sentAt: ago(22), authorName: 'Priya Raman', deliveryStatus: null, attachments: [] },
    { refId: 'msg-1b', direction: 'outbound', body: 'We do — oat, soy and almond, no extra charge.', sentAt: ago(18), authorName: 'Assistant', deliveryStatus: 'sent', attachments: [] },
    { refId: 'msg-1c', direction: 'inbound', body: 'Amazing. Are you open on bank holidays?', sentAt: ago(4), authorName: 'Priya Raman', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0002': [
    { refId: 'msg-2a', direction: 'inbound', body: 'this place saved my morning ☕', sentAt: ago(37), authorName: null, deliveryStatus: null, attachments: [] },
  ],
  'cnv-0003': [
    { refId: 'msg-3a', direction: 'inbound', body: '@brewandbloom has the best flat white in town', sentAt: ago(92), authorName: 'Dani L.', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0004': [
    { refId: 'msg-4a', direction: 'inbound', body: 'I think I left a blue scarf on Saturday', sentAt: ago(3000), authorName: 'Tom Whitfield', deliveryStatus: null, attachments: [{ refId: 'att-1', kind: 'image', describedAs: { summary: 'A blue knitted scarf on a wooden chair', transcript: null, visibleText: null } }] },
    { refId: 'msg-4b', direction: 'outbound', body: 'Let me check with the team and come back to you.', sentAt: ago(2950), authorName: 'You', deliveryStatus: 'sent', attachments: [] },
    { refId: 'msg-4c', direction: 'inbound', body: 'All sorted, found it at home!', sentAt: ago(2880), authorName: 'Tom Whitfield', deliveryStatus: null, attachments: [] },
  ],
  'cnv-0005': [
    { refId: 'msg-5a', direction: 'inbound', body: 'Table for six on Friday?', sentAt: ago(5100), authorName: 'Aisha Noor', deliveryStatus: null, attachments: [] },
    { refId: 'msg-5b', direction: 'outbound', body: 'Booked you in for 7pm.', sentAt: ago(5000), authorName: 'Sam Okafor', deliveryStatus: 'sent', attachments: [] },
  ],
};

/** What the assistant understood, per thread. */
export const TOPICS = {
  /*
   * ══════════════════════════════════════════════════════════════════════
   *  KEYED BY INTERACTION, NOT BY THREAD
   * ══════════════════════════════════════════════════════════════════════
   *
   * These were `cnv-` only, because the two panels that read them lived on
   * the inbox and nowhere else. The question they answer — what subjects
   * did this raise, and where did each one get to — is the same question
   * about a mention or a story mention, so the keys are interaction refs
   * and `interactions.reading` serves any of them.
   *
   * MOST REFS ARE DELIBERATELY ABSENT. A praise tag with four words in it
   * raises no subject worth tracking, and inventing one for every row so
   * the table is never empty would make the table meaningless. The panel
   * prints "the reader recorded no subjects against this one", which on a
   * staff-only diagnostic is a finding rather than an empty state.
   */
  'cnv-0001': [
    { refId: 'top-1', subject: 'Milk alternatives', category: 'product_question', status: 'closed', openedAt: ago(22), closedAt: ago(18), outcome: 'answered' },
    { refId: 'top-2', subject: 'Bank holiday opening hours', category: 'opening_hours', status: 'open', openedAt: ago(4), closedAt: null, outcome: null },
  ],
  'cnv-0004': [
    { refId: 'top-3', subject: 'Refund for the 12th', category: 'billing', status: 'closed', openedAt: ago(3000), closedAt: ago(300), outcome: 'resolved_by_customer' },
    { refId: 'top-4', subject: 'Lost property', category: 'other', status: 'open', openedAt: ago(3000), closedAt: null, outcome: null },
  ],

  /* ── mentions ──────────────────────────────────────────────────────────
     The damaged-delivery pair is the case worth having: one tag raises two
     separate subjects that end at different times, under somebody else's
     post, which is exactly the shape a single category stamped on the row
     gets wrong. */
  'mnt-0009': [
    { refId: 'top-5', subject: 'Box arrived damaged', category: 'delivery', status: 'open', openedAt: ago(130), closedAt: null, outcome: null },
    { refId: 'top-6', subject: 'Asking for a replacement, not a refund', category: 'billing', status: 'open', openedAt: ago(130), closedAt: null, outcome: null },
  ],
  'mnt-0012': [
    { refId: 'top-7', subject: 'Box arrived damaged', category: 'delivery', status: 'open', openedAt: ago(118), closedAt: null, outcome: null },
  ],
  'mnt-0010': [
    { refId: 'top-8', subject: 'Are the liners sold separately', category: 'product_question', status: 'open', openedAt: ago(250), closedAt: null, outcome: null },
  ],
  'mnt-0004': [
    { refId: 'top-9', subject: 'Opening hours on the 26th', category: 'opening_hours', status: 'open', openedAt: ago(210), closedAt: null, outcome: null },
  ],
  'mnt-0003': [
    { refId: 'top-10', subject: 'Listed in a round-up', category: 'other', status: 'closed', openedAt: ago(2880), closedAt: ago(2875), outcome: 'no_action_needed' },
  ],
  'mnt-0002': [
    /* THE ONE THE READER GOT WRONG AND THEN PUT RIGHT. A gig listing for a
       band with the same name: the first pass read it as the business, and
       the outcome records that it was not. Staff need to be able to find
       these, which is most of why this band exists. */
    { refId: 'top-11', subject: 'Not about this business', category: 'other', status: 'closed', openedAt: ago(700), closedAt: ago(690), outcome: 'not_about_us' },
  ],

  /* ── story mentions ───────────────────────────────────────────────────
     A story is gone in a day, so its subject is closed by the platform
     rather than by anybody here. `outcome: 'expired_unanswered'` is the
     honest word for that and is the one staff need to be able to count. */
  'stm-0001': [
    { refId: 'top-12', subject: 'The compostable liner', category: 'product_question', status: 'closed', openedAt: ago(44), closedAt: ago(40), outcome: 'answered' },
  ],
  'stm-0007': [
    { refId: 'top-13', subject: 'Box does not fit a letterbox', category: 'delivery', status: 'open', openedAt: ago(300), closedAt: null, outcome: null },
  ],
  'stm-0008': [
    { refId: 'top-14', subject: 'Wrong tag, different business', category: 'other', status: 'closed', openedAt: ago(800), closedAt: ago(790), outcome: 'not_about_us' },
  ],

  /* ── comments under our own posts ─────────────────────────────────────
     A `cmt-` ref is an interaction like any other, and the posts panel now
     draws this band for the one a link named. Two of them, because these
     are the two shapes a comment takes that a single category on the row
     gets wrong.

     A SENTENCE THAT IS PRAISE AND A COMPLAINT AT ONCE. "lovely box but it
     does not fit my letterbox any more" is stamped `complaint` on the row,
     which is the right single word and loses half the sentence. Two
     subjects, and they end at different times: the praise closes the
     moment it is read, the box does not. */
  'cmt-1002': [
    { refId: 'top-15', subject: 'Likes the new box', category: 'praise', status: 'closed', openedAt: ago(520), closedAt: ago(520), outcome: 'no_action_needed' },
    { refId: 'top-16', subject: 'It no longer fits a letterbox', category: 'delivery', status: 'open', openedAt: ago(520), closedAt: null, outcome: null },
  ],

  /* AND A QUESTION WITH A SAFETY FLAG UNDER IT. "is the liner nut free?
     severe allergy here" is `enquiry` on the row. The allergen answer is
     the question; that somebody with a severe allergy is relying on it is
     the reason the answer cannot be a guess, and it is a subject of its
     own with its own ending. */
  'cmt-1003': [
    { refId: 'top-17', subject: 'Is the liner nut free', category: 'product_question', status: 'closed', openedAt: ago(640), closedAt: ago(600), outcome: 'answered' },
    { refId: 'top-18', subject: 'Declared a severe allergy', category: 'other', status: 'closed', openedAt: ago(640), closedAt: ago(600), outcome: 'answered' },
  ],
};

export const GOALS = {
  'cnv-0001': [
    { definitionKey: 'capture_contact', label: 'Capture a contact', status: 'satisfied', satisfiedAt: ago(18), evidence: 'Instagram handle on file' },
    { definitionKey: 'offer_booking', label: 'Offer a booking', status: 'pending', satisfiedAt: null, evidence: null },
  ],
  /*
   * A MENTION CARRIES OBJECTIVES TOO, and far fewer of them, which is the
   * honest shape rather than a gap in the fixtures. A thread is a
   * conversation the assistant is steering; a tag under somebody else's
   * post is one sentence it can do almost nothing with. Two goals on a
   * thread and one on a mention, often unsatisfied, is what this actually
   * looks like — and the panel saying "no objectives were carried here" on
   * most of them is the most common true answer, not an empty state.
   */
  'mnt-0009': [
    { definitionKey: 'recover_order', label: 'Get the order put right', status: 'pending', satisfiedAt: null, evidence: null },
    { definitionKey: 'take_public_heat', label: 'Move it out of the comments', status: 'pending', satisfiedAt: null, evidence: null },
  ],
  'mnt-0010': [
    { definitionKey: 'answer_question', label: 'Answer what was asked', status: 'pending', satisfiedAt: null, evidence: 'Ops confirmed liners are not sold separately; nobody has said so yet' },
  ],
  'mnt-0003': [
    { definitionKey: 'flag_opportunity', label: 'Flag it as worth money', status: 'satisfied', satisfiedAt: ago(2875), evidence: '2.1M following, favourable, unprompted' },
  ],
  'stm-0001': [
    { definitionKey: 'flag_opportunity', label: 'Flag it as worth money', status: 'satisfied', satisfiedAt: ago(40), evidence: '184k following, posts about this account most weeks' },
  ],

  /* ── comments under our own posts ─────────────────────────────────────
     A comment carries fewer objectives than a thread and more than a tag,
     which is what these two show. The nut-free question had one and it was
     met — Jo answered it, and the evidence is the reply, not the fact that
     a reply exists. The wholesale enquiry has one and it is still open,
     because a comment is the wrong place to take an order and moving it
     somewhere it can be taken has not happened. */
  'cmt-1003': [
    { definitionKey: 'answer_allergen', label: 'Answer the allergen question definitively', status: 'satisfied', satisfiedAt: ago(600), evidence: 'Jo Mara confirmed the liner is nut free' },
  ],
  'cmt-3003': [
    { definitionKey: 'move_to_channel', label: 'Move a wholesale enquiry somewhere it can be taken', status: 'pending', satisfiedAt: null, evidence: null },
  ],
};

/* --- team ----------------------------------------------------------------- */

export const EMPLOYEES = [
  { refId: 'emp-0001-aaaa', name: 'Alex Mehta', email: 'a@a.com', status: 'active', roles: ['Owner'], lastActiveAt: ago(1) },
  { refId: 'emp-0002-bbbb', name: 'Sam Okafor', email: 'sam@brewandbloom.test', status: 'active', roles: ['Agent'], lastActiveAt: ago(55) },
  /* ACTIVE, because Jo answers threads throughout these fixtures — assigned
   * to conversations, named on replies, and carrying a week of resolved work.
   * Left as 'invited' this read as nine threads stranded on somebody who had
   * never signed in, which the Workload screen correctly reported and which
   * was never true. The invited state is covered by Chris instead. */
  { refId: 'emp-0003-cccc', name: 'Jo Mara', email: 'jo@brewandbloom.test', status: 'active', roles: ['Agent'], lastActiveAt: ago(120) },
  { refId: 'emp-0004-dddd', name: 'Chris Bell', email: 'chris@brewandbloom.test', status: 'disabled', roles: [], lastActiveAt: ago(40000) },
];

export const ROLES = [
  { refId: 'rol-0001', name: 'Owner', description: 'Everything', isSystem: true, employeeCount: 1, permissions: ALL_CODES },
  { refId: 'rol-0002', name: 'Agent', description: 'Reads and replies, changes nothing else', isSystem: false, employeeCount: 2, permissions: ['conversations.view', 'conversations.reply', 'conversations.assign', 'replies.view'] },
  {
    /* Read-without-write: the case the feature gate could not express. */
    refId: 'rol-0003', name: 'Analyst', description: 'Sees everything, touches nothing', isSystem: false, employeeCount: 0,
    permissions: ['conversations.view', 'replies.view'],
  },
];

/* --- entitlements --------------------------------------------------------- */

export const FEATURES = [
  { key: 'inbox', name: 'Inbox', enabled: true, requestable: false, description: 'Conversations from connected channels' },
  { key: 'assistant', name: 'Assistant', enabled: true, requestable: false, description: 'Drafted and automatic replies' },
  { key: 'understanding', name: 'Understanding', enabled: true, requestable: false, description: 'Topics, goals and what was understood' },
  { key: 'media_analysis', name: 'Media analysis', enabled: true, requestable: false, description: 'Descriptions of images and video' },
  /*
   * THE PASS'S THREE SWITCHES, WHICH WERE MISSING.
   *
   * `PRODUCTS['the-pass'].features` has always named these, and nothing
   * in this list did — so `live()` found an unknown key, called the product
   * not switched on, and billing put an amber banner at the top of the page
   * reading "The Pass is on your bill but not fully switched on" directly
   * above a row reading "Free, always". Wrong on both halves at once, on a
   * billing page, which is the page where being wrong costs most.
   *
   * It is switched on: Team, Roles and the Activity log all work, and a
   * business is using them. The catalogue simply never said so.
   */
  /*
   * PARTNERSHIPS IS AN ENTITLEMENT, NOT A SCREEN EVERY BUSINESS CARRIES.
   *
   * Inbound collaboration offers are a real workload for a brand people want
   * to be seen with, and nothing at all for most others. A nav slot that is
   * permanently empty teaches somebody that part of the product is dead, and
   * they stop looking at the group it sits in. `requestable` so a business
   * that starts getting offers can ask for it rather than discovering it
   * does not exist.
   */
  { key: 'partnerships', name: 'Partnerships', enabled: true, requestable: true, description: 'Inbound collaboration and wholesale offers, tracked by value' },
  { key: 'employees', name: 'Colleagues', enabled: true, requestable: false, description: 'More than one person, each with their own sign-in' },
  { key: 'roles', name: 'Roles', enabled: true, requestable: false, description: 'What each colleague is allowed to do' },
  { key: 'audit', name: 'Activity log', enabled: true, requestable: false, description: 'Who did what, append-only' },
  /*
   * SAVED REPLIES IS AN ENTITLEMENT OF ITS OWN, not a corner of the inbox.
   *
   * It is the thing a business with one person answering everything does not
   * need and a business with six people answering everything cannot work
   * without — the same split that made `employees` a feature. Gating it
   * separately also means it can be switched off for a tenant whose outbound
   * wording is contractually fixed, which is a real case in regulated
   * trades and not one you can express with a permission.
   */
  { key: 'saved_replies', name: 'Saved replies', enabled: true, requestable: false, description: 'Answers written once, used by the whole team' },
];

/**
 * What a business BUYS, as opposed to what the server switches on.
 *
 * FEATURES ARE AN IMPLEMENTATION DETAIL AND BELONG BEHIND THIS. "Inbox,
 * Assistant, Understanding, Media analysis — enabled, enabled, enabled,
 * enabled" is a list of switches somebody else threw; nobody bought four
 * things, they bought the Eye. Showing the switches invites the question
 * "can I turn Understanding off then?", which is not a question we sell an
 * answer to.
 *
 * `features` is what a product NEEDS, so status is derived rather than stored
 * twice: a product is live when the business holds all of them, and partial
 * is a real state worth naming — it is what a half-finished provisioning run
 * looks like, and it should surface here rather than as a screen that is
 * mysteriously empty.
 *
 * The ones with no features are not sold yet. They are listed because what is
 * coming is part of what somebody is buying into, and a roadmap with no dates
 * on it promises nothing it cannot keep.
 */
export const PRODUCTS = [
  {
    key: 'the-eye',
    name: 'The Eye',
    line: 'Look past the interaction, into the feeling underneath it.',
    features: ['inbox', 'assistant', 'understanding', 'media_analysis'],
    since: '2026-09-01',
  },
  /**
   * THE PASS — free, and free on purpose.
   *
   * Three reasons it is given away rather than sold, in the order they
   * matter commercially:
   *
   *   1. It costs us nothing. It is not a module bolted on; it is how the
   *      product is built. Charging for it would be charging for our own
   *      architecture.
   *   2. It removes the objection that stops the sale. The reason a brand
   *      will not connect its Instagram is that the platform's only grant is
   *      the WHOLE ACCOUNT: letting somebody answer a DM also lets them
   *      post, delete, read everything and change the bio. "DMs only" is not
   *      a policy brands forgot to set, it is a sentence Instagram cannot
   *      express. Answering that for free is cheaper than answering it in a
   *      procurement call.
   *   3. Everybody else charges per seat — the market runs roughly $79 to
   *      $399 a seat a month — so brands ration access and the people who
   *      most need to see a thread are the ones not given a login. We charge
   *      for the reading, not the readers. Add the whole marketing team.
   */
  {
    key: 'the-pass',
    name: 'The Pass',
    line: 'A pass per surface. Answer the DMs without being able to post.',
    features: ['employees', 'roles', 'audit'],
    since: '2026-09-01',
    /*
     * `free` IS READ; `freeLine` WAS NOT, AND IS GONE.
     *
     * The flag has a job: the billing page decides the words "Free" and the
     * badge "Everyone, always" from it, rather than from the amount being
     * nought, so a waived cycle on a paid product cannot make this product
     * promise the customer something in writing.
     *
     * The sentence it used to carry — "Free for everyone, always. Not a
     * trial, not a tier." — nothing ever drew. The badge says it in two
     * words, and denies both fears while it is at it: a trial is not
     * "always" and a tier is not "everyone". A field no screen renders is
     * not harmless in a fixture: this file is the shape the API has to
     * return, so an unread field is a requirement nobody needs.
     */
    free: true,
  },
  { key: 'crm', name: 'CRM', line: 'The customer, kept — not just the conversation they are in.', features: null, since: null },
  { key: 'helpdesk', name: 'Helpdesk', line: 'Tickets for the things a conversation turns into.', features: null, since: null },
  { key: 'interactions', name: 'Interactions', line: 'Everything said about you, not only what was said to you.', features: null, since: null },
  { key: 'retention', name: 'Retention', line: 'Keeping the people you have already earned.', features: null, since: null },
];

/* --- billing -------------------------------------------------------------- */

/*
 * EVERY AMOUNT HERE IS A FIXTURE, not a price list. Real prices live with
 * whoever signs the contract; this screen exists to prove the shape a billing
 * API has to return — a per-product line, a cycle, a next charge, a masked
 * instrument and a history that reconciles with it.
 *
 * The product lines are keyed by PRODUCTS.key rather than repeating a name,
 * so a product renamed in one place cannot be billed under another.
 */
export const BILLING = {
  currency: 'GBP',
  cycle: 'monthly',
  /* The subscription's own clock, not the calendar month: a business that
   * started mid-month is charged on the day it started. */
  startedOn: '2026-09-01',
  nextInvoiceOn: '2027-01-01',
  lines: [
    { productKey: 'the-eye', unit: 'per month', amount: 249, quantity: 1 },
    /* Billed at zero rather than hidden. A line that says £0 is a promise
     * somebody can hold us to next year; a product left off the invoice is a
     * product that can quietly start costing money. */
    { productKey: 'the-pass', unit: 'free, always', amount: 0, quantity: 1 },
  ],
  /* Usage that is billed but is not a product: named so it cannot be mistaken
   * for one on the screen. */
  extras: [
    { key: 'channels', label: 'Connected channels', detail: 'First two included', amount: 0 },
  ],
  paymentMethod: {
    kind: 'card',
    brand: 'Visa',
    /* Last four only. The rest never reaches this service, let alone a
     * browser. */
    last4: '4242',
    expiryMonth: 11,
    expiryYear: 2029,
  },
  contact: {
    name: 'Alex Mehta',
    email: 'a@a.com',
    company: 'Brew & Bloom Ltd',
    address: ['14 Fenner Road', 'Bristol', 'BS1 4XY', 'United Kingdom'],
    taxId: 'GB 412 7789 02',
  },
};

/*
 * NOT ON A SCREEN YET. The invoice list is a "coming soon" card in the
 * portal, so this is here as the shape the billing API has to return rather
 * than as something being rendered — a period, an issue date, an amount and
 * a state that reconciles with the lines above it.
 */
export const INVOICES = [
  { refId: 'inv-0004', number: 'WH-2026-0004', periodFrom: '2026-12-01', periodTo: '2026-12-31', issuedOn: '2026-12-01', amount: 249, status: 'paid', paidOn: '2026-12-01' },
  { refId: 'inv-0003', number: 'WH-2026-0003', periodFrom: '2026-11-01', periodTo: '2026-11-30', issuedOn: '2026-11-01', amount: 249, status: 'paid', paidOn: '2026-11-02' },
  { refId: 'inv-0002', number: 'WH-2026-0002', periodFrom: '2026-10-01', periodTo: '2026-10-31', issuedOn: '2026-10-01', amount: 249, status: 'paid', paidOn: '2026-10-01' },
  { refId: 'inv-0001', number: 'WH-2026-0001', periodFrom: '2026-09-01', periodTo: '2026-09-30', issuedOn: '2026-09-01', amount: 249, status: 'paid', paidOn: '2026-09-03' },
];

/* --- channels ------------------------------------------------------------- */

/*
 * ONLY WHAT IS DELIVERED, NOT WHAT IS MODELLED.
 *
 * `Platform` in the backend enum carries facebook, whatsapp, youtube and
 * zendesk, and the schema would hold any of them today. None of them have a
 * webhook, a projector or a lane, so none of them belong on a screen with a
 * Connect button next to them. A setup screen that offers a surface nothing
 * downstream handles is a promise the product cannot keep, and the person it
 * disappoints is the one who just finished buying.
 */
export const PROVIDERS = [
  { key: 'meta', name: 'Meta', platforms: ['instagram'], available: true },
];

/*
 * `disconnectRequestedAt`/`offboardsAt` are the whole of the disconnect
 * design: nothing is torn down the moment somebody clicks. A channel is the
 * only way messages reach this business, and an accidental disconnect is
 * silent — no error, just a dead inbox. The 24 hours are there to be
 * cancelled in.
 */
export const CHANNELS = [
  /*
   * EXPIRING IN TEN DAYS, AND THAT NUMBER IS LOAD-BEARING.
   *
   * It used to be forty days out, while the first screen of the product
   * carried a non-dismissible red banner saying the token had expired and
   * nothing was arriving. Two screens, one account, opposite facts — and the
   * banner was the first thing anybody saw.
   *
   * Ten days is the honest version of what that banner was trying to show.
   * It is inside the fortnight that `connections.js` already warns on, so
   * the notice, the warning and the table now say the same thing; a
   * long-lived Instagram token really does lapse on a clock like this; and
   * an expiry is the rare alert that is genuinely urgent and genuinely
   * theirs to fix. Nothing here is our own limitation wearing a red badge.
   */
  { refId: 'chn-0001', platform: 'instagram', handle: '@brewandbloom', status: 'connected', connectedAt: ago(20000), tokenExpiresAt: ago(-60 * 24 * 10), scopes: ['instagram_manage_messages', 'instagram_manage_comments'], disconnectRequestedAt: null, offboardsAt: null, pausedAt: null },
];

/* --- the platform console ------------------------------------------------- */

/*
 * `enterprises` AND `failedCalls` ARE NOT READ FROM HERE. The endpoint
 * counts them off `PLATFORM_ENTERPRISES` and `MODEL_HEALTH`, because both
 * are things this console can change and a stored copy goes stale the
 * moment somebody suspends a business. They are left in place as the
 * shape the real endpoint returns; the three below it are the only values
 * this object actually supplies.
 */
export const PLATFORM_OVERVIEW = {
  enterprises: { total: 3, active: 2, suspended: 1 },
  conversationsToday: 182,
  repliesToday: 96,
  assistantDrafts: 61,
  failedCalls: 2,
};

export const PLATFORM_ENTERPRISES = [
  { refId: 'ent-0001-aaaa', name: 'Brew & Bloom', slug: 'brew-and-bloom', status: 'active', employeeCount: 4, channelCount: 2, createdAt: ago(60000), features: ['inbox', 'assistant', 'understanding', 'media_analysis'] },
  { refId: 'ent-0002-bbbb', name: 'Northside Dental', slug: 'northside-dental', status: 'active', employeeCount: 9, channelCount: 1, createdAt: ago(42000), features: ['inbox', 'understanding'] },
  { refId: 'ent-0003-cccc', name: 'Kite Surf Co', slug: 'kite-surf-co', status: 'suspended', employeeCount: 2, channelCount: 0, createdAt: ago(21000), features: ['inbox'] },
];

export const STAFF = [
  { refId: 'stf-0001', name: 'Platform Admin', email: 'staff@a.com', status: 'active', roles: ['Platform admin'], lastActiveAt: ago(3) },
  { refId: 'stf-0002', name: 'Rhea Kapoor', email: 'rhea@wouchh.test', status: 'active', roles: ['Support'], lastActiveAt: ago(400) },
];

export const STAFF_ROLES = [
  { refId: 'srl-0001', name: 'Platform admin', description: 'Every platform surface' },
  { refId: 'srl-0002', name: 'Support', description: 'Read a tenant, change nothing' },
];

/**
 * AI credentials, as AiCredentialView returns them: a four-character hint and
 * never a secret. `inUseBy` is why rotation is an update in place.
 */
export const AI_CREDENTIALS = [
  { refId: 'aic-0001', name: 'Gemini — shared pool', provider: 'gemini', model: 'gemini-2.5-flash', hint: '4f2a', status: 'active', inUseBy: 1, createdAt: ago(30000) },
  { refId: 'aic-0002', name: 'Gemini — Northside', provider: 'gemini', model: null, hint: '9c71', status: 'active', inUseBy: 1, createdAt: ago(12000) },
  { refId: 'aic-0003', name: 'OpenAI — trial (expired)', provider: 'openai', model: 'gpt-4o-mini', hint: '0b38', status: 'disabled', inUseBy: 1, createdAt: ago(80000) },
];

export const AI_PROVIDERS = [
  { id: 'gemini', name: 'Gemini', models: ['gemini-2.5-flash', 'gemini-2.5-pro'] },
  { id: 'openai', name: 'OpenAI', models: ['gpt-4o-mini', 'gpt-4o'] },
];

/**
 * Per-business AI settings, keyed by enterprise refId.
 *
 * Kite Surf Co points at a credential that has since been disabled —
 * `chosenKeyUnavailable`. The business is silently running on the platform
 * default, and this flag is the only way anyone finds out.
 */
export const AI_SETTINGS = {
  'ent-0001-aaaa': { credentialRefId: 'aic-0001', credentialName: 'Gemini — shared pool', provider: 'gemini', model: null, effectiveModel: 'gemini-2.5-flash', chosenKeyUnavailable: false, updatedAt: ago(5000), updatedBy: 'Platform Admin (staff)' },
  'ent-0002-bbbb': { credentialRefId: 'aic-0002', credentialName: 'Gemini — Northside', provider: 'gemini', model: 'gemini-2.5-pro', effectiveModel: 'gemini-2.5-pro', chosenKeyUnavailable: false, updatedAt: ago(900), updatedBy: 'Rhea Kapoor (staff)' },
  'ent-0003-cccc': { credentialRefId: 'aic-0003', credentialName: 'OpenAI — trial (expired)', provider: 'openai', model: null, effectiveModel: null, chosenKeyUnavailable: true, updatedAt: ago(40000), updatedBy: 'Platform Admin (staff)' },
};

export const CHAT_SETTINGS = {
  provider: 'gemini',
  model: 'gemini-2.5-flash',
  temperature: 0.4,
  maxOutputTokens: 800,
  keyHint: '1d90',
  updatedAt: ago(7000),
};

/*
 * THREE ROWS FOR THREE OF THE FOUR STATES, which is what this table is for.
 *
 * `modelState` in the console reads the SHARE of calls that failed, not the
 * count — so these have to differ in their shares and not only in their
 * totals, or the fixture proves nothing the old `failures > 0` rule did not
 * already prove.
 *
 *   flash    2 of 311   0.6%  healthy   — a Tuesday, and it has failures
 *   pro      4 of 96    4.2%  degraded  — above normal, nothing is down
 *   4o-mini  0 of 0           idle      — untested, which is not healthy
 *
 * `failing` (a tenth or more) is deliberately NOT here. The console's story
 * is a calm platform with a wobble on it, and the notice bar says so in
 * words — "nothing is down, but the error rate is above where it normally
 * sits". A fixture row in the red band would make that notice a lie on its
 * own screen. The red branch is in the backlog to be read on a real
 * platform instead.
 */
export const MODEL_HEALTH = [
  { provider: 'gemini', model: 'gemini-2.5-flash', callsLastHour: 311, failures: 2, p50Ms: 740, p95Ms: 2180, lastFailureAt: ago(26) },
  { provider: 'gemini', model: 'gemini-2.5-pro', callsLastHour: 96, failures: 4, p50Ms: 1310, p95Ms: 4900, lastFailureAt: ago(9) },
  { provider: 'openai', model: 'gpt-4o-mini', callsLastHour: 0, failures: 0, p50Ms: null, p95Ms: null, lastFailureAt: null },
];

export const RATE_LIMITS = [
  { platform: 'instagram', bucket: 'messages', used: 184, limit: 1000, resetsAt: ago(-38) },
  { platform: 'instagram', bucket: 'comments', used: 902, limit: 1000, resetsAt: ago(-12) },
];

/** The enterprise-scoped observability screen: what the assistant actually ran. */
export const AI_CALLS = [
  { refId: 'aic-call-1', purpose: 'reply_draft', provider: 'gemini', model: 'gemini-2.5-flash', status: 'done', promptTokens: 2104, completionTokens: 88, latencyMs: 820, conversationRefId: 'cnv-0001', createdAt: ago(18) },
  { refId: 'aic-call-2', purpose: 'turn_analysis', provider: 'gemini', model: 'gemini-2.5-flash', status: 'done', promptTokens: 1870, completionTokens: 142, latencyMs: 1130, conversationRefId: 'cnv-0001', createdAt: ago(19) },
  { refId: 'aic-call-3', purpose: 'media_analysis', provider: 'gemini', model: 'gemini-2.5-flash', status: 'failed', promptTokens: 0, completionTokens: 0, latencyMs: 30000, conversationRefId: 'cnv-0004', createdAt: ago(2990) },
];
