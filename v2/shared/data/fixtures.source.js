/**
 * The repository, answered from fixtures.
 *
 * Every method returns what the API returns — a `{ data, meta }` envelope's
 * `data` for a single thing, and `{ items, pagination }` for a list — after a
 * small delay, because a screen that never sees a pending state is a screen
 * whose loading and empty cases are untested until the day they are real.
 *
 * Writes mutate the in-memory copy so a flow can be walked end to end
 * (change a setting, see it on the next screen). Nothing persists past a
 * reload, which is correct: a prototype that remembers is a prototype people
 * start to trust.
 */

import * as F from './fixtures.js';
import { CONFIG } from '../config.js';
import { narrow } from '../asrole.js';

const LATENCY_MS = 180;
const PAGE = 20;
const OFFBOARD_WINDOW_MS = CONFIG.channelOffboardHours * 60 * 60 * 1000;
const MIN_PASSWORD = CONFIG.minPasswordLength;
/* Past a dozen rules nobody reads any of them, which is the failure mode
 * every alerting product dies of. Bounded here rather than in the UI so the
 * API tells the same story. */
const ALERT_RULE_LIMIT = 12;
const MAX_ADDRESS_LINES = 6;
const MAX_TERM = 60;
const MAX_BULK = 200;

/** One conversation, from whichever list holds it. */
const findConversation = (refId) =>
  state.conversations.find((c) => c.refId === refId)
  ?? state.eyeConversations.find((c) => c.refId === refId)
  ?? null;

/*
 * Inbox sorts. `waiting` is oldest-first on purpose — the only list where
 * ascending is the useful direction, because the thing that has waited
 * longest is the thing most likely to have been forgotten.
 */
const INBOX_SORTS = {
  reach: (a, b) => (b.customer?.followerCount ?? 0) - (a.customer?.followerCount ?? 0),
  /*
   * SOONEST TO BE UNANSWERABLE FIRST, and the ones already past it last
   * rather than first — a closed window is a loss to review, not work to do,
   * and putting it at the top of a queue wastes the hour somebody has.
   */
  window: (a, b) => {
    const rank = (c) => (c.window?.state === 'closed' ? 2 : c.window?.applies ? 0 : 1);
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    return (a.window?.hoursLeft ?? Infinity) - (b.window?.hoursLeft ?? Infinity);
  },
  newest: (a, b) => new Date(b.lastMessageAt ?? 0) - new Date(a.lastMessageAt ?? 0),
  waiting: (a, b) => new Date(a.waitingSince ?? a.lastMessageAt ?? 0) - new Date(b.waitingSince ?? b.lastMessageAt ?? 0),
};

/** How far above its own baseline a signal is running. */
const lift = (signal) => (signal.previous > 0 ? signal.count / signal.previous : signal.count);

/** The week's moods added up, for the brief's one bar. */
const totalMood = () =>
  F.MOOD_BY_DAY.reduce(
    (sum, day) => ({
      happy: sum.happy + day.happy,
      neutral: sum.neutral + day.neutral,
      unhappy: sum.unhappy + day.unhappy,
      unclear: sum.unclear + day.unclear,
    }),
    { happy: 0, neutral: 0, unhappy: 0, unclear: 0 },
  );

/*
 * The sorts a list offers, in one place. `reach` leads because it is the
 * product's argument: a sample ordered by time buries the account whose
 * opinion travels furthest under forty people saying good morning.
 */
/**
 * The window, summarised.
 *
 * Recomputed on every call rather than read off a stored field, because the
 * only thing that changes it is the clock. A cached "closing soon" is wrong
 * within the hour and wrong in the direction that loses somebody a reply.
 */
function windowSummary() {
  const rows = state.eyeConversations.map((c) => ({ c, w: F.windowFor(c) }));
  const closing = rows.filter((r) => r.w.state === 'closing');
  const closed = rows.filter((r) => r.w.state === 'closed');
  const reach = (list) => list.reduce((sum, r) => sum + (r.c.customer?.followerCount ?? 0), 0);
  return {
    closingCount: closing.length,
    closingReach: reach(closing),
    /* The soonest one, because "2 closing" is a fact and "2.2M, soonest in
     * two hours" is a decision. */
    soonestHours: closing.length ? Math.min(...closing.map((r) => r.w.hoursLeft)) : null,
    closedCount: closed.length,
    closedReach: reach(closed),
    dmHours: F.WINDOW.dmHours,
  };
}

/**
 * Who is actually waiting on us, and for how long.
 *
 * THIS IS THE SERVICE CLOCK, AND IT IS NOT META'S CLOCK. The 24-hour API
 * window is a limit on what WE may send; it is ours, not the customer's, and
 * a product that leads with it is showing somebody our plumbing and calling
 * it their deadline. A person who messaged a brand two days ago has been
 * waiting two days whatever any API permits, and that is the fact worth the
 * top of a screen.
 *
 * `overdue` is a day without an answer. Not a platform rule — the point most
 * people stop expecting one.
 */
function waitingSummary() {
  const rows = state.eyeConversations.filter(
    (c) => c.status === 'open' && (c.waitingSince || c.lastMessageAt));
  const hoursWaiting = (c) =>
    (Date.now() - new Date(c.waitingSince ?? c.lastMessageAt).getTime()) / 3600000;
  const reach = (list) => list.reduce((sum, c) => sum + (c.customer?.followerCount ?? 0), 0);
  const overdue = rows.filter((c) => hoursWaiting(c) >= CONFIG.service.overdueHours);
  return {
    count: rows.length,
    reach: reach(rows),
    longestHours: rows.length ? Math.max(...rows.map(hoursWaiting)) : null,
    overdueCount: overdue.length,
    overdueReach: reach(overdue),
    overdueHours: CONFIG.service.overdueHours,
    expectWithinHour: CONFIG.service.expectWithinHourShare,
  };
}

/** Threads with nobody's name on them — not unanswered, UNOWNED. */
function unowned() {
  const rows = state.eyeConversations.filter(
    (c) => !c.assignedTo && c.status === 'open' && c.lane !== 'praise' && c.lane !== 'abuse');
  return {
    count: rows.length,
    reach: rows.reduce((sum, c) => sum + (c.customer?.followerCount ?? 0), 0),
  };
}

/**
 * Write a line to the audit log.
 *
 * `asBrand` defaults to false and must be asked for, because the rows where
 * somebody spoke to the outside world in the brand's voice are a different
 * class of event from somebody reading a page, and conflating them makes the
 * log useless to the only people who ever need it.
 */
function recordAudit(what, target, { asBrand = false, detail = null } = {}) {
  state.audit.unshift({
    refId: `aud-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    who: F.ME.enterprise.person.name,
    what, target: target ?? null, asBrand, detail,
  });
}

/**
 * ONE DEFINITION OF OPEN, in one place.
 *
 * The rule itself is unchanged — a deal is open until it is agreed or
 * declined — but it used to be written out longhand everywhere it was
 * needed, including once in a screen. The number it produces is the one the
 * Today tile puts in front of an owner and the one somebody takes into a
 * meeting; a definition spelled out in four files eventually disagrees with
 * itself in one of them, and the pipeline total goes quietly wrong.
 */
const isOpen = (p) => p.stage !== 'agreed' && p.stage !== 'declined';

function pipelineTotals() {
  const open = state.partnerships.filter(isOpen);
  const value = (rows) => rows.reduce((sum, p) => sum + (p.value ?? 0), 0);
  return {
    stages: F.PIPELINE.map((stage) => ({
      ...stage,
      count: state.partnerships.filter((p) => p.stage === stage.key).length,
      value: value(state.partnerships.filter((p) => p.stage === stage.key)),
    })),
    openCount: open.length,
    openValue: value(open),
    /* How much of the open total we inferred rather than were told. The
     * screen used to work this out itself, which meant the rule for "open"
     * lived in a view as well as here. */
    openEstimatedCount: open.filter((p) => p.valueEstimated).length,
    agreedValue: value(state.partnerships.filter((p) => p.stage === 'agreed')),
    /* An offer nobody took is the offer that goes cold — but only while it
     * is still live. A closed one needs no owner. */
    unowned: state.partnerships.filter((p) => !p.owner && isOpen(p)).length,
    currency: CONFIG.currency,
  };
}

/**
 * The four numbers at the top of Today.
 *
 * EVERY ONE OF THEM IS A DECISION, NOT A WORKLOAD. "28 threads need a person"
 * was the first draft and it was dead weight: it restates what the inbox
 * already says and asks nobody for anything. A number earns the top of this
 * screen only if somebody would do something different for having read it —
 * a deadline, an owner missing, money sitting still, or a question going
 * unanswered at scale.
 */
function headline() {
  const windows = windowSummary();
  const waiting = waitingSummary();
  const own = unowned();
  const pipeline = pipelineTotals();
  /*
   * MAY BE NOTHING, AND NOTHING IS A REAL ANSWER.
   *
   * This read `[0]` straight into a property access, so an enterprise with
   * no repeated unanswered question threw a TypeError before the brief was
   * built — which is to say the first screen of the product crashed for
   * every brand-new account, the one population guaranteed to have no
   * history. The four tiles are fixed, so the tile stays; what varies is
   * whether it has a question to name.
   */
  const topQuestion = [...F.UNANSWERED].sort((a, b) => b.count - a.count)[0] ?? null;
  return {
    waiting,
    /*
     * Still returned, and still used — but on the thread, as an operational
     * note about where a reply can be sent from. It is not a headline.
     */
    windows,
    unowned: own,
    pipelineValue: pipeline.openValue,
    pipelineCount: pipeline.openCount,
    currency: CONFIG.currency,
    topQuestion: topQuestion
      ? { key: topQuestion.key, label: topQuestion.label, count: topQuestion.count, reach: topQuestion.reach }
      : { key: null, label: null, count: 0, reach: 0 },
    reachAtStake: F.VOLUME.reachAtStake,
    longestWaitHours: F.VOLUME.longestWaitHours,
    rising: F.SIGNALS.filter((signal) => signal.count > signal.previous * 1.5).length,
    handled: F.VOLUME.handled,
  };
}

const SORTS = {
  reach: (a, b) => (b.followerCount ?? 0) - (a.followerCount ?? 0),
  recent: (a, b) => new Date(b.lastSeenAt ?? 0) - new Date(a.lastSeenAt ?? 0),
  unanswered: (a, b) => (b.unanswered ?? 0) - (a.unanswered ?? 0),
  conversations: (a, b) => (b.conversationCount ?? 0) - (a.conversationCount ?? 0),
};

const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
const clone = (value) => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

/**
 * Paginates in memory the way the API paginates in SQL: an opaque cursor, a
 * bounded page, and `hasMore` decided by the server rather than inferred by the
 * client from a short page.
 */
function page(items, cursor, limit = PAGE) {
  const start = cursor ? Number.parseInt(cursor, 10) || 0 : 0;
  const slice = items.slice(start, start + limit);
  const next = start + limit;
  return {
    items: clone(slice),
    pagination: {
      limit,
      nextCursor: next < items.length ? String(next) : null,
      hasMore: next < items.length,
    },
  };
}

/** Mirrors the API's error envelope closely enough that screens handle both. */
class FixtureError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const notFound = (what) => new FixtureError(`${what}_NOT_FOUND`, `No ${what.toLowerCase().replace(/_/g, ' ')} with that reference.`, 404);

/* Challenges and selection tokens the server would be holding. */
const pending = new Map();
let signedInAsStaff = false;

const isEmail = (value) => typeof value === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim());

const slugify = (name) =>
  name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);

/** Masked the way the API masks it: enough to recognise, useless to harvest. */
function mask(destination) {
  const value = String(destination || '');
  if (value.includes('@')) {
    const [name, domain] = value.split('@');
    return `${name.slice(0, 1)}${'*'.repeat(Math.max(1, name.length - 1))}@${domain}`;
  }
  return `${'*'.repeat(Math.max(0, value.length - 3))}${value.slice(-3)}`;
}

function employmentsOf(account) {
  return account.enterpriseRefIds.map((refId) => {
    const enterprise = F.ENTERPRISES.find((e) => e.refId === refId);
    return {
      enterpriseRefId: refId,
      name: enterprise.name,
      slug: enterprise.slug,
      employeeKind: 'owner',
    };
  });
}

/**
 * The `authenticated` outcome, plus the actor a client would then read from
 * /auth/me. Returned together here only to save the prototype a round trip —
 * the HTTP source will make the second call for real.
 */
function authenticated(account, enterpriseRefId) {
  signedInAsStaff = Boolean(account.staff);
  const enterprise = F.ENTERPRISES.find((e) => e.refId === enterpriseRefId) ?? null;
  const me = clone(
    account.staff ? (enterprise ? F.ME.staffInEnterprise : F.ME.staff) : F.ME.enterprise,
  );
  me.enterprise = clone(enterprise);
  return {
    outcome: 'authenticated',
    accessToken: 'fixture-access-token',
    expiresInSeconds: 900,
    enterprise: enterprise
      ? { enterpriseRefId: enterprise.refId, name: enterprise.name, slug: enterprise.slug, employeeKind: 'owner' }
      : null,
    me,
  };
}

/* Mutable copies, so writes in one screen are visible in the next. */
const state = {
  conversations: clone(F.CONVERSATIONS),
  employees: clone(F.EMPLOYEES),
  roles: clone(F.ROLES),
  features: clone(F.FEATURES),
  channels: clone(F.CHANNELS),
  credentials: clone(F.AI_CREDENTIALS),
  aiSettings: clone(F.AI_SETTINGS),
  platformEnterprises: clone(F.PLATFORM_ENTERPRISES),
  messages: clone({ ...F.MESSAGES, ...F.EYE_MESSAGES }),
  onboardingRequests: clone(F.ONBOARDING_REQUESTS),
  enquiries: clone(F.ENQUIRIES),
  demoRequests: clone(F.DEMO_REQUESTS),
  invoices: clone(F.INVOICES),
  watchlist: clone(F.WATCHLIST),
  eyeConversations: clone(F.EYE_CONVERSATIONS),
  audience: clone(F.AUDIENCE),
  billing: clone(F.BILLING),
  responses: clone(F.RESPONSES),
  partnerships: clone(F.PARTNERSHIPS),
  alertRules: clone(F.ALERT_RULES),
  savedReplies: clone(F.SAVED_REPLIES),
  audit: clone(F.AUDIT),
  moderationLog: clone(F.MODERATION_LOG),
  settings: clone(F.BUSINESS_SETTINGS),
};

export const source = {
  kind: 'fixtures',

  /* --- auth ------------------------------------------------------------- */

  auth: {
    /**
     * /auth/login: email OR mobile, plus a password. Three outcomes, returned
     * as a discriminated union — the caller branches on `outcome` and can
     * never misread one shape for another.
     *
     * The failure is deliberately identical for an unknown address and a wrong
     * password. Telling them apart is an account-enumeration oracle, and the
     * API gives one answer for both.
     */
    async login({ email, mobile, password }) {
      await wait();
      if (!email && !mobile) {
        throw new FixtureError('VALIDATION_FAILED', 'Send exactly one of email or mobile.', 422);
      }
      if (email && mobile) {
        throw new FixtureError('VALIDATION_FAILED', 'Send exactly one of email or mobile, not both.', 422);
      }
      if (!password) throw new FixtureError('VALIDATION_FAILED', 'A password is required.', 422);

      const account = F.ACCOUNTS.find((a) => a.email === String(email || '').toLowerCase());
      if (!account || account.password !== password) {
        throw new FixtureError('AUTH_INVALID_CREDENTIALS', 'That email and password do not match.', 401);
      }

      if (account.outcome === 'verification_required') {
        pending.set('ver-0001', account);
        return {
          outcome: 'verification_required',
          verificationRefId: 'ver-0001',
          deliveryChannel: 'email',
          maskedDestination: mask(account.email),
          expiresInSeconds: 600,
        };
      }

      if (account.outcome === 'enterprise_selection_required') {
        pending.set('sel-0001', account);
        return {
          outcome: 'enterprise_selection_required',
          selectionToken: 'sel-0001',
          enterprises: employmentsOf(account),
        };
      }

      return authenticated(account, account.enterpriseRefIds[0] ?? null);
    },

    /** /auth/verify — a spent challenge, then whichever outcome follows it. */
    async verify({ verificationRefId, code }) {
      await wait();
      const account = pending.get(verificationRefId);
      if (!account) throw new FixtureError('VERIFICATION_NOT_FOUND', 'That challenge has expired. Start again.', 404);
      if (code !== F.OTP) {
        throw new FixtureError('AUTH_CODE_INVALID', `That code is not right. The prototype accepts ${F.OTP}.`, 401);
      }
      pending.delete(verificationRefId);
      if (account.enterpriseRefIds.length > 1) {
        pending.set('sel-0001', account);
        return { outcome: 'enterprise_selection_required', selectionToken: 'sel-0001', enterprises: employmentsOf(account) };
      }
      return authenticated(account, account.enterpriseRefIds[0] ?? null);
    },

    async resend({ email, purpose }) {
      await wait();
      return { maskedDestination: mask(email), purpose, expiresInSeconds: 600 };
    },

    /**
     * /auth/select-enterprise. One business is still a choice the SERVER makes:
     * this is what scopes the token, and a session that skipped it holds an
     * unscoped one that 403s on every tenant route.
     */
    async selectEnterprise({ selectionToken, enterpriseRefId }) {
      await wait();
      const account = pending.get(selectionToken);
      if (!account) throw new FixtureError('AUTH_SESSION_REVOKED', 'That selection has expired. Sign in again.', 401);
      if (!account.enterpriseRefIds.includes(enterpriseRefId)) {
        throw new FixtureError('PERMISSION_DENIED', 'You are not employed by that business.', 403);
      }
      pending.delete(selectionToken);
      return authenticated(account, enterpriseRefId);
    },

    /** /auth/switch-enterprise — exists in the API, had no screen until now. */
    async switchEnterprise(enterpriseRefId) {
      await wait();
      const enterprise = F.ENTERPRISES.find((e) => e.refId === enterpriseRefId);
      if (!enterprise) throw notFound('ENTERPRISE');
      return authenticated({ staff: signedInAsStaff, enterpriseRefIds: [enterpriseRefId] }, enterpriseRefId);
    },

    /** The businesses the current session may switch to. */
    async switchableEnterprises() {
      await wait();
      return clone(F.ENTERPRISES);
    },

    async me(portal) {
      await wait();
      if (portal === 'staff') return clone(F.ME.staff);
      /*
       * THE ENTITLEMENTS, WHICH WERE NEVER SENT.
       *
       * `shell.js` has always gated nav items on `me.features`, and `me` has
       * never carried the field — so the check read `me?.features &&` and
       * fell through to "show it" every single time. The `inbox` flag has
       * been inert since it was written, and anything added after it would
       * have been inert too, silently, with no error anywhere.
       *
       * Derived from the feature catalogue rather than stored twice, so
       * switching one off in one place switches it off everywhere.
       */
      return clone({
        ...F.ME.enterprise,
        /*
         * NARROWED BY THE "VIEW AS" CONTROL, which can only ever subtract —
         * see shared/asrole.js. Applied here rather than in the chrome so
         * that every screen, every guard and every nav item answers the
         * question the same way a smaller account would, instead of the
         * handful of places somebody remembered to check.
         */
        permissions: narrow(F.ME.enterprise.permissions),
        features: state.features.filter((f) => f.enabled).map((f) => f.key),
      });
    },

    /**
     * /enterprises/signup. One transaction creates the business, the owner
     * identity and the employment — and issues NO session. Signup always ends
     * in a verification challenge, so the screen must not pretend otherwise.
     */
    async signup({ business, owner }) {
      await wait();
      const problems = [];
      if (!business?.name || business.name.trim().length < 2) problems.push({ field: 'business.name', issue: 'at least two characters' });
      if (!isEmail(business?.email)) problems.push({ field: 'business.email', issue: 'expected an email address' });
      if (!owner?.firstName) problems.push({ field: 'owner.firstName', issue: 'required' });
      /* The schema's own refine: an owner needs a way to be reached. */
      if (!owner?.email && !owner?.mobile) problems.push({ field: 'owner.email', issue: 'the owner needs an email address, a mobile number, or both' });
      if (owner?.email && !isEmail(owner.email)) problems.push({ field: 'owner.email', issue: 'expected an email address' });
      if (!owner?.password || owner.password.length < 10) problems.push({ field: 'owner.password', issue: 'a password must be at least 10 characters' });
      if (business?.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(business.slug)) {
        problems.push({ field: 'business.slug', issue: 'lower-case letters, digits and single hyphens only' });
      }
      if (problems.length) {
        const error = new FixtureError('VALIDATION_FAILED', 'Some details need fixing.', 422);
        error.details = problems;
        throw error;
      }
      if (F.ENTERPRISES.some((e) => e.slug === (business.slug || slugify(business.name)))) {
        throw new FixtureError('ENTERPRISE_SLUG_TAKEN', 'A business already uses that address.', 409);
      }

      const destination = owner.email || owner.mobile?.number;
      pending.set('ver-signup', {
        email: owner.email || '',
        enterpriseRefIds: [F.ENTERPRISES[0].refId],
        staff: false,
      });
      return {
        enterpriseRefId: 'ent-new-0000',
        slug: business.slug || slugify(business.name),
        identityRefId: 'idn-new-0000',
        employeeRefId: 'emp-new-0000',
        verificationRefId: 'ver-signup',
        maskedDestination: mask(destination),
      };
    },

    /**
     * /auth/accept-invite. Proving the address and choosing a password happen
     * TOGETHER: a spent code with no password set would leave an account
     * nobody can ever enter.
     */
    async acceptInvite({ email, code, password }) {
      await wait();
      if (!isEmail(email)) throw new FixtureError('VALIDATION_FAILED', 'Enter the address the invitation was sent to.', 422);
      if (code !== F.OTP) throw new FixtureError('AUTH_CODE_INVALID', `That code is not right. The prototype accepts ${F.OTP}.`, 401);
      if (!password || password.length < 10) {
        throw new FixtureError('VALIDATION_FAILED', 'A password must be at least 10 characters.', 422);
      }
      return authenticated({ email, enterpriseRefIds: [F.ENTERPRISES[0].refId], staff: false }, F.ENTERPRISES[0].refId);
    },

    async countries() {
      await wait();
      return clone(F.COUNTRIES);
    },

    async logout() {
      await wait();
      signedInAsStaff = false;
      return { ok: true };
    },
  },

  /* --- onboarding ------------------------------------------------------- */

  /**
   * Asking to be onboarded. NOT signing up.
   *
   * NO ACCOUNT IS CREATED HERE and nothing about this is a session. The
   * self-serve path — `/enterprises/signup`, which built the business, the
   * owner identity and the employment in one transaction — is off while we
   * onboard people ourselves, so this takes the four things a person can
   * answer before any of that exists and leaves the rest to us.
   *
   * THERE IS NO API FOR THIS YET. When `http.source.js` is written it will
   * need a real endpoint behind it; the shape below is what that endpoint has
   * to return for the screen to keep working:
   *   { referenceId, alreadyKnown }
   */
  onboarding: {
    /**
     * IDEMPOTENT BY EMAIL, and that is the whole point of `alreadyKnown`.
     *
     * Somebody who is not sure the form went through fills it in again. Two
     * rows for one business is a real cost — two people chase the same lead,
     * or one of them is working from the stale copy — so a repeat is not an
     * error and not a second request. It returns the FIRST request's reference
     * and says so, and the screen tells them we already have them.
     *
     * Matching is on the lower-cased email only. The number is not a second
     * key: one person reaching us from two addresses is two conversations to
     * have, and a shared office line would otherwise silently swallow the
     * second business's request.
     */
    async request({ businessName, email, mobile, websiteUrl }) {
      await wait();

      const problems = [];
      const name = String(businessName || '').trim();
      const address = String(email || '').trim().toLowerCase();
      const number = String(mobile?.number || '').trim();
      const country = String(mobile?.countryCode || '').trim().toUpperCase();
      const site = String(websiteUrl || '').trim();

      if (name.length < 2) problems.push({ field: 'businessName', issue: 'at least two characters' });
      if (!isEmail(address)) problems.push({ field: 'email', issue: 'expected an email address' });
      if (!number) problems.push({ field: 'mobile', issue: 'a phone number is required' });
      else if (!/^[0-9]{6,15}$/.test(number.replace(/[\s-]/g, ''))) {
        problems.push({ field: 'mobile', issue: 'digits only, six to fifteen of them — the country comes from the picker' });
      }
      if (!country) problems.push({ field: 'mobile', issue: 'pick the country the number belongs to' });
      /*
       * The optional field is only checked when it was FILLED IN. An empty
       * optional is absent, not invalid — the mistake the signup form made
       * by sending '' for fields nobody touched.
       */
      if (site && !/^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(site)) {
        problems.push({ field: 'websiteUrl', issue: 'a full address, starting http:// or https://' });
      }

      if (problems.length) {
        const error = new FixtureError('VALIDATION_FAILED', 'Some details need fixing.', 422);
        error.details = problems;
        throw error;
      }

      const existing = state.onboardingRequests.find((r) => r.email === address);
      if (existing) return { referenceId: existing.referenceId, alreadyKnown: true };

      const record = {
        referenceId: `onb-${String(state.onboardingRequests.length + 1).padStart(4, '0')}`,
        businessName: name,
        email: address,
        mobile: { countryCode: country, number },
        websiteUrl: site || null,
        requestedAt: new Date().toISOString(),
      };
      state.onboardingRequests.push(record);
      return { referenceId: record.referenceId, alreadyKnown: false };
    },
  },

  /* --- notifications ------------------------------------------------------ */

  /**
   * What the chrome puts at the top of every screen.
   *
   * SCOPED BY PORTAL at the source, not filtered in the view. The staff
   * console and a business's portal have nothing to say to each other, and a
   * list that held both and relied on a screen to filter it is one bug away
   * from showing a business our internal alerts.
   *
   * Dismissal lives in the browser here. Against the real API it has to be
   * per identity and server-side, or a notice cleared on a laptop reappears
   * on a phone — see the notes in v2/docs.
   */
  notifications: {
    async list(portal) {
      await wait();
      return clone(F.NOTIFICATIONS[portal] || []);
    },
  },

  /* --- demo requests ----------------------------------------------------- */

  /**
   * Asking to be shown the product.
   *
   * ITS OWN LIST, NOT AN ENQUIRY AND NOT AN ONBOARDING REQUEST. An enquiry is
   * a question somebody answers in writing; this is a calendar commitment for
   * somebody who has to prepare. And a demo is not an onboarding request:
   * plenty of people want to see it before they decide, plenty more decide
   * without seeing it, and folding the two together loses which of those
   * happened — which is the only thing the list is for.
   *
   * THERE IS NO API FOR THIS YET. The contract the screen depends on:
   *   request  { name, email, businessName?, mobile: { countryCode, number }, note? }
   *   response { referenceId, alreadyKnown }
   */
  demos: {
    /**
     * IDEMPOTENT BY EMAIL, the same rule as `onboarding.request`.
     *
     * A second booking from one address is two people preparing the same
     * walkthrough, or the same person wondering whether the first one landed.
     * Neither wants a second slot; both want to be told we have them.
     */
    async request({ name, email, businessName, mobile, note }) {
      await wait();

      const problems = [];
      const trimmed = {
        name: String(name || '').trim(),
        email: String(email || '').trim().toLowerCase(),
        businessName: String(businessName || '').trim(),
        note: String(note || '').trim(),
      };
      const number = String(mobile?.number || '').trim();
      const country = String(mobile?.countryCode || '').trim().toUpperCase();

      if (trimmed.name.length < 2) problems.push({ field: 'name', issue: 'at least two characters' });
      if (!isEmail(trimmed.email)) problems.push({ field: 'email', issue: 'expected an email address' });
      if (!number) problems.push({ field: 'mobile', issue: 'a phone number is required' });
      else if (!/^[0-9]{6,15}$/.test(number.replace(/[\s-]/g, ''))) {
        problems.push({ field: 'mobile', issue: 'digits only, six to fifteen of them — the country comes from the picker' });
      }
      if (!country) problems.push({ field: 'mobile', issue: 'pick the country the number belongs to' });
      if (trimmed.note.length > 2000) problems.push({ field: 'note', issue: 'two thousand characters at most' });

      if (problems.length) {
        const error = new FixtureError('VALIDATION_FAILED', 'Some details need fixing.', 422);
        error.details = problems;
        throw error;
      }

      const existing = state.demoRequests.find((r) => r.email === trimmed.email);
      if (existing) return { referenceId: existing.referenceId, alreadyKnown: true };

      const record = {
        referenceId: `dem-${String(state.demoRequests.length + 1).padStart(4, '0')}`,
        ...trimmed,
        mobile: { countryCode: country, number },
        requestedAt: new Date().toISOString(),
      };
      state.demoRequests.push(record);
      return { referenceId: record.referenceId, alreadyKnown: false };
    },
  },

  /* --- public enquiries -------------------------------------------------- */

  /**
   * Contact, Help and Careers, which are one thing with a label on it.
   *
   * THERE IS NO API FOR THIS YET. When `http.source.js` is written it needs a
   * public, unauthenticated, rate-limited endpoint behind it. The shape below
   * is the contract the three screens already depend on:
   *   request  { kind, name, email, message, businessName?, role?, link? }
   *   response { referenceId }
   *
   * NOT DEDUPLICATED, unlike an onboarding request. Somebody writing in twice
   * usually has a second thing to say; collapsing those loses the second one.
   * The onboarding form collapses repeats because a duplicate there is a
   * duplicate LEAD, which is a different kind of mistake.
   */
  enquiries: {
    async submit({ kind, name, email, message, businessName, role, link }) {
      await wait();

      const problems = [];
      if (!F.ENQUIRY_KINDS.includes(kind)) {
        /* A bug in the caller, not in what somebody typed. It gets a 400 and
         * no field, because no field on the form produced it. */
        throw new FixtureError('VALIDATION_FAILED', `Unknown enquiry kind: ${kind}.`, 400);
      }

      const trimmed = {
        name: String(name || '').trim(),
        email: String(email || '').trim().toLowerCase(),
        message: String(message || '').trim(),
        businessName: String(businessName || '').trim(),
        role: String(role || '').trim(),
        link: String(link || '').trim(),
      };

      if (trimmed.name.length < 2) problems.push({ field: 'name', issue: 'at least two characters' });
      if (!isEmail(trimmed.email)) problems.push({ field: 'email', issue: 'expected an email address' });
      if (trimmed.message.length < 10) problems.push({ field: 'message', issue: 'tell us a little more — at least ten characters' });
      /*
       * BOUNDED, because an unbounded text column reachable without a session
       * is somewhere to put a megabyte. The server will enforce its own limit;
       * this is so the person finds out before losing what they typed.
       */
      if (trimmed.message.length > 4000) problems.push({ field: 'message', issue: 'four thousand characters at most' });
      if (kind === 'careers' && trimmed.role.length < 2) {
        problems.push({ field: 'role', issue: 'tell us what you want to do' });
      }
      if (trimmed.link && !/^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(trimmed.link)) {
        problems.push({ field: 'link', issue: 'a full address, starting http:// or https://' });
      }

      if (problems.length) {
        const error = new FixtureError('VALIDATION_FAILED', 'Some details need fixing.', 422);
        error.details = problems;
        throw error;
      }

      const record = {
        referenceId: `enq-${String(state.enquiries.length + 1).padStart(4, '0')}`,
        kind,
        ...trimmed,
        status: 'open',
        answer: null,
        receivedAt: new Date().toISOString(),
        answeredAt: null,
      };
      state.enquiries.push(record);
      return { referenceId: record.referenceId, kind };
    },

    /**
     * What this person has sent before, newest first.
     *
     * SCOPED BY EMAIL AT THE SOURCE, not filtered in the view. Against the
     * real API this must come from the TOKEN rather than from an address the
     * caller supplies, or it is an endpoint that reads anybody's support
     * history for the price of guessing their email. The argument here is a
     * stand-in for that claim, and the note is in v2/docs so it does not get
     * implemented literally.
     */
    async mine({ email, kind = null }) {
      await wait();
      const address = String(email || '').trim().toLowerCase();
      if (!address) return [];
      return clone(
        state.enquiries
          .filter((e) => e.email === address && (kind === null || e.kind === kind))
          .sort((left, right) => (left.receivedAt < right.receivedAt ? 1 : -1)),
      );
    },
  },

  /* --- the Eye ---------------------------------------------------------- */

  /**
   * THE BRIEF. One call, because it is one screen and one thought.
   *
   * The findings are returned ranked and the client does not re-sort them:
   * ranking is the product. A client that reordered by recency would undo
   * the only thing separating this from a list of everything.
   */
  brief: {
    async today() {
      await wait();
      const lanes = F.VOLUME.lanes;
      const previous = F.VOLUME.previous;
      return clone({
        window: F.VOLUME.window,
        findings: F.BRIEF,
        headline: headline(),
        lanes: F.LANES.filter((lane) => lane.key !== 'all').map((lane) => ({
          ...lane,
          count: lanes[lane.key] ?? 0,
          previous: previous[lane.key] ?? 0,
        })),
        mood: totalMood(),
        team: F.TEAM_LOAD,
        /* The loop, on the first screen: what was done last week and
         * whether it moved. A brief that only ever raises new alarms
         * trains people to stop reading briefs. */
        responses: state.responses
          .filter((r) => r.state !== 'open')
          .map((r) => ({ ...r, moment: F.MOMENTS.find((m) => m.refId === r.momentRefId) ?? null })),
        questions: [...F.UNANSWERED].sort((a, b) => b.reach - a.reach).slice(0, 3),
        windows: windowSummary(),
      });
    },

    /**
     * The Monday page. A period, its own previous period, and nothing that
     * needs a person to act on it today.
     */
    async dashboard({ period = '7d' } = {}) {
      await wait();
      if (!F.PERIODS.some((p) => p.key === period)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a period we keep.', 422);
      }
      const d = F.DASHBOARD[period];
      return clone({
        period,
        periods: F.PERIODS,
        totals: d,
        /*
         * MISSES ARE DERIVED, NOT STORED.
         *
         * `breaches` was a hand-written number beside a hand-written
         * percentage, and four of the five happened to agree with the lane's
         * volume while praise claimed 88% within target and 14 missed out of
         * 1,840 messages. The arithmetic says 221. Nobody would have caught
         * it by reading the row, because the row looks exactly like the four
         * that are right.
         *
         * Two numbers that must agree should never both be typed. The share
         * is the judgement; the count follows from it and the lane volume.
         */
        sla: {
          ...F.SLA,
          lanes: F.SLA.lanes.map((lane) => ({
            ...lane,
            breaches: Math.round((1 - lane.within) * (F.VOLUME.lanes[lane.key] ?? 0)),
          })),
        },
        lanes: F.LANES.filter((l) => l.key !== 'all').map((lane) => ({
          ...lane,
          count: F.VOLUME.lanes[lane.key] ?? 0,
          previous: F.VOLUME.previous[lane.key] ?? 0,
          sla: (() => {
            const row = F.SLA.lanes.find((l) => l.key === lane.key);
            return row
              ? { ...row, breaches: Math.round((1 - row.within) * (F.VOLUME.lanes[lane.key] ?? 0)) }
              : null;
          })(),
        })),
        coverage: { ...F.COVERAGE, hoursSaved: F.COVERAGE.hoursSaved },
        questions: [...F.UNANSWERED].sort((a, b) => b.count - a.count),
        signals: [...F.SIGNALS].sort((a, b) => lift(b) - lift(a)).slice(0, 5),
        team: F.TEAM_LOAD,
        moodByDay: F.MOOD_BY_DAY,
        pipeline: pipelineTotals(),
        responses: state.responses.map((r) => ({
          ...r, moment: F.MOMENTS.find((m) => m.refId === r.momentRefId) ?? null,
        })),
      });
    },
  },

  /**
   * SIGNALS. Everything carries its own baseline, because "up" is the claim
   * and a count on its own cannot make it.
   */
  signals: {
    async list() {
      await wait();
      return clone({
        window: F.VOLUME.window,
        days: F.WEEK,
        /* Ranked by how far from normal, not by size: forty mentions of oat
         * milk is a Tuesday, forty mentions of "refund" is a fire. */
        topics: [...F.SIGNALS].sort((a, b) => lift(b) - lift(a)),
        moodByDay: F.MOOD_BY_DAY,
        moments: F.MOMENTS.map(({ quotes, drivers, ...rest }) => rest),
      });
    },

    async watchlist() {
      await wait();
      return clone(state.watchlist);
    },

    /**
     * Watching a term is idempotent by the normalised term, so adding one
     * twice does not give the business two rows counting the same thing.
     */
    async watch(term) {
      await wait();
      const clean = String(term ?? '').trim().toLowerCase();
      if (!clean) throw new FixtureError('VALIDATION_FAILED', 'Type something to watch.', 422);
      if (clean.length > MAX_TERM) {
        throw new FixtureError('VALIDATION_FAILED', `A watched term can be at most ${MAX_TERM} characters.`, 422);
      }
      const already = state.watchlist.find((row) => row.term === clean);
      if (already) return clone({ ...already, alreadyWatched: true });

      const row = {
        key: `wat-${Math.random().toString(36).slice(2, 7)}`,
        term: clean,
        /* A new term has no history yet, and saying 0 would read as "nobody
         * has ever said this" rather than "we started looking today". */
        count: null,
        previous: null,
        addedBy: F.ME.enterprise.person.name,
        addedAt: new Date().toISOString(),
      };
      state.watchlist.unshift(row);
      return clone({ ...row, alreadyWatched: false });
    },

    async unwatch(key) {
      await wait();
      const before = state.watchlist.length;
      state.watchlist = state.watchlist.filter((row) => row.key !== key);
      if (state.watchlist.length === before) throw notFound('WATCHED_TERM');
      return { removed: true };
    },

    async moment(refId) {
      await wait();
      const moment = F.MOMENTS.find((m) => m.refId === refId);
      if (!moment) throw notFound('MOMENT');
      return clone({
        ...moment,
        days: F.WEEK,
        sample: state.eyeConversations.filter((c) => moment.sample.includes(c.refId)),
      });
    },
  },

  /**
   * THE AUDIENCE. Ordered by reach by default — the one sort an inbox never
   * offered, and the only one that makes a sample worth reading.
   */
  /**
   * MOMENTS, AND THE LOOP THAT CLOSES THEM.
   *
   * A moment is a small case file, not a notification. You can say what you
   * did about it and you can close it, and closing requires an answer to "did
   * it work" that is measured rather than asserted. This is the half of the
   * category that is missing everywhere, and it is the half that gets a tool
   * renewed: a product that only ever raises its hand teaches people to stop
   * looking at it.
   */
  moments: {
    async get(refId) {
      await wait();
      const moment = F.MOMENTS.find((m) => m.refId === refId);
      if (!moment) throw notFound('MOMENT');
      const response = state.responses.find((r) => r.momentRefId === refId) ?? null;
      return clone({
        ...moment,
        response,
        sample: moment.sample
          .map((id) => state.eyeConversations.find((c) => c.refId === id))
          .filter(Boolean)
          .map((c) => ({ ...c, window: F.windowFor(c) })),
      });
    },

    /** Record something a person did. Append-only: nothing here is editable. */
    async act(refId, what) {
      await wait();
      const text = String(what ?? '').trim();
      if (!text) throw new FixtureError('VALIDATION_FAILED', 'Say what was done.', 422);
      if (text.length > 280) {
        throw new FixtureError('VALIDATION_FAILED', 'Keep it to 280 characters — it gets read back weeks later.', 422);
      }
      const moment = F.MOMENTS.find((m) => m.refId === refId);
      if (!moment) throw notFound('MOMENT');

      let response = state.responses.find((r) => r.momentRefId === refId);
      if (!response) {
        response = {
          momentRefId: refId, state: 'acting', openedAt: new Date().toISOString(), closedAt: null,
          actions: [], countAtOpen: moment.count, countNow: moment.count,
          verdict: 'untouched', verdictLine: null,
        };
        state.responses.push(response);
      }
      /* `noted`, always. Anything typed into a box is testimony — the only
       * `recorded` lines are the ones this product performed itself. */
      response.actions.push({
        at: new Date().toISOString(), by: F.ME.enterprise.person.name, kind: 'noted', what: text,
      });
      /* Doing something is what moves it out of `open`. The state is derived
       * from the record rather than set by a dropdown nobody updates. */
      if (response.state === 'open') response.state = 'acting';
      /*
       * AND THE VERDICT MOVES WITH IT. Leaving it on `untouched` meant a
       * moment somebody had just acted on still carried the badge "Nothing
       * done yet" and the line "nothing has been done with this" — the
       * screen contradicting the record directly underneath it, which is the
       * one thing a loop like this cannot afford to do.
       */
      if (response.verdict === 'untouched') {
        response.verdict = 'moving';
        /* The old line described the untouched state. A stale sentence is
         * worse than none; the counts underneath still say what is true. */
        response.verdictLine = null;
      }
      recordAudit('Recorded an action on a moment', moment.title, { detail: text.slice(0, 60) });
      return clone(response);
    },

    /**
     * Close it. `worked` is the customer's own verdict, kept beside the
     * measured before-and-after rather than instead of it — the numbers say
     * what changed, the person says whether that was them.
     */
    async close(refId, { worked = null } = {}) {
      await wait();
      const moment = F.MOMENTS.find((m) => m.refId === refId);
      if (!moment) throw notFound('MOMENT');
      const response = state.responses.find((r) => r.momentRefId === refId);
      if (!response) throw new FixtureError('NOTHING_TO_CLOSE', 'Record what was done before closing this.', 409);
      if (!response.actions.length) {
        throw new FixtureError('NOTHING_TO_CLOSE', 'Nothing was recorded against this, so there is nothing to close.', 409);
      }
      if (!['worked', 'did_not', 'unclear'].includes(worked)) {
        throw new FixtureError('VALIDATION_FAILED', 'Say whether it worked: worked, did_not or unclear.', 422);
      }
      response.state = 'closed';
      response.closedAt = new Date().toISOString();
      response.verdict = worked;
      recordAudit('Closed a moment', moment.title, { detail: worked });
      return clone(response);
    },
  },

  /**
   * THE QUESTIONS NOBODY ANSWERED.
   *
   * Sorted by reach by default rather than count, for the usual reason, and
   * because the most valuable row on this list — "who handles partnerships" —
   * is the smallest count on it.
   */
  questions: {
    async list({ sort = 'reach' } = {}) {
      await wait();
      const rows = [...F.UNANSWERED];
      rows.sort(sort === 'count' ? (a, b) => b.count - a.count
        : sort === 'oldest' ? (a, b) => b.medianAgeHours - a.medianAgeHours
        : (a, b) => b.reach - a.reach);
      return clone({
        items: rows.map((q) => ({
          ...q,
          /* The fix, named on the row. A screen of problems with no verb on
           * any of them is the thing this whole category is criticised for. */
          savedReply: state.savedReplies.find((r) => r.answers === q.key) ?? null,
        })),
        sort,
        total: rows.reduce((sum, q) => sum + q.count, 0),
        reach: rows.reduce((sum, q) => sum + q.reach, 0),
        benchmark: F.SLA.benchmark,
      });
    },
  },

  /**
   * PARTNERSHIPS — a pipeline, because an offer is a lead with a stage, not
   * a message to answer. Sorted by value, never by date.
   */
  partnerships: {
    async list({ stage = null } = {}) {
      await wait();
      if (stage && !F.PIPELINE.some((p) => p.key === stage)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a stage.', 422);
      }
      let rows = [...state.partnerships];
      if (stage) rows = rows.filter((p) => p.stage === stage);
      rows.sort((a, b) => (b.value ?? 0) - (a.value ?? 0) || (b.followerCount - a.followerCount));
      return clone({ items: rows, stages: F.PIPELINE, totals: pipelineTotals(), stage: stage ?? null });
    },

    async move(refId, stage) {
      await wait();
      const row = state.partnerships.find((p) => p.refId === refId);
      if (!row) throw notFound('PARTNERSHIP');
      if (!F.PIPELINE.some((p) => p.key === stage)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a stage.', 422);
      }
      const from = row.stage;
      row.stage = stage;
      recordAudit('Moved a partnership', row.handle, { detail: `${from} to ${stage}` });
      return clone(row);
    },

    /** Taking it is the point: an unowned offer is the one that goes cold. */
    async claim(refId) {
      await wait();
      const row = state.partnerships.find((p) => p.refId === refId);
      if (!row) throw notFound('PARTNERSHIP');
      row.owner = { refId: F.ME.enterprise.person.refId ?? 'emp-0001-aaaa', name: F.ME.enterprise.person.name };
      if (row.stage === 'new') row.stage = 'reviewing';
      recordAudit('Took a partnership', row.handle, {});
      return clone(row);
    },
  },

  /**
   * ALERTS — the correction to the whole dashboard genre. A product you have
   * to remember to open is a product you stop opening.
   */
  /**
   * The settings a business owns.
   *
   * Read and written through one shape, so the screen never has to know
   * which fields it is allowed to send. Both are validated against closed
   * lists — a free-text time zone is a time zone that silently does nothing.
   */
  settings: {
    async get() {
      await wait();
      return clone({
        ...state.settings,
        timezones: F.TIMEZONES,
        /* Only people who could actually pick the work up. An invited or
         * disabled colleague as the default owner is a queue going nowhere. */
        assignable: state.employees
          .filter((e) => e.status === 'active')
          .map((e) => ({ refId: e.refId, name: e.name })),
      });
    },

    async save({ timezone, defaultOwnerRefId = null }) {
      await wait();
      if (!F.TIMEZONES.includes(timezone)) {
        throw new FixtureError('VALIDATION_FAILED', 'Choose one of the listed time zones.', 422);
      }
      if (defaultOwnerRefId) {
        const owner = state.employees.find((e) => e.refId === defaultOwnerRefId);
        if (!owner) throw notFound('EMPLOYEE');
        if (owner.status !== 'active') {
          throw new FixtureError('VALIDATION_FAILED', 'That person cannot pick up threads yet.', 422);
        }
      }
      const before = { ...state.settings };
      state.settings = { timezone, defaultOwnerRefId: defaultOwnerRefId || null };
      if (before.timezone !== timezone) recordAudit('Changed the time zone', timezone, {});
      if (before.defaultOwnerRefId !== state.settings.defaultOwnerRefId) {
        const owner = state.employees.find((e) => e.refId === state.settings.defaultOwnerRefId);
        recordAudit('Changed who unowned threads go to', owner ? owner.name : 'nobody', {});
      }
      return clone(state.settings);
    },
  },

  /**
   * INTERACTIONS — what was said ABOUT us, as opposed to TO us.
   *
   * Three reads and no writes. Everything actionable on these screens hands
   * off to the inbox, because a reply belongs on a thread with a name against
   * it and not in a gallery.
   */
  interactions: {
    /**
     * Story mentions.
     *
     * Default is the last 24 hours — the window a story actually lives in —
     * but expired ones are kept and can be asked for, because our copy
     * outlives the story and that is the whole point of holding them.
     */
    async storyMentions({ includeExpired = false } = {}) {
      await wait();
      const rows = F.STORY_MENTIONS
        .filter((m) => (includeExpired ? true : !m.expired))
        .sort((a, b) => new Date(b.at) - new Date(a.at));
      return clone({
        items: rows,
        liveCount: F.STORY_MENTIONS.filter((m) => !m.expired).length,
        expiredCount: F.STORY_MENTIONS.filter((m) => m.expired).length,
        /* Hours a story survives on the platform. Config, not a literal in a
         * sentence, because it is the same number the inbox window note and
         * the service clock both read. */
        windowHours: 24,
      });
    },

    async mentions({ kind = null } = {}) {
      await wait();
      if (kind && !['post', 'comment'].includes(kind)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a kind of mention.', 422);
      }
      const rows = F.MENTIONS
        .filter((m) => (kind ? m.kind === kind : true))
        .sort((a, b) => new Date(b.at) - new Date(a.at));
      return clone({
        items: rows,
        /* Being talked about is not being talked to, and the split is worth
         * stating: half of these sit under somebody else's post where no
         * reply from us would make any sense. */
        onOurs: F.MENTIONS.filter((m) => m.ours).length,
        onTheirs: F.MENTIONS.filter((m) => !m.ours).length,
      });
    },

    /** Our own posts, newest first, each carrying its latest comment. */
    async ourPosts() {
      await wait();
      const rows = [...F.POSTS]
        .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
        .map((post) => {
          const comments = F.POST_COMMENTS[post.refId] || [];
          return {
            ...post,
            latestComment: comments.length ? clone(comments[0]) : null,
            /* What we read underneath, which is the half the platform does
             * not give you. Counted here so two screens cannot disagree. */
            unansweredComments: comments.filter((c) => !c.answered).length,
          };
        });
      return clone({ items: rows });
    },

    /** One post with everything said under it, newest first. */
    async post(refId) {
      await wait();
      const post = F.POSTS.find((p) => p.refId === refId);
      if (!post) throw notFound('POST');
      const comments = [...(F.POST_COMMENTS[refId] || [])]
        .sort((a, b) => new Date(b.at) - new Date(a.at));
      return clone({ post, comments });
    },
  },

  alerts: {
    async list() {
      await wait();
      /* The window is an alert setting; the ZONE is a business setting, and
       * reading it here is what stops a business in Sydney being given
       * London's night. */
      return clone({
        items: state.alertRules,
        channels: F.ALERT_CHANNELS,
        quiet: { ...F.QUIET_HOURS, timezone: state.settings.timezone },
      });
    },

    async toggle(refId, on) {
      await wait();
      const rule = state.alertRules.find((r) => r.refId === refId);
      if (!rule) throw notFound('ALERT_RULE');
      rule.on = Boolean(on);
      recordAudit(rule.on ? 'Switched an alert on' : 'Switched an alert off', rule.name, {});
      return clone(rule);
    },

    /**
     * The things a rule can watch.
     *
     * A CLOSED LIST, AND EVERY ENTRY IS SOMETHING THE BACKEND ALREADY
     * COMPUTES PER MESSAGE. The temptation on a screen like this is a free
     * expression builder; the result is rules nobody can evaluate and a
     * product that quietly never fires them.
     *
     * NOTHING ABOUT THE REPLY WINDOW IS IN HERE, on purpose. The 24-hour
     * limit is a constraint on our API call, not an event in the customer's
     * business, and a rule that pages somebody about it at 2am is us
     * dressing our plumbing as their emergency. See ALERT_RULES in eye.js
     * for the one that was deleted and why.
     */
    async metrics() {
      await wait();
      return clone(F.ALERT_METRICS);
    },

    /**
     * Writing a new rule.
     *
     * The validation here is the same test the screen prints at the top: if
     * the sentence cannot be read aloud and judged right or wrong, it is
     * written wrong. So a threshold is required and bounded, and the
     * sentence is composed from the parts rather than typed free-hand.
     */
    async create({ metric, threshold, window, to = [], quiet = true }) {
      await wait();
      const spec = F.ALERT_METRICS.find((m) => m.key === metric);
      if (!spec) throw new FixtureError('VALIDATION_FAILED', 'Choose something to watch.', 422);

      const n = Number(threshold);
      if (!Number.isFinite(n) || n < spec.min || n > spec.max) {
        throw new FixtureError(
          'VALIDATION_FAILED',
          `${spec.noun} has to be between ${spec.min} and ${spec.max}.`,
          422,
        );
      }
      if (!to.length) {
        throw new FixtureError('VALIDATION_FAILED', 'An alert with nowhere to go is a rule that never arrives.', 422);
      }
      const windows = spec.windows ?? [];
      if (windows.length && !windows.includes(window)) {
        throw new FixtureError('VALIDATION_FAILED', 'Pick one of the offered periods.', 422);
      }
      if (state.alertRules.length >= ALERT_RULE_LIMIT) {
        throw new FixtureError(
          'TOO_MANY_RULES',
          `${ALERT_RULE_LIMIT} rules is the limit. Past that nobody reads any of them.`,
          409,
        );
      }

      const rule = {
        refId: `alr-${Math.random().toString(36).slice(2, 7)}`,
        on: true,
        name: spec.name,
        sentence: F.alertSentence(spec, n, window),
        metric: spec.key,
        window: window ?? spec.windows?.[0] ?? 'instant',
        threshold: n,
        to: [...to],
        quiet: Boolean(quiet),
        note: 'Written by somebody here, not shipped with the product.',
        lastFired: null,
        firedCount: 0,
      };
      state.alertRules.push(rule);
      recordAudit('Wrote an alert rule', rule.name, {});
      return clone(rule);
    },

    async remove(refId) {
      await wait();
      const rule = state.alertRules.find((r) => r.refId === refId);
      if (!rule) throw notFound('ALERT_RULE');
      state.alertRules = state.alertRules.filter((r) => r.refId !== refId);
      recordAudit('Deleted an alert rule', rule.name, {});
      return { ok: true };
    },
  },

  /**
   * SAVED REPLIES. The cheapest fix for the biggest finding in this portal:
   * price, shipping, hours and allergens are not hard questions, they are
   * facts nobody wrote down, asked six hundred times a week.
   */
  replies: {
    async list() {
      await wait();
      return clone({ items: [...state.savedReplies].sort((a, b) => b.usedCount - a.usedCount) });
    },

    async create({ title, body, answers = null }) {
      await wait();
      const cleanTitle = String(title ?? '').trim();
      const cleanBody = String(body ?? '').trim();
      if (!cleanTitle) throw new FixtureError('VALIDATION_FAILED', 'Give it a name you will recognise in a list.', 422);
      if (cleanBody.length < 10) throw new FixtureError('VALIDATION_FAILED', 'The reply itself is too short to be useful.', 422);
      if (cleanBody.length > 900) throw new FixtureError('VALIDATION_FAILED', 'Keep a saved reply under 900 characters.', 422);
      const row = {
        refId: `rep-${Math.random().toString(36).slice(2, 7)}`,
        title: cleanTitle, body: cleanBody, tags: [], usedCount: 0, lastUsed: null,
        answers, author: F.ME.enterprise.person.name,
      };
      state.savedReplies.unshift(row);
      recordAudit('Added a saved reply', cleanTitle, {});
      return clone(row);
    },

    async remove(refId) {
      await wait();
      const i = state.savedReplies.findIndex((r) => r.refId === refId);
      if (i === -1) throw notFound('SAVED_REPLY');
      const [gone] = state.savedReplies.splice(i, 1);
      recordAudit('Deleted a saved reply', gone.title, {});
      return clone({ removed: true });
    },
  },

  /**
   * THE AUDIT LOG — what actually sells the permissions. A matrix is not
   * what makes a brand hand over its account; being able to answer "who said
   * that as us" afterwards is.
   */
  audit: {
    async list({ asBrandOnly = false, cursor = null } = {}) {
      await wait();
      let rows = [...state.audit].sort((a, b) => new Date(b.at) - new Date(a.at));
      if (asBrandOnly) rows = rows.filter((r) => r.asBrand);
      return clone({ ...page(rows, cursor), asBrandOnly });
    },
  },

  /**
   * MODERATION. Surfacing abuse without the verbs is showing somebody a fire
   * and no extinguisher — and the verbs are real: Meta's API takes hide,
   * delete, block and report, so none of this is a promise we cannot keep.
   */
  moderation: {
    async actions() {
      await wait();
      return clone({ items: F.MODERATION_ACTIONS, log: state.moderationLog });
    },

    async act(refIds, action) {
      await wait();
      const ids = Array.isArray(refIds) ? refIds : [refIds];
      if (!ids.length) throw new FixtureError('VALIDATION_FAILED', 'Nothing was selected.', 422);
      if (ids.length > MAX_BULK) {
        throw new FixtureError('VALIDATION_FAILED', `At most ${MAX_BULK} at a time.`, 422);
      }
      const verb = F.MODERATION_ACTIONS.find((a) => a.key === action);
      if (!verb) throw new FixtureError('VALIDATION_FAILED', 'That is not a moderation action.', 422);

      const rows = ids.map((id) => findConversation(id)).filter(Boolean);
      if (rows.length !== ids.length) throw notFound('CONVERSATION');
      for (const row of rows) {
        row.moderated = { action, at: new Date().toISOString(), by: F.ME.enterprise.person.name };
        if (action === 'delete' || action === 'block') row.status = 'closed';
      }
      state.moderationLog.unshift({
        at: new Date().toISOString(), action, count: rows.length,
        by: F.ME.enterprise.person.name, where: 'Inbox selection',
      });
      recordAudit(`${verb.label} applied`, `${rows.length} ${rows.length === 1 ? 'thread' : 'threads'}`, { asBrand: true });
      return clone({ changed: rows.length, action });
    },
  },

  /**
   * THE BUSINESS'S OWN ACCOUNT.
   *
   * Only what we measure. Reach, impressions and demographics are absent
   * rather than listed-as-absent: a product does not put its own unfinished
   * work on the customer's screen, and a page that never prints an unmeasured
   * number needs no disclaimer to be trusted.
   */
  account: {
    async get() {
      await wait();
      return clone({
        ...F.ACCOUNT,
        posts: [...F.POSTS].sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt)),
        /* Engagement rate is computable from what we hold, and is the one
         * derived number worth printing: likes and comments over followers. */
        engagement: F.POSTS.length
          ? F.POSTS.reduce((sum, p) => sum + p.likeCount + p.commentCount, 0)
            / F.POSTS.length / F.ACCOUNT.followerCount
          : null,
        totalUnanswered: F.POSTS.reduce((sum, p) => sum + p.unanswered, 0),
      });
    },
  },

  people: {
    async list({ standing = null, sort = 'reach', query = '', cursor = null } = {}) {
      await wait();
      const term = query.trim().toLowerCase();
      let rows = state.audience ?? F.AUDIENCE;
      if (standing) rows = rows.filter((row) => row.standing === standing);
      if (term) {
        rows = rows.filter((row) =>
          row.handle.toLowerCase().includes(term)
          || (row.displayName || '').toLowerCase().includes(term));
      }
      rows = [...rows].sort(SORTS[sort] ?? SORTS.reach);
      return page(rows, cursor);
    },

    async get(refId) {
      await wait();
      const person = (state.audience ?? F.AUDIENCE).find((row) => row.refId === refId);
      if (!person) throw notFound('PERSON');
      return clone({
        ...person,
        /* Their threads, so a person page can answer "and what did we say"
         * without a second round trip. */
        conversations: state.eyeConversations.filter((c) => c.customer.refId === refId),
      });
    },
  },

  /* --- inbox ------------------------------------------------------------ */

  inbox: {
    /**
     * THE LIST IS A SAMPLE AND THE COUNT IS NOT, which is the whole shape of
     * this endpoint.
     *
     * `total` is what the lane really holds this week; `items` is the handful
     * worth looking at, in the order that makes them worth looking at.
     * Returning only the rows would force the screen to count them, and a
     * header that says 12 over a lane holding 61 is a lie the customer finds
     * out about later.
     *
     * Sorting is SERVER-SIDE for the same reason it is in the real API: the
     * client only ever holds the sample, so a client-side sort reorders the
     * wrong twelve rows and silently answers a different question.
     */
    async list({
      status = null, kind = null, assignedToMe = false, cursor = null,
      lane = null, sort = 'reach', mood = null, unansweredOnly = false,
      assigned = null, windowState = null,
    } = {}) {
      await wait();
      let rows = [...state.eyeConversations, ...state.conversations];

      if (lane && lane !== 'all') {
        const known = F.LANES.find((l) => l.key === lane);
        if (!known) throw new FixtureError('VALIDATION_FAILED', `There is no lane called ${lane}.`, 422);
        rows = rows.filter((c) => c.lane === lane);
      } else {
        /* Everything except abuse, which nobody opted into seeing. It has its
         * own lane and that is the only place it appears. */
        rows = rows.filter((c) => c.lane !== 'abuse');
      }

      if (status) rows = rows.filter((c) => c.status === status);
      if (kind) rows = rows.filter((c) => c.conversationKind === kind);
      if (mood) rows = rows.filter((c) => c.reading?.mood === mood);
      if (unansweredOnly) rows = rows.filter((c) => Boolean(c.waitingSince));
      if (assignedToMe) rows = rows.filter((c) => c.assignedTo?.refId === F.ME.enterprise.employeeRefId);

      /* UNOWNED, which is not the same question as unanswered. A thread
       * somebody is working on is fine; a thread with nobody's name on it is
       * the one that falls through. */
      if (assigned === 'none') rows = rows.filter((c) => !c.assignedTo);
      else if (assigned === 'any') rows = rows.filter((c) => Boolean(c.assignedTo));

      /* The window is recomputed per row on every call, never stored: the
       * only thing that changes it is the clock. */
      rows = rows.map((c) => ({ ...c, window: F.windowFor(c) }));
      if (windowState) {
        const wanted = [].concat(windowState);
        rows = rows.filter((c) => wanted.includes(c.window.state));
      }

      rows = [...rows].sort(INBOX_SORTS[sort] ?? INBOX_SORTS.reach);

      const result = page(rows, cursor);
      return {
        ...result,
        lane: lane ?? 'all',
        sort,
        /* The lane's real size for the window, not the sample's length. */
        total: lane && lane !== 'all' ? (F.VOLUME.lanes[lane] ?? rows.length) : F.VOLUME.total,
        sampled: rows.length,
        /* Summed over the whole lane's sample: what is at stake if nobody
         * answers. */
        reachAtStake: rows
          .filter((c) => c.waitingSince)
          .reduce((sum, c) => sum + (c.customer?.followerCount ?? 0), 0),
        assigned: assigned ?? null,
        /* So the header can say what is about to be lost in THIS view rather
         * than across the whole account. */
        closing: rows.filter((c) => c.window.state === 'closing').length,
        closed: rows.filter((c) => c.window.state === 'closed').length,
      };
    },

    /** The lanes with their counts, for the tab strip. */
    async lanes() {
      await wait();
      return clone(F.LANES.map((lane) => ({
        ...lane,
        count: F.VOLUME.lanes[lane.key] ?? F.VOLUME.total,
        previous: F.VOLUME.previous[lane.key] ?? null,
      })));
    },

    /**
     * Assign a whole cohort at once.
     *
     * THE POINT OF GROUPING IS THAT YOU CAN ACT ON THE GROUP. Sixty-one
     * delivery complaints are one problem; making somebody click sixty-one
     * times to hand that problem to one person is making them pay for our
     * categorisation rather than be paid by it.
     */
    async assignMany(refIds, employeeRefId) {
      await wait();
      if (!Array.isArray(refIds) || refIds.length === 0) {
        throw new FixtureError('VALIDATION_FAILED', 'Pick at least one thread.', 422);
      }
      if (refIds.length > MAX_BULK) {
        throw new FixtureError('VALIDATION_FAILED', `At most ${MAX_BULK} at a time.`, 422);
      }
      const employee = state.employees.find((e) => e.refId === employeeRefId);
      if (!employee) throw notFound('EMPLOYEE');

      const wanted = new Set(refIds);
      let changed = 0;
      for (const list of [state.eyeConversations, state.conversations]) {
        for (const conversation of list) {
          if (!wanted.has(conversation.refId)) continue;
          conversation.assignedTo = { refId: employee.refId, name: employee.name };
          changed += 1;
        }
      }
      if (changed === 0) throw notFound('CONVERSATION');
      return { assigned: changed, to: employee.name };
    },
    async thread(refId, { cursor = null } = {}) {
      await wait();
      const conversation = state.conversations.find((c) => c.refId === refId)
        ?? state.eyeConversations.find((c) => c.refId === refId);
      if (!conversation) throw notFound('CONVERSATION');
      const messages = state.messages[refId] || [];
      return {
        conversation: clone(conversation),
        messages: clone(messages),
        pagination: { limit: PAGE, nextCursor: null, hasMore: false },
      };
    },
    async topics(refId) {
      await wait();
      return clone(F.TOPICS[refId] || []);
    },
    async goals(refId) {
      await wait();
      return clone(F.GOALS[refId] || []);
    },
    async reply(refId, { body }) {
      await wait();
      const conversation = findConversation(refId);
      if (!conversation) throw notFound('CONVERSATION');
      /*
       * The same refusal the API gives. A fixture that accepts a reply the
       * server would reject hides exactly the case the screen must handle.
       */
      if (!conversation.canReply) {
        throw new FixtureError(
          conversation.replyBlockedReason || 'REPLY_NOT_ALLOWED',
          'This thread cannot be replied to.',
          409,
        );
      }
      if (!body) throw new FixtureError('VALIDATION_FAILED', 'Write something first.', 422);
      const message = {
        refId: `msg-${Math.random().toString(36).slice(2, 8)}`,
        direction: 'outbound',
        body,
        sentAt: new Date().toISOString(),
        authorName: 'You',
        deliveryStatus: 'sent',
        attachments: [],
      };
      (state.messages[refId] ||= []).push(message);
      conversation.messageCount += 1;
      conversation.lastMessageAt = message.sentAt;
      conversation.unreadCount = 0;
      return clone(message);
    },
    async setStatus(refId, status) {
      await wait();
      const conversation = findConversation(refId);
      if (!conversation) throw notFound('CONVERSATION');
      conversation.status = status;
      conversation.canReply = status === 'open' && conversation.replyBlockedReason !== 'REPLY_WINDOW_EXPIRED';
      return clone(conversation);
    },
    async assign(refId, employeeRefId) {
      await wait();
      const conversation = findConversation(refId);
      if (!conversation) throw notFound('CONVERSATION');
      const employee = state.employees.find((e) => e.refId === employeeRefId);
      conversation.assignedTo = employee ? { refId: employee.refId, name: employee.name } : null;
      return clone(conversation);
    },
    async calls({ cursor = null } = {}) {
      await wait();
      return page(F.AI_CALLS, cursor);
    },
  },

  /* --- billing ---------------------------------------------------------- */

  billing: {
    /**
     * One call, because the screen asks one question: what am I paying for,
     * and what happens next. Three round trips for a page nobody scrolls is
     * three chances to render half a bill.
     *
     * THE LINES ARE JOINED TO PRODUCTS, NOT COPIED FROM THEM. A line whose
     * product is not live is still shown and still charged — that is exactly
     * the state worth seeing, and silently hiding it would make the total
     * disagree with the invoice.
     */
    async summary() {
      await wait();
      const on = new Set(state.features.filter((f) => f.enabled).map((f) => f.key));
      const live = (product) => product.features && product.features.every((key) => on.has(key));

      const lines = state.billing.lines.map((line) => {
        const product = F.PRODUCTS.find((p) => p.key === line.productKey) || null;
        return {
          ...line,
          name: product ? product.name : line.productKey,
          line: product ? product.line : null,
          active: product ? live(product) : false,
          since: product ? product.since : null,
          total: line.amount * line.quantity,
        };
      });

      const total = lines.reduce((sum, l) => sum + l.total, 0)
        + state.billing.extras.reduce((sum, e) => sum + e.amount, 0);

      return clone({
        currency: state.billing.currency,
        cycle: state.billing.cycle,
        startedOn: state.billing.startedOn,
        nextInvoiceOn: state.billing.nextInvoiceOn,
        lines,
        extras: state.billing.extras,
        total,
        paymentMethod: state.billing.paymentMethod,
        contact: state.billing.contact,
      });
    },

    /* No screen calls this yet — see INVOICES. */
    async invoices({ cursor = null } = {}) {
      await wait();
      return page(state.invoices, cursor);
    },

    /**
     * Where the invoice goes — changed by the business itself.
     *
     * VALIDATED HERE AS WELL AS IN THE FORM. The browser's `required` is a
     * courtesy to somebody typing, not a control: it is gone the moment
     * anything but that form calls this. The real endpoint repeats every one
     * of these checks, which is the point of writing them in the shape the
     * API answers in.
     *
     * The address is a list of lines rather than one blob, because an invoice
     * template renders it line by line and a textarea that round-trips
     * through a single string loses that the first time somebody pastes.
     */
    async updateContact({ company, name, email, address, taxId }) {
      await wait();
      const clean = (value) => String(value ?? '').trim();
      const lines = (Array.isArray(address) ? address : String(address ?? '').split('\n'))
        .map(clean)
        .filter(Boolean);

      if (!clean(company)) throw new FixtureError('VALIDATION_FAILED', 'A business name is required.', 422);
      if (!clean(name)) throw new FixtureError('VALIDATION_FAILED', 'A contact name is required.', 422);
      if (!isEmail(clean(email))) throw new FixtureError('VALIDATION_FAILED', 'That does not look like an email address.', 422);
      if (lines.length === 0) throw new FixtureError('VALIDATION_FAILED', 'An address is required — it goes on the invoice.', 422);
      if (lines.length > MAX_ADDRESS_LINES) {
        throw new FixtureError('VALIDATION_FAILED', `An address can be at most ${MAX_ADDRESS_LINES} lines.`, 422);
      }

      state.billing.contact = {
        company: clean(company),
        name: clean(name),
        /* Lower-cased, like every other address this service stores, so the
         * same mailbox typed two ways is one value. */
        email: clean(email).toLowerCase(),
        address: lines,
        /* Optional: plenty of businesses have no tax number, and a required
         * field here would be answered with "n/a" and then printed. */
        taxId: clean(taxId) || null,
      };
      return clone(state.billing.contact);
    },
  },

  /* --- team ------------------------------------------------------------- */

  team: {
    async employees({ cursor = null } = {}) {
      await wait();
      return page(state.employees, cursor);
    },
    /**
     * The password is validated and then DROPPED. Nothing here keeps it, and
     * nothing returns it: the one copy that exists is the one the inviter
     * typed, on the screen they typed it into. The real endpoint hashes it on
     * arrival and the response says only that the account exists.
     *
     * `mustChangePassword` is what keeps a password one person chose for
     * another from becoming that person's standing credential.
     */
    /**
     * Invite by link and code. NOBODY ELSE EVER KNOWS THIS PERSON'S PASSWORD.
     *
     * This used to take a `password` the inviter typed and then read out, and
     * it was the one place in the product that contradicted the product. Two
     * reasons it had to go, and the second is the one that matters:
     *
     *   1. A password one person picks for another is a shared secret
     *      travelling by whatever channel they happened to pick — Slack, SMS,
     *      spoken across a desk. We sell the opposite of that.
     *   2. It made ATTRIBUTION UNPROVABLE. The whole Pass claim is that
     *      every reply carries the name of the person who sent it. If an
     *      owner knows a colleague's first password, "Jo sent this" is a
     *      guess, and the audit log is decoration.
     *
     * The replacement needed no new concepts: `accept-invite.html` already
     * proves the address and sets a password IN ONE STEP, which is what makes
     * the code safe to email on its own. The invitee chooses their password;
     * nobody else ever sees it.
     */
    async invite({ name, email, roleRefId }) {
      await wait();
      if (!isEmail(email)) throw new FixtureError('VALIDATION_FAILED', 'Enter a valid email address.', 422);
      if (!roleRefId) throw new FixtureError('VALIDATION_FAILED', 'Choose a role for them.', 422);
      const taken = state.employees.some((e) => e.email.toLowerCase() === email.toLowerCase());
      if (taken) throw new FixtureError('EMPLOYEE_EXISTS', 'Somebody with that email is already on the team.', 409);

      const role = state.roles.find((r) => r.refId === roleRefId);
      if (!role) throw notFound('ROLE');
      const employee = {
        refId: `emp-${Math.random().toString(36).slice(2, 8)}`,
        name: name || email,
        email,
        status: 'invited',
        roles: [role.name],
        lastActiveAt: null,
        invitedAt: new Date().toISOString(),
        /* A bounded life, because a live invitation is a live credential.
         * Seven days is long enough to survive a holiday and short enough
         * that a forwarded email stops working. */
        inviteExpiresAt: new Date(Date.now() + CONFIG.invite.expiryDays * 86400000).toISOString(),
      };
      state.employees.push(employee);
      return clone({
        employee,
        /* The link is returned so it can be copied by hand when mail is
         * slow or filtered — it carries the address only. The CODE is what
         * proves anything, and it only ever goes to the address itself. */
        acceptUrl: `${location.origin}/accept-invite.html?email=${encodeURIComponent(email)}`,
        expiresAt: employee.inviteExpiresAt,
      });
    },

    /** Withdrawing an invitation that was never taken up. */
    async revokeInvite(refId) {
      await wait();
      const employee = state.employees.find((e) => e.refId === refId);
      if (!employee) throw notFound('EMPLOYEE');
      if (employee.status !== 'invited') {
        throw new FixtureError('NOT_INVITED', 'That person has already joined. Disable them instead.', 409);
      }
      state.employees = state.employees.filter((e) => e.refId !== refId);
      return { ok: true };
    },
    async setStatus(refId, status) {
      await wait();
      const employee = state.employees.find((e) => e.refId === refId);
      if (!employee) throw notFound('EMPLOYEE');
      employee.status = status;
      return clone(employee);
    },

    /**
     * What each colleague is carrying, and what came of it.
     *
     * OPEN AND OLDEST ARE DERIVED FROM THE THREADS THEMSELVES; everything
     * else is the period's record. That split is not tidiness — it is what
     * makes the reassign button on this screen tell the truth. A stored
     * `open` count would sit there unchanged after work had been moved, and
     * the one action the screen offers would appear to do nothing.
     */
    async workload({ period = '7d' } = {}) {
      await wait();
      if (!F.WORKLOAD_PERIODS.some((p) => p.key === period)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a period we keep.', 422);
      }
      const openOf = (refId) => state.eyeConversations.filter(
        (c) => c.status === 'open' && c.assignedTo?.refId === refId);
      const hoursSince = (at) => (Date.now() - new Date(at).getTime()) / 3600000;

      /*
       * HOW MANY OF EACH PERSON'S OPEN THREADS ARE ACTUALLY WRITTEN OUT.
       *
       * The period figures describe a real inbox; the twenty-four threads in
       * the fixtures are a sample of one. Captured once, so that moving work
       * in this session moves the number on the screen by exactly what was
       * moved, instead of either doing nothing visible or dropping the count
       * to the handful of threads that happen to exist here.
       */
      state.workloadBaseline ??= Object.fromEntries(
        state.employees.map((e) => [e.refId, openOf(e.refId).length]));

      const people = F.WORKLOAD[period].map((row) => {
        const employee = state.employees.find((e) => e.refId === row.employeeRefId);
        const mine = openOf(row.employeeRefId);
        const moved = mine.length - (state.workloadBaseline[row.employeeRefId] ?? 0);
        const open = Math.max(row.open + moved, 0);
        return {
          ...row,
          name: employee?.name ?? 'Somebody who has left',
          email: employee?.email ?? null,
          status: employee?.status ?? 'unknown',
          roles: employee?.roles ?? [],
          open,
          openThreads: clone(mine.map((c) => ({
            refId: c.refId, subject: c.subject, lane: c.lane, handle: c.handle,
            waitingSince: c.waitingSince ?? c.lastAt,
          }))),
          oldestOpenHours: mine.length
            ? Math.round(Math.max(...mine.map((c) => hoursSince(c.waitingSince ?? c.lastAt))))
            : row.oldestOpenHours,
        };
      });

      return clone({
        period,
        periods: F.WORKLOAD_PERIODS,
        lanes: F.LANES.filter((l) => l.key !== 'all'),
        /* Named here rather than typed into the screen, so a business that
         * writes its own role gets it in the list without an edit. */
        roles: state.roles.map((r) => r.name),
        people,
        totals: {
          open: people.reduce((sum, p) => sum + p.open, 0),
          resolved: people.reduce((sum, p) => sum + p.resolved, 0),
          /* Work against somebody who can no longer sign in. The number this
           * screen exists to surface, and the one nothing else would. */
          strandedOpen: people.filter((p) => p.status !== 'active')
            .reduce((sum, p) => sum + p.open, 0),
          strandedPeople: people.filter((p) => p.status !== 'active' && p.open > 0).length,
        },
      });
    },

    /**
     * Change which roles somebody holds.
     *
     * AN ENTERPRISE CANNOT BE LEFT WITH NO OWNER. The check is here rather
     * than on the screen because it is an invariant of the business, not a
     * nicety of one form — and a business whose last owner demoted themselves
     * is a business only we can rescue, by hand, on a support call.
     */
    async setRoles(refId, roles) {
      await wait();
      const employee = state.employees.find((e) => e.refId === refId);
      if (!employee) throw notFound('EMPLOYEE');
      const names = new Set(state.roles.map((r) => r.name));
      const wanted = [...new Set(roles || [])];
      const unknown = wanted.filter((name) => !names.has(name));
      if (unknown.length) {
        throw new FixtureError('VALIDATION_FAILED', `No such role: ${unknown.join(', ')}.`, 422);
      }
      const owners = state.employees.filter(
        (e) => e.refId !== refId && e.status === 'active' && (e.roles || []).includes('Owner'));
      if ((employee.roles || []).includes('Owner') && !wanted.includes('Owner') && !owners.length) {
        throw new FixtureError('LAST_OWNER', 'Somebody has to be the owner. Give the role to somebody else first.', 409);
      }
      const from = (employee.roles || []).join(', ') || 'no role';
      employee.roles = wanted;
      recordAudit('Changed what somebody may do', employee.name,
        { detail: `${from} to ${wanted.join(', ') || 'no role'}` });
      return clone(employee);
    },

    /**
     * Move everything open from one person to another, or to nobody.
     *
     * ONE ACTION, NOT TWENTY-THREE. The case this exists for is somebody
     * leaving or going off sick, and doing it a thread at a time means it
     * gets half done. Returning the count matters: "moved 23" is checkable
     * against the number the screen showed a second earlier, and a silent
     * success on a bulk action is how people stop trusting bulk actions.
     */
    async reassignAll(fromRefId, toRefId) {
      await wait();
      const from = state.employees.find((e) => e.refId === fromRefId);
      if (!from) throw notFound('EMPLOYEE');
      const to = toRefId ? state.employees.find((e) => e.refId === toRefId) : null;
      if (toRefId && !to) throw notFound('EMPLOYEE');
      if (to && to.status !== 'active') {
        throw new FixtureError('VALIDATION_FAILED', 'That colleague cannot sign in, so work given to them goes nowhere.', 422);
      }
      if (fromRefId === toRefId) {
        throw new FixtureError('VALIDATION_FAILED', 'That is the same person.', 422);
      }
      const moving = state.eyeConversations.filter(
        (c) => c.status === 'open' && c.assignedTo?.refId === fromRefId);
      for (const conversation of moving) {
        conversation.assignedTo = to ? { refId: to.refId, name: to.name } : null;
      }
      recordAudit('Moved somebody\u2019s open work', from.name,
        { detail: `${moving.length} to ${to ? to.name : 'nobody'}` });
      return clone({ moved: moving.length, to: to ? { refId: to.refId, name: to.name } : null });
    },
    async roles() {
      await wait();
      return clone(state.roles);
    },

    /**
     * WHICH OF MY ROLES GRANTS WHAT.
     *
     * Separate from `team.roles()` on purpose: that one is the management
     * view and is gated on `roles.view`, while this answers a question about
     * yourself that nobody should need a permission to ask. An Agent who
     * cannot open the Team screen still has to be able to find out which
     * role to ask for.
     *
     * Returns only the roles the caller actually holds, so it is not the
     * catalogue by another name.
     */
    async myRoles() {
      await wait();
      const mine = new Set(F.ME.enterprise.roles ?? []);
      return clone(state.roles
        .filter((r) => mine.has(r.name))
        .map((r) => ({ name: r.name, description: r.description, permissions: r.permissions })));
    },
    async permissions() {
      await wait();
      return clone(F.PERMISSIONS);
    },
    async saveRole({ refId, name, description, permissions }) {
      await wait();
      if (refId) {
        const role = state.roles.find((r) => r.refId === refId);
        if (!role) throw notFound('ROLE');
        if (role.isSystem) throw new FixtureError('ROLE_IS_SYSTEM', 'A built-in role cannot be changed.', 409);
        Object.assign(role, { name, description, permissions });
        return clone(role);
      }
      const role = { refId: `rol-${Math.random().toString(36).slice(2, 8)}`, name, description, isSystem: false, employeeCount: 0, permissions };
      state.roles.push(role);
      return clone(role);
    },
  },

  /* --- the business ----------------------------------------------------- */

  enterprise: {
    /**
     * What the business has BOUGHT, derived from what it holds.
     *
     * Derived and not stored, so the two can never disagree: a product is
     * live when every feature it needs is on, `partial` when some are, and
     * `coming_soon` when it is not sold yet. A stored status plus a feature
     * list is two sources for one fact, and the stale one always wins the
     * argument in front of a customer.
     */
    async products() {
      await wait();
      const on = new Set(state.features.filter((f) => f.enabled).map((f) => f.key));
      return F.PRODUCTS.map((product) => {
        if (!product.features) return { ...product, status: 'coming_soon', missing: [] };
        const missing = product.features.filter((key) => !on.has(key));
        return {
          ...product,
          status: missing.length === 0 ? 'live' : missing.length === product.features.length ? 'off' : 'partial',
          missing,
        };
      });
    },

    async features() {
      await wait();
      return clone(state.features);
    },
    async requestFeature(key) {
      await wait();
      const feature = state.features.find((f) => f.key === key);
      if (!feature) throw notFound('FEATURE');
      feature.requested = true;
      return clone(feature);
    },
    async channels() {
      await wait();
      return clone(state.channels);
    },
    async providers() {
      await wait();
      return clone(F.PROVIDERS);
    },
    /**
     * ASKING TO DISCONNECT IS NOT DISCONNECTING.
     *
     * The channel keeps working for the whole window — messages still arrive,
     * replies still send — and only then is it torn down. Two reasons it is
     * not immediate: a disconnect is the one action here that cannot be
     * undone from this portal (reconnecting means Meta's OAuth flow and
     * whoever owns that page), and it is silent, so the business that did it
     * by accident finds out when somebody complains they were ignored.
     *
     * The window is a request, not a scheduled job, so the real backend keeps
     * the decision: staff can see it, cancel it, or refuse it.
     */
    async requestDisconnect(refId) {
      await wait();
      const channel = state.channels.find((c) => c.refId === refId);
      if (!channel) throw notFound('CHANNEL');
      if (channel.status !== 'connected') {
        throw new FixtureError('CHANNEL_NOT_CONNECTED', 'That channel is not connected.', 409);
      }
      /* Idempotent: asking twice does not move the deadline, or a double
       * click would buy a second day. */
      if (channel.disconnectRequestedAt) return clone(channel);
      channel.disconnectRequestedAt = new Date().toISOString();
      channel.offboardsAt = new Date(Date.now() + OFFBOARD_WINDOW_MS).toISOString();
      return clone(channel);
    },

    /** The point of the window. */
    async cancelDisconnect(refId) {
      await wait();
      const channel = state.channels.find((c) => c.refId === refId);
      if (!channel) throw notFound('CHANNEL');
      if (!channel.disconnectRequestedAt) {
        throw new FixtureError('NO_DISCONNECT_PENDING', 'Nothing is scheduled for that channel.', 409);
      }
      channel.disconnectRequestedAt = null;
      channel.offboardsAt = null;
      return clone(channel);
    },
    /**
     * What the business sees of its own AI configuration: names and providers,
     * never hints. A business must not be able to enumerate the platform's
     * keys from its own settings screen.
     */
  },

  /* --- the platform console --------------------------------------------- */

  platform: {
    async overview() {
      await wait();
      return clone(F.PLATFORM_OVERVIEW);
    },
    async enterprises({ cursor = null, status = null } = {}) {
      await wait();
      const rows = status ? state.platformEnterprises.filter((e) => e.status === status) : state.platformEnterprises;
      return page(rows, cursor);
    },
    async enterprise(refId) {
      await wait();
      const row = state.platformEnterprises.find((e) => e.refId === refId);
      if (!row) throw notFound('ENTERPRISE');
      return clone(row);
    },
    async setEnterpriseStatus(refId, status) {
      await wait();
      const row = state.platformEnterprises.find((e) => e.refId === refId);
      if (!row) throw notFound('ENTERPRISE');
      row.status = status;
      return clone(row);
    },
    async setFeature(refId, key, enabled) {
      await wait();
      const row = state.platformEnterprises.find((e) => e.refId === refId);
      if (!row) throw notFound('ENTERPRISE');
      row.features = enabled
        ? [...new Set([...row.features, key])]
        : row.features.filter((f) => f !== key);
      return clone(row);
    },
    async featureCatalogue() {
      await wait();
      return clone(F.FEATURES.map(({ key, name, description }) => ({ key, name, description })));
    },
    async staff() {
      await wait();
      return clone(F.STAFF);
    },
    async staffRoles() {
      await wait();
      return clone(F.STAFF_ROLES);
    },

    /* AI credentials. The secret goes in and never comes back out. */
    async credentials() {
      await wait();
      return clone(state.credentials);
    },
    async createCredential({ name, provider, model, secret }) {
      await wait();
      if (!name || !provider || !secret) {
        throw new FixtureError('VALIDATION_FAILED', 'A name, a provider and a key are all required.', 422);
      }
      if (state.credentials.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        throw new FixtureError('AI_CREDENTIAL_NAME_TAKEN', 'A key with that name already exists.', 409);
      }
      const created = {
        refId: `aic-${Math.random().toString(36).slice(2, 8)}`,
        name,
        provider,
        model: model || null,
        hint: secret.slice(-4),
        status: 'active',
        inUseBy: 0,
        createdAt: new Date().toISOString(),
      };
      state.credentials.push(created);
      return clone(created);
    },
    async updateCredential(refId, { name, model, status }) {
      await wait();
      const credential = state.credentials.find((c) => c.refId === refId);
      if (!credential) throw notFound('AI_CREDENTIAL');
      if (name !== undefined) credential.name = name;
      if (model !== undefined) credential.model = model || null;
      if (status !== undefined) credential.status = status;
      return clone(credential);
    },
    /** In place, keeping the id: every business points at this row. */
    async rotateCredential(refId, { secret }) {
      await wait();
      const credential = state.credentials.find((c) => c.refId === refId);
      if (!credential) throw notFound('AI_CREDENTIAL');
      if (!secret) throw new FixtureError('VALIDATION_FAILED', 'Paste the new key.', 422);
      credential.hint = secret.slice(-4);
      return clone(credential);
    },
    async aiSettings(enterpriseRefId) {
      await wait();
      return clone({
        chosen: state.aiSettings[enterpriseRefId] || null,
        /* Staff see the hint; the business does not. */
        options: state.credentials.map((c) => ({ refId: c.refId, name: c.name, provider: c.provider, hint: c.hint, status: c.status })),
        providers: F.AI_PROVIDERS,
      });
    },
    /**
     * ONLY STAFF CHOOSE A BUSINESS'S KEY, so the logic lives here now.
     *
     * It used to delegate to an `enterprise.chooseAi` that the business's own
     * settings screen called. That screen is gone: which provider and which
     * model satisfy the product is ours to change without asking, and a
     * customer who can read "gemini-2.5-flash" starts having opinions about
     * it. One writer left, one place it is written.
     */
    async assignAiSettings(enterpriseRefId, { credentialRefId, model }) {
      await wait();
      if (credentialRefId === null) {
        delete state.aiSettings[enterpriseRefId];
        return { chosen: null };
      }
      const credential = state.credentials.find((c) => c.refId === credentialRefId && c.status === 'active');
      if (!credential) throw notFound('AI_CREDENTIAL');
      state.aiSettings[enterpriseRefId] = {
        credentialRefId,
        credentialName: credential.name,
        provider: credential.provider,
        model: model || null,
        effectiveModel: model || credential.model,
        chosenKeyUnavailable: false,
        updatedAt: new Date().toISOString(),
        updatedBy: 'Platform Admin (staff)',
      };
      return clone({ chosen: state.aiSettings[enterpriseRefId] });
    },
    async chatSettings() {
      await wait();
      return clone(F.CHAT_SETTINGS);
    },
    async modelHealth() {
      await wait();
      return clone(F.MODEL_HEALTH);
    },
    async rateLimits() {
      await wait();
      return clone(F.RATE_LIMITS);
    },
  },
};
