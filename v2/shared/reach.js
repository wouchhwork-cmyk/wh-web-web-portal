/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  THE FAR END OF THE HANDOFF — where platform staff arrive.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * The staff console and a business's portal are two origins. That is not an
 * artefact of the dev server; it is the reason this page exists. A session
 * for one is not a session for the other and the browser will not hand
 * either across, so platform staff cannot simply BE inside a customer's
 * portal. They are sent here carrying a token, and a token is a thing that
 * can be refused, expired and written down.
 *
 * WHAT IT DOES AND NOTHING MORE: spends the token, writes the session, and
 * goes to Today. It draws no chrome of its own — not even a nav — because
 * everything it could offer somebody who lands here WITHOUT a working token
 * would be a door into a business's portal offered to whoever is holding
 * the address bar. The only things on the failure page are what went wrong
 * and the way back to the console.
 *
 * THE TOKEN LEAVES THE ADDRESS BAR AS SOON AS IT IS SPENT. It is a live way
 * into somebody's account for its minute; leaving it in the history, in a
 * back-button press and in anything that reads `document.referrer` is how a
 * short-lived credential becomes a long-lived one. `replaceState` before the
 * redirect is the cheapest honest thing available here.
 */
import { CONFIG } from './config.js';
import { data } from './data/index.js';
import { makeSession } from './session.js';
import { el, mount } from './ui.js';

const host = document.getElementById('r');
const token = new URLSearchParams(location.search).get('t');

const dead = (heading, line) => mount(host, [
  el('h1', heading),
  el('p', line),
  /* The console, not this portal's sign-in. Whoever is here came from the
     staff side; sending them to a business's sign-in page would be offering
     a stranger the wrong door and a support person a dead end. */
  el('p', el('a.actbtn.quiet', { href: `${CONFIG.portals.staff}/app/businesses.html` },
    'Back to the staff console')),
]);

if (!token) {
  dead('Nothing to go on', 'This page is the far end of a handoff from the staff console, '
    + 'and it was opened without one.');
} else {
  try {
    const result = await data.auth.reachIn(token);
    const session = makeSession('enterprise');
    session.clear();
    session.set({
      me: result.me,
      enterpriseRefId: result.enterprise?.enterpriseRefId ?? null,
      accessToken: result.accessToken,
    });
    history.replaceState(null, '', '/reach.html');
    location.replace('/app/today.html');
  } catch (error) {
    /*
     * THE API'S OWN SENTENCE, because it is the one that says which of the
     * two things went wrong — a token that is not ours, or one that is ours
     * and is late. Those have different answers (look again at where the
     * link came from; press the button again) and a single "could not reach
     * in" hides the difference.
     */
    dead('That did not let us in', error?.message
      || 'The handoff could not be completed. Start again from the staff console.');
  }
}
