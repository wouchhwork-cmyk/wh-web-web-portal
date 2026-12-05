/**
 * Page boot. Four lines of ceremony every screen would otherwise repeat:
 * find the session, bounce if there isn't one, draw the chrome, hand back the
 * element to draw into.
 *
 * Pages stay files rather than routes on purpose. There is no router, no
 * bundler and no build step, so a screen is one HTML file you can open — which
 * is the property that makes this prototype cheap to throw away, and the whole
 * reason it is allowed to be this plain.
 */

import { makeSession } from './session.js';
import { renderShell, requireSignIn } from './shell.js';

export function page({ portal, title, subtitle, actions, notices = false }, draw) {
  const session = makeSession(portal);
  const me = requireSignIn(session);
  if (!me) return; // redirecting

  const host = renderShell({ portal, me, title, subtitle, actions, notices });
  void draw({ host, me, session });
}

/** The ?key= a detail screen was opened with. */
export function param(name) {
  return new URL(location.href).searchParams.get(name);
}

export function go(href) {
  location.href = href;
}
