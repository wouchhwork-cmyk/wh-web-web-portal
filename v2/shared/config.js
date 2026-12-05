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
   * The address printed on the public Contact page.
   *
   * A PLACEHOLDER, AND DELIBERATELY AN UNDELIVERABLE ONE. `.example` is
   * reserved by RFC 2606 and can never belong to anybody, so a page that ships
   * with this still in it fails visibly rather than sending somebody's enquiry
   * to a domain we do not own. Replace it with the real inbox.
   */
  contactEmail: 'hello@wouchh.example',
};
