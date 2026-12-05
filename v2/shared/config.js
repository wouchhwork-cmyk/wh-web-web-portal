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
  enquiryEmails: {
    contact: 'Support@wouchh.com',
    help: 'Help@wouchh.com',
    careers: 'Careers@wouchh.com',
  },
};
