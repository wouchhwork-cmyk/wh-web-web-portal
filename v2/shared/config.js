/**
 * The only file that changes between environments.
 *
 * Kept as an ES module rather than a window global: both portals import it, and
 * a global would mean whichever script tag ran last decided the API base.
 */
export const CONFIG = {
  /**
   * 'fixtures' | 'http' — which implementation `shared/data/` hands the pages.
   *
   * The whole prototype runs on 'fixtures'. Flipping it to 'http' is the only
   * change integration needs in page code, and it fails loudly rather than
   * falling back, because a portal quietly serving invented data is worse than
   * one that does not load.
   */
  dataSource: 'fixtures',

  /**
   * Must be an origin the API allows in CORS_ORIGINS, and the page must be
   * served from one too — the refresh token is an httpOnly cookie, so every
   * request is credentialed and the browser refuses a mismatched origin.
   */
  apiBaseUrl: 'http://localhost:3000/api/v1',

  /**
   * WHERE EACH PORTAL LIVES, because one of them has to send somebody to the
   * other and a relative path cannot cross an origin.
   *
   * The two portals are two origins on purpose — a separate domain in
   * production and a separate port here — so that a session for one is not a
   * session for the other. That is the property the staff reach-in depends
   * on: platform staff cannot be signed into a business's portal by holding
   * the staff console's session, because the browser will not hand it over.
   * They have to be sent through the front door with a token, which is a
   * thing that can be refused, expired and written down.
   *
   * Here rather than in the screen that navigates, because the day these
   * move is the day every hardcoded copy of them is wrong, and the one that
   * is wrong quietly is a support tool that lands on a 404.
   */
  portals: {
    enterprise: 'http://localhost:5174',
    staff: 'http://localhost:5175',
  },

  /**
   * HOW LONG A REACH-IN HANDOFF TOKEN IS GOOD FOR, in seconds.
   *
   * It is spent the moment it arrives — the portal exchanges it for a
   * session on load — so this is not a session length. It is how long the
   * URL in somebody's address bar is still a way into a customer's account,
   * which is the number that matters if it is pasted into a chat window.
   */
  reachTokenSeconds: 60,

  /**
   * How long a channel keeps working after somebody asks to disconnect it.
   *
   * One number, here, because two would disagree: the screen promises a
   * window and the backend enforces it, and the day they differ is the day a
   * business is told it has a day and has an hour.
   */
  channelOffboardHours: 24,

  /**
   * How long before a channel's permission lapses the portal starts saying
   * so, in days.
   *
   * ONE NUMBER FOR BOTH HALVES OF THE SENTENCE. The Connected accounts
   * screen warned above the table on a fortnight and tinted the column on a
   * fortnight, and they were two unrelated literals that happened to agree.
   * The day somebody widened one, the banner and the row it points at would
   * have been describing different accounts.
   */
  channelExpiryWarningDays: 14,

  /**
   * Money, in one place.
   *
   * A pipeline screen prints currency and a prototype that hardcodes a symbol
   * is a prototype that ships to one country. The business's own currency
   * will come down with the enterprise; this is the fallback until it does.
   */
  currency: { code: 'GBP', symbol: '\u00a3', locale: 'en-GB' },

  /**
   * Meta's reply windows, in hours, mirrored from what the platform enforces.
   *
   * Here rather than in a screen because four screens reason about them and
   * the day they disagree is the day the portal tells somebody they have time
   * they do not have.
   */
  /*
   * WHAT META PERMITS US TO SEND. A limit on this product, not on the
   * business: after `dmHours` Instagram stops accepting a DM sent through any
   * API, ours included. The account itself can still reply in the Instagram
   * app at any time. Nothing here is a customer-facing deadline, and nothing
   * built on it belongs at the top of a screen — see `service` below.
   */
  replyWindow: { dmHours: 24, humanAgentHours: 168, privateReplyDays: 7, closingSoonHours: 6 },

  /*
   * HOW LONG A STORY LIVES, which is a third clock and must stay one.
   *
   * It is 24 hours, the same number as `replyWindow.dmHours`, and the two
   * have nothing to do with each other. The reply window is a limit on this
   * product; a story's lifetime is Instagram deleting a thing for everybody,
   * the account that posted it included — which makes it the customer's fact
   * and fair to lead a screen with.
   *
   * DO NOT BIND THIS TO `replyWindow`. They coincide today. If Meta moved the
   * DM window to 48 hours, every story page would quietly start claiming
   * stories last two days.
   */
  story: { lifetimeHours: 24 },

  /*
   * WHAT THE CUSTOMER EXPECTS, which is the clock the product actually runs
   * on. Independent of any platform: somebody who messaged two days ago has
   * waited two days whatever the API allows.
   *
   * `expectWithinHourShare` is the published figure for how many people
   * expect an answer inside the hour. `overdueHours` is not a platform rule —
   * it is the point most people stop expecting one at all.
   */
  service: { overdueHours: 24, expectWithinHourShare: 0.33 },

  /**
   * WHEN A PLACE IS CARRYING MORE THAN ITS SHARE.
   *
   * A finding lands somewhere — on three of our posts, across eighteen
   * accounts — and the question somebody opens it to answer is "where do I
   * go first". Without a baseline that question is answered by eye, which
   * means it is answered by whichever row is at the top.
   *
   * EXPECTED IS AN EVEN SHARE, and that is the whole of the definition. If
   * a finding touched eighteen accounts, each would be expected to carry a
   * eighteenth of it; a place carrying twice that is carrying twice what it
   * would if the thing were spread evenly. There is no history in it and it
   * does not pretend there is — an account's own normal rate of talking
   * about this business is a number we do not hold, and inventing one would
   * be a forecast dressed as a measurement.
   *
   * THE FLOOR IS WHY IT DOES NOT CRY WOLF. Over four places, one with two
   * and the rest with one is "twice expected" and is nothing at all. Under
   * `hotFloor` a place is never flagged however extreme the ratio, because
   * small numbers produce extreme ratios and a banner that fires on noise
   * gets ignored within a week — which costs more than never having built
   * it.
   */
  concentration: { hotTimes: 2, hotFloor: 3 },

  /** The floor the API enforces. Every password field reads it. */
  minPasswordLength: 12,

  /**
   * Invitations.
   *
   * A LIVE INVITATION IS A LIVE CREDENTIAL, so it expires. Seven days
   * survives a holiday and still stops a forwarded email working a month
   * later. The invitee sets their own password when they accept — nobody
   * else ever knows it, which is what makes "this reply came from Jo"
   * evidence rather than an assumption.
   */
  invite: { expiryDays: 7 },

  /** Shown on the code screen while OTP_REALTIME_ENABLED=false. Blank it for real delivery. */
  devOtpHint: '000000',

  /**
   * The public inboxes, one per form, keyed by the enquiry kind the form
   * submits.
   *
   * ONE ADDRESS PER KIND, NOT ONE SHARED ONE. Somebody who writes rather than
   * using the form should land in the same queue the form would have put them
   * in — otherwise the address quietly undoes the routing the kind exists to
   * do, and support, help and applications arrive in one pile.
   *
   * Keyed by `ENQUIRY_KINDS`. A kind without an address here renders no
   * address rather than a wrong one.
   */
  /**
   * The address a signed-in business writes to, whatever the screen.
   *
   * DELIBERATELY NOT `enquiryEmails.help`. The three public addresses exist
   * to route strangers — somebody who has not told us who they are, and
   * whose mail has to land in the right pile on the strength of which form
   * they used. A customer inside the portal is already known, already has a
   * ticket history, and should have one address to remember rather than a
   * decision to make about which of ours their question belongs to.
   */
  portalSupportEmail: 'support@wouchh.com',

  enquiryEmails: {
    contact: 'support@wouchh.com',
    help: 'help@wouchh.com',
    careers: 'careers@wouchh.com',
  },
};
