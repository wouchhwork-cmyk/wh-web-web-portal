/**
 * A PICTURE OF THE PRODUCT, DRAWN IN THE PRODUCT'S OWN PARTS.
 *
 * Every marketing page worth copying — Linear, Attio, Raycast, Stripe —
 * leads with the actual interface. Ours led with four abstract SVG banners,
 * which is what a page puts up when there is nothing to show yet, and a
 * stranger reads it exactly that way.
 *
 * NOT A SCREENSHOT. A PNG of the portal would be stale the first time a
 * colour token moved, it would be wrong in dark mode, it would be soft on a
 * retina display unless somebody remembered to export at 2x, and it could
 * not be read by anything but an eye. This is the real markup with the real
 * tokens, so it restyles itself along with the product and costs one HTTP
 * request fewer than the banner it replaced.
 *
 * IT IS DECORATION, AND IT SAYS SO. The whole thing is `aria-hidden` behind
 * one honest label: a screen reader gets "a preview of the portal" rather
 * than a hundred fragments of fake handle and fake count read out as though
 * somebody could act on them. The figures are the same fixture numbers the
 * portal itself shows, so the page is not inventing evidence either.
 *
 * SCOPED `shot-` NAMES THROUGHOUT. It borrows the product's tokens, never
 * its classes: a `.thread` in here would inherit every inbox rule written
 * for the next two years. See the `.postdate` and `.eyebrow` collisions for
 * what the other choice costs.
 */

import { el } from './ui.js';

const NAV = [
  { label: 'Today', on: true },
  { label: 'Signals' },
  { label: 'Inbox' },
  { label: 'Mentions' },
  { label: 'Our posts' },
  { label: 'Workload' },
];

/* The same figures Today shows, because a marketing page that invents its
   own numbers is a marketing page that will eventually contradict the
   product sitting next to it in a demo. */
const FIGURES = [
  { n: '3.6M', k: 'followers waiting', lead: true },
  { n: '10', k: 'nobody owns' },
  { n: '£73.2k', k: 'in open offers' },
];

const ROWS = [
  { who: '@l.varga', what: 'Press enquiry — can somebody call me today', mood: 'happy', meta: '16.4k · 55m waiting', on: true },
  { who: '@dani.l', what: 'Allergens · nuts', mood: 'flat', meta: '9.8k · 2h waiting' },
  { who: '@aisha.noor', what: 'The Bristol opening · hours', mood: 'happy', meta: '3.1k · 10h waiting' },
  { who: '@benj_makes', what: 'Delivery and tracking · address change', mood: 'bad', meta: '2.4k · 38m waiting' },
];

/* The date is TODAY'S, not a date somebody typed in once. A mockup with a
   stale date is the tell that gives away every faked screenshot, and this
   one costs two lines to get right for as long as the page exists. */
function today() {
  return new Date().toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long',
  });
}

export function appShot() {
  return el('div.shot', { 'aria-hidden': 'true' }, [
    el('div.shot-bar', [
      el('div.shot-dots', [el('i'), el('i'), el('i')]),
      el('div.shot-addr', 'Brew & Bloom · portal'),
    ]),
    el('div.shot-body', [
      el('div.shot-rail', NAV.map((item) =>
        el(`div.shot-nav${item.on ? '.on' : ''}`, [el('span.shot-ico'), el('span', item.label)]))),
      el('div.shot-main', [
        el('div.shot-head', [
          el('div.shot-kick', today()),
          el('div.shot-title', 'Today'),
        ]),
        el('div.shot-figs', FIGURES.map((f) =>
          el(`div.shot-fig${f.lead ? '.lead' : ''}`, [
            el('span.shot-n', f.n),
            el('span.shot-k', f.k),
          ]))),
        el('div.shot-rows', ROWS.map((row) =>
          el(`div.shot-row${row.on ? '.on' : ''}`, [
            el(`span.shot-mood.${row.mood}`),
            el('div.shot-rowmain', [
              el('span.shot-who', row.who),
              el('span.shot-what', row.what),
            ]),
            el('span.shot-meta', row.meta),
          ]))),
      ]),
    ]),
  ]);
}
