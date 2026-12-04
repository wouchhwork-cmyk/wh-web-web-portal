/**
 * The one place that talks to the API.
 *
 * Everything goes through request(): it attaches the token, unwraps the
 * response envelope, and turns an error envelope into a thrown ApiError whose
 * message is already fit to show a person.
 *
 * Carried over from the v1 client because each line was paid for once:
 * single-flight refresh, the enterprise-scoped refresh query, credentialed
 * fetch for the httpOnly cookie, and retrying ONLY an expired access token.
 * What is new is that it is per-portal — see makeSession.
 */
import { CONFIG } from './config.js';

/** Thrown for any non-2xx, carrying the API's machine-readable code. */
export class ApiError extends Error {
  constructor(message, code, status, details) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details ?? [];
  }
}

/**
 * A listing that never stops handing back a cursor stops here.
 *
 * Twenty pages of the largest page size is far more than any screen using this
 * has rows, so reaching it means a bug at one end or the other — and looping
 * forever is the one outcome worse than showing a short list.
 */
const MAX_PAGES_FOLLOWED = 20;

export function makeApi(session, { loginPath }) {
  /**
   * SINGLE-FLIGHT, deliberately: a page firing four requests at once gets four
   * 401s, and four parallel refreshes would be four sessions' worth of work to
   * reach the same token. Everyone waits on the first.
   *
   * The refresh cookie is NOT rotated by the API, so a retry after a failed
   * refresh is safe — there is no burnt token to lose.
   */
  let refreshInFlight = null;

  async function attemptRefresh() {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      try {
        const refId = session.enterpriseRefId();
        const query = refId ? `?enterpriseRefId=${encodeURIComponent(refId)}` : '';
        const result = await request(`/auth/refresh${query}`, {
          method: 'POST',
          skipRefresh: true,
        });
        session.set({ accessToken: result.data.accessToken });
        return true;
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
    return refreshInFlight;
  }

  async function request(path, options = {}) {
    const current = session.get();
    const headers = { Accept: 'application/json' };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (current?.accessToken) headers.Authorization = `Bearer ${current.accessToken}`;

    let response;
    try {
      response = await fetch(CONFIG.apiBaseUrl + path, {
        method: options.method ?? 'GET',
        headers,
        // The refresh token is an httpOnly cookie. Without this the browser
        // never sends it and /auth/refresh can never work.
        credentials: 'include',
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      });
    } catch {
      throw new ApiError(
        `Could not reach the API. Is it running on ${CONFIG.apiBaseUrl}?`,
        'NETWORK_ERROR',
        0,
      );
    }

    // 204 and friends carry nothing to parse.
    const text = await response.text();
    const payload = text ? JSON.parse(text) : null;

    if (!response.ok) {
      const error = payload?.error ?? {};

      // ONLY an expired access token is retryable. A revoked session or a
      // permission denial must surface as itself — retrying those would loop.
      const retryable =
        response.status === 401 &&
        error.code === 'AUTH_TOKEN_EXPIRED' &&
        !options.skipRefresh &&
        !options.retried;

      if (retryable) {
        if (await attemptRefresh()) return request(path, { ...options, retried: true });
        // The refresh token is gone or revoked too: this session is over.
        session.clear();
        if (!window.location.pathname.endsWith(loginPath)) window.location.href = loginPath;
      }

      throw new ApiError(
        error.message ?? 'Request failed.',
        error.code ?? 'UNKNOWN',
        response.status,
        error.details,
      );
    }

    return { data: payload?.data ?? null, meta: payload?.meta ?? null };
  }

  /**
   * Every page of a paginated listing, followed to the end.
   *
   * For screens that genuinely want the whole set — the team table, an
   * assignee picker — where paging the UI would be worse than one longer load.
   * Lists that can grow without bound (conversations, customers) must NOT use
   * this; they page properly.
   */
  async function requestAll(path, options) {
    const items = [];
    let cursor = null;
    for (let page = 0; page < MAX_PAGES_FOLLOWED; page += 1) {
      const sep = path.includes('?') ? '&' : '?';
      const suffix = cursor === null ? '' : `${sep}cursor=${encodeURIComponent(cursor)}`;
      const result = await request(path + suffix, options);
      items.push(...(result.data ?? []));
      const page_ = result.meta?.pagination;
      if (!page_?.hasMore || !page_.nextCursor) return items;
      cursor = page_.nextCursor;
    }
    return items;
  }

  /** For protected pages: bounce to this portal's login if there is no token. */
  function requireSession() {
    const current = session.get();
    if (!current?.accessToken) {
      window.location.href = loginPath;
      return null;
    }
    return current;
  }

  return { request, requestAll, requireSession, ApiError };
}
