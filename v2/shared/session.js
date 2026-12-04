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

  return {
    portal,
    get: () => read('session'),
    set: (patch) => write('session', { ...(read('session') ?? {}), ...patch }),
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
