/**
 * ══════════════════════════════════════════════════════════════════════════
 *  THE PAGE THAT IS NOT THERE
 * ══════════════════════════════════════════════════════════════════════════
 *
 * What was here was `<h1>404</h1>`. Twelve bytes, black on white, in the
 * browser's own default serif — the server's status line shown to a person
 * as though it were a sentence. It is the clearest example in this codebase
 * of the rule it breaks: no product puts its own plumbing on somebody's
 * screen and calls it a page.
 *
 * ─── IT TELLS A STRANGER NOTHING ─────────────────────────────────────────
 *
 * THIS IS THE PART THE FIRST VERSION GOT WRONG, and it was the interesting
 * mistake. That one helpfully listed four real screens by name — taken from
 * the nav, so it would never go stale — and quoted the address back. Shown
 * to somebody signed in, that is a kindness. Shown to ANYBODY WHO TYPES A
 * URL, it is a directory of the product handed to whoever asks, and the
 * people who type URLs at random are not looking for Today.
 *
 * A 404 is the most reachable page on any site: no session, no rate limit,
 * and it answers every address that does not exist. Whatever it knows, it
 * tells the world — so the version the world gets knows nothing. No screen
 * names, no product internals, no echo of what was asked for, and one door,
 * which is the front one. The signed-in version is free to be helpful,
 * because everything it could say is already on the nav beside it. See
 * `OUT` and `COPY` below; that split is the whole security story here.
 *
 * ─── WHAT IT DOES SAY ────────────────────────────────────────────────────
 *
 *   1. That the address is wrong and NOTHING HAS BROKEN. Those feel
 *      identical from the outside and lead to opposite actions: one is
 *      "check the link", the other is "wait and try again". A page that
 *      says "something went wrong" sends half the people who read it to sit
 *      and wait for a screen that was never coming.
 *   2. One way out, which is a door rather than a list.
 *
 * ─── IT DOES NOT ASK FOR A PASSWORD ──────────────────────────────────────
 *
 * Which is why it does not boot through `page()`. That calls
 * `requireSignIn`, which redirects anybody without a session to sign-in —
 * so a dead link sent to somebody signed out would have demanded a password
 * and then dropped them on Today, never once mentioning that the address
 * does not exist. They would think the link worked, and the one fact this
 * page exists to deliver would be the one thing it never said.
 *
 * ─── ONE MODULE, TWO PORTALS ─────────────────────────────────────────────
 *
 * Built from one function for the reason `questionRow` moved into
 * `finding.js`: two copies of a screen nobody looks at twice is exactly the
 * pair that drifts, and the half that drifts is the half nobody notices for
 * a year.
 */

import { makeSession } from './session.js';
import { renderShell } from './shell.js';
import { el, mount, card } from './ui.js';

const NS = 'http://www.w3.org/2000/svg';

function svg(tag, attrs = {}, kids = []) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null) node.setAttribute(k, String(v));
  for (const kid of [].concat(kids)) if (kid) node.appendChild(kid);
  return node;
}

/*
 * ─── THE PICTURE ─────────────────────────────────────────────────────────
 *
 * A SIGN IN AN EMPTY PLACE, which is what a 404 is. The enterprise portal
 * gets a board on a post in a desert; the console gets an island in an
 * otherwise empty sea. Same drawing, same grammar, different emptiness —
 * and the number lives ON THE BOARD, which is the one place a status code
 * is honestly at home. It is a sign, not a headline.
 *
 * STROKE AND `currentColor`, NO PALETTE, exactly as the icon set does it.
 * That is not a shortcut: it means this file knows nothing about light
 * mode, dark mode or the theme toggle, and cannot fall out of step with any
 * of them. The only variation is opacity, which is safe in both.
 *
 * DRAWN SPARE ON PURPOSE. The standing note on this product's design is
 * that it must not look machine-made, and the fastest way to fail that is a
 * jolly illustration on an error page. This is a line drawing at the weight
 * of the icon set, closer to a diagram than a cartoon, and it sits quiet
 * under the sentence rather than performing above it.
 *
 * `aria-hidden`, and the heading says the same thing in words. A screen
 * reader gets nothing from a described dune.
 */
function artwork(kind) {
  const line = (attrs) => svg('path', {
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.5,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    ...attrs,
  });

  /*
   * GROUND AT 120 IN BOTH SCENES, so the two drawings sit at the same
   * height in the same box and the portals do not feel like two products.
   * Every hill starts and ends ON that line: an arc that floats above it
   * reads as a bridge, which cost the first attempt — two dunes crossing
   * the horizon and each other, ending in a corner at the right edge.
   */
  const GROUND = 120;

  /*
   * Where the post is planted: on the sand, or in the island.
   *
   * 108 and not 103, which is arithmetic rather than taste. The island is
   * a quadratic from (66,120) through (100,95) to (134,120), so its crest
   * at x=100 is y = 0.25·120 + 0.5·95 + 0.25·120 = 107.5 — NOT 95, which
   * is the control point and a place the curve never reaches. Planting at
   * 103 left the post hanging four pixels above its own island.
   */
  const base = kind === 'island' ? 108 : GROUND;

  const scene = kind === 'island'
    ? [
        /* One island, small enough to be lonely, and nothing else on it. */
        line({ d: `M66 ${GROUND}Q100 95 134 ${GROUND}`, opacity: 0.5 }),
        /* Sea, in three passes that thin as they go out. Each is a run of
           swells rather than one wave, so the water reads as water and not
           as a border. */
        line({ d: `M10 ${GROUND}h46`, opacity: 0.3 }),
        line({ d: `M144 ${GROUND}h46`, opacity: 0.3 }),
        line({ d: 'M24 131q9-6 18 0t18 0 18 0 18 0 18 0 18 0 18 0', opacity: 0.22 }),
        line({ d: 'M46 142q9-5 18 0t18 0 18 0 18 0 18 0', opacity: 0.13 }),
      ]
    : [
        /* The horizon, whole and uninterrupted — it is the only straight
           line in the drawing and it is what makes the rest read as ground. */
        line({ d: `M10 ${GROUND}h180`, opacity: 0.32 }),
        /* Two dunes, well clear of the post on either side, both returning
           to the horizon rather than running off the edge. */
        line({ d: `M16 ${GROUND}Q46 97 76 ${GROUND}`, opacity: 0.22 }),
        line({ d: `M122 ${GROUND}Q152 104 184 ${GROUND}`, opacity: 0.22 }),
        /* One stone, on the flat between the left dune and the post — at
           150 it sat halfway up the right dune and read as a lump in it. */
        line({ d: `M84 ${GROUND}q5-5 10 0`, opacity: 0.28 }),
      ];

  /*
   * THE SIGN. One group, rotated once, rather than a skewed rectangle with
   * a separately rotated label — which is two descriptions of the same
   * tilt, and they drift the moment either is touched.
   *
   * Three degrees off true. A sign perfectly square to the world is a sign
   * somebody is maintaining.
   */
  const board = svg('g', { transform: 'rotate(-3 100 52)' }, [
    line({ d: 'M70 40h60v24H70Z', opacity: 0.8 }),
    svg('text', {
      x: 100, y: 57, 'text-anchor': 'middle', fill: 'currentColor',
      'font-size': 15, 'font-weight': 600, 'letter-spacing': 2, opacity: 0.85,
    }, document.createTextNode('404')),
  ]);

  return svg('svg', {
    class: 'notfound-art',
    viewBox: '0 0 200 152',
    width: 200,
    height: 152,
    role: 'presentation',
    'aria-hidden': 'true',
    focusable: 'false',
  }, [
    ...scene,
    /* The post, planted, drawn after the ground so it sits in front. */
    line({ d: `M100 ${base}V64`, opacity: 0.5 }),
    board,
  ]);
}

/*
 * ══ TWO AUDIENCES, AND ONLY ONE OF THEM HAS SAID WHO THEY ARE ══════════
 *
 * Signed in, we are talking to somebody whose session we issued, inside a
 * shell that already names their screens. Telling them this one does not
 * exist, and offering the screen they probably wanted, costs nothing: they
 * can read every one of those names off the nav beside it.
 *
 * SIGNED OUT, WE ARE TALKING TO A STRANGER WHO TYPED SOMETHING. The first
 * build answered them with four real screen names lifted from the nav and
 * the path they had asked for, quoted back. That is a map. Somebody trying
 * addresses to see what a product is made of learns more from a helpful
 * 404 than from any page they are allowed to open, and every name it hands
 * over is a name they did not have to guess. So the signed-out page is the
 * SAME PAGE on both portals, word for word: no screen names, no product
 * internals, no echo of what was asked for, and exactly one way out.
 *
 * The drawing is the one thing that differs, and a drawing names nothing.
 */
const OUT = {
  title: 'That page does not exist',
  line: 'Nothing is broken \u2014 there is just no page at this address. It was '
    + 'probably renamed, or the link picked up a stray character on its way here.',
  home: '/index.html',
  text: 'Back to the start',
};

const COPY = {
  enterprise: {
    art: 'desert',
    title: 'That screen does not exist',
    line: 'Nothing is broken \u2014 there is just no screen at that address. '
      + 'It was probably renamed, or the link picked up a stray character on its way here.',
    inHome: 'app/today.html',
    inText: 'Go to Today',
  },
  staff: {
    art: 'island',
    title: 'That console screen does not exist',
    line: 'Nothing is broken \u2014 there is just no screen at that address in the '
      + 'platform console. It was probably renamed, or the link picked up a stray '
      + 'character on its way here.',
    inHome: 'app/overview.html',
    inText: 'Go to the overview',
  },
};

export function renderNotFound(portal) {
  const copy = COPY[portal];
  const session = makeSession(portal);
  const me = session.get()?.me ?? null;

  if (me) {
    /*
     * SIGNED IN: THE WHOLE SHELL. The nav is the real answer to "how do I
     * get out of here", and a 404 that throws away the navigation strands
     * somebody who was one letter from where they meant to be.
     *
     * NO PANEL, AND THE SENTENCE IS THE SUBTITLE. The first version wrapped
     * this in `panel(copy.title, …)` under a shell whose title was already
     * `copy.title`, so the screen said "That screen does not exist" twice,
     * forty pixels apart, in two different sizes — and the subtitle and
     * the first paragraph then said the same thing as each other as well.
     * Four lines to carry two facts. No probe caught it; a screenshot did.
     */
    const host = renderShell({ portal, me, title: copy.title, subtitle: copy.line });
    mount(host, el('div.notfound-in', [
      artwork(copy.art),
      el('div', el('a.btn.quiet', { href: `/${copy.inHome}`, text: copy.inText })),
    ]));
    return;
  }

  /*
   * SIGNED OUT: NO SHELL AT ALL. Drawing a nav nobody can use, around a
   * name we do not know, is a worse lie than the bare 404 was — and it
   * is the leak described at the top of this file.
   */
  document.title = OUT.title;
  mount(document.body, el('div.notfound', card(null, null, el('div.notfound-card', [
    artwork(copy.art),
    el('h1', OUT.title),
    el('p.notfound-line', OUT.line),
    /*
     * AN ANCHOR, NOT A BUTTON, AND THE ONE PLACE IT MATTERS MOST.
     *
     * This control does exactly one thing — navigate — so it is a link.
     * A `button()` with `location.href` inside it looks identical and loses
     * every affordance a link has: no middle-click, no open-in-new-tab, no
     * address in the status bar before you commit, nothing for a crawler
     * reconciling the dead link that brought somebody here. On the one page
     * in the product a stranger is most likely to arrive at from outside,
     * that is the wrong trade. It also makes the destination readable from
     * the DOM, which is how `notfound.probe.html` proves this page does not
     * link to another 404.
     */
    el('div', el('a.btn.quiet', { href: OUT.home, text: OUT.text })),
  ]))));
}
