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
import { renderShell, requireSignIn, setTitle } from './shell.js';
import { el, mount, note, button } from './ui.js';

/*
 * SOMETHING IN THE SHAPE OF THE ANSWER, WHILE THE ANSWER IS FETCHED.
 *
 * `renderShell` returns instantly and `draw` is async, so between the two
 * there is a frame — on a slow connection, several seconds — where the nav,
 * the bar and the page title are all drawn and the body of the screen is a
 * blank rectangle. A blank rectangle is indistinguishable from a screen that
 * has finished loading and has nothing on it, which is the one message this
 * product must never send by accident: half its screens exist to say
 * "nobody is waiting", and that is good news somebody should be able to
 * trust.
 *
 * TWO CARDS, NOT A SPINNER. A spinner says "wait"; a skeleton says "wait,
 * and it will look like this", which stops the page jumping when the content
 * lands because the space was already the right height.
 *
 * It is NOT announced. `aria-busy` on the region is the whole message for a
 * screen reader — reading out six grey rectangles is worse than silence —
 * and the real content, when it arrives, is in the same element.
 *
 * Every screen in this product fills its host with `mount()`, which replaces
 * the children; none of them append. That is what makes this safe to put
 * here rather than in each of the thirty-two screens.
 */
function skeleton() {
  const line = (cls = '') => el(`div.skel.skel-line${cls}`);
  const card = (rows) => el('div.card', [
    el('div.skel.skel-line.w-40', { style: 'height:16px;margin-bottom:18px' }),
    ...Array.from({ length: rows }, (_, i) => line(i % 3 === 2 ? '.w-60' : i % 2 ? '.w-80' : '')),
  ]);
  return el('div', { 'aria-busy': 'true', 'aria-label': 'Loading' }, [card(4), card(3)]);
}

export function page({ portal, title, subtitle, eyebrow, actions, notices = false }, draw) {
  const session = makeSession(portal);
  const me = requireSignIn(session);
  if (!me) return; // redirecting

  const host = renderShell({ portal, me, title, subtitle, eyebrow, actions, notices });
  mount(host, skeleton());
  /*
   * A SCREEN THAT THROWS ON THE WAY UP MUST NOT KEEP PRETENDING TO LOAD.
   *
   * This was `void draw(...)`. Anything that threw outside a `loading()`
   * call — a helper used above its own declaration, a parameter the screen
   * read before checking, a data method renamed under it — became an
   * unhandled rejection, and the two grey skeleton cards stayed on screen
   * with `aria-busy` set. Forever. Which reads as a slow connection, so
   * the person waits, and keeps waiting, for a page that is never coming.
   *
   * A RELOAD, NOT A RE-RUN. `loading()` offers to ask again because what
   * failed there is one request. What failed here is the screen's own body,
   * half of it already run — calling it a second time over the wreckage of
   * the first is guesswork. At boot there is nothing on screen to lose, so
   * starting over is both the honest answer and the cheap one.
   */
  Promise.resolve()
    /*
     * `setTitle` TRAVELS WITH THE REST. A detail screen cannot know its own
     * name before the fetch returns, and reaching into shell.js for the one
     * function that fixes that is a thing two screens had worked out
     * separately and a third had not. It is part of the bag now.
     */
    .then(() => draw({ host, me, session, setTitle }))
    .catch((error) => {
      const failure = note('bad', 'This screen did not finish loading.');
      failure.classList.add('failed');
      failure.setAttribute('role', 'alert');
      mount(host, el('div.retry', [
        failure,
        button('Reload the page', () => location.reload(), 'quiet.sm'),
      ]));
      console.error(error);
    });
}

/** The ?key= a detail screen was opened with. */
export function param(name) {
  return new URL(location.href).searchParams.get(name);
}

export function go(href) {
  location.href = href;
}
