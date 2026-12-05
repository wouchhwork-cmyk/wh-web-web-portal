/**
 * Who is signed in, per portal.
 *
 * NAMESPACED BY PORTAL, which the old client did not do and now must.
 * In production the two portals sit on different domains and get separate
 * storage for free. In development they are both localhost, which is one
 * origin and therefore one sessionStorage — so without a namespace, signing
 * into the staff portal would overwrite an enterprise session in the other
 * tab, and each would then send the other's token.
 *
 * It is also a real requirement rather than a dev convenience: a staff member
 * may be signed into the staff portal AND into a business through the
 * enterprise portal at the same time, holding two different scoped tokens.
 */
const KEY = (portal, name) => `wouchh.${portal}.${name}`;

/**
 * Bump this when the stored `me` gains a field the chrome reads.
 *
 * A SESSION IS A SNAPSHOT, and an old one does not grow new fields. When the
 * account menu started reading `me.person`, every tab already signed in kept
 * rendering a session written before that existed — initials "B&" over the
 * business's name, which looks like a bug and is really just yesterday's
 * shape. Rather than teach every screen to cope with every past shape, a
 * mismatched version signs you out: the sign-in is two fields and the
 * alternative is a portal that half-works until somebody thinks to clear it.
 */
const SHAPE = 3;

export function makeSession(portal) {
  const read = (name) => {
    try {
      return JSON.parse(sessionStorage.getItem(KEY(portal, name)) || 'null');
    } catch {
      return null;
    }
  };
  const write = (name, value) =>
    sessionStorage.setItem(KEY(portal, name), JSON.stringify(value));

  /* Checked once per page, before anything reads the session. */
  const stored = read('session');
  if (stored && stored.shape !== SHAPE) {
    sessionStorage.removeItem(KEY(portal, 'session'));
    sessionStorage.removeItem(KEY(portal, 'pending'));
  }

  return {
    portal,
    get: () => read('session'),
    set: (patch) => write('session', { ...(read('session') ?? {}), ...patch, shape: SHAPE }),
    clear: () => {
      sessionStorage.removeItem(KEY(portal, 'session'));
      sessionStorage.removeItem(KEY(portal, 'pending'));
    },
    getPending: () => read('pending'),
    setPending: (value) => write('pending', value),

    /**
     * The business this token is scoped to.
     *
     * Refresh NEEDS this: `/auth/refresh` only resolves employment when the
     * query names an enterprise, so refreshing without it returns a token with
     * `enterpriseId` null and every scoped route then 403s. Stored flat so it
     * is readable before any page has re-read `/auth/me`.
     */
    enterpriseRefId: () => {
      const s = read('session');
      if (!s) return null;
      return s.enterpriseRefId ?? s.me?.enterprise?.refId ?? null;
    },
  };
}
