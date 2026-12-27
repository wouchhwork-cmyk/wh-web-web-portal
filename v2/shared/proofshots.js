/**
 * THREE SMALL PICTURES OF THINGS THE PRODUCT ACTUALLY DOES.
 *
 * The hero shows the portal as a whole. These show the three decisions that
 * are hard to describe in a sentence and obvious in a picture:
 *
 *   1. a watchword is the customer's phrase, and we ask how to read it;
 *   2. a reply is bounded by a window the PLATFORM owns, not by our UI;
 *   3. a week only means something measured against the week before it.
 *
 * SAME RULES AS `appshot.js`. Real markup, real tokens, no PNG, the whole
 * thing `aria-hidden` behind one honest label, and every class prefixed
 * `pf-` so none of it can ever be caught by a product rule written later.
 *
 * NOTHING HERE CLAIMS ANYTHING THE BACKEND DOES NOT DO. The watchword modes
 * are the three the signals screen offers. The window is Instagram's, and
 * the note about story mentions is the restriction the Graph API imposes.
 * The counts are small and plainly illustrative rather than impressive.
 */

import { el } from './ui.js';

/* --- 1. your words, read the way you meant them --------------------------- */

const MODES = [
  {
    t: 'Both words, anywhere in one interaction',
    d: '“love the new tins” · “packaging feels cheap”',
    on: true,
  },
  { t: 'Either word on its own' },
  { t: 'The exact phrase “new packaging”' },
];

export function proofWatch() {
  return el('div.pf.pf-watch', { 'aria-hidden': 'true' }, [
    el('div.pf-h', 'Watch a word'),
    el('div.pf-field', [
      el('span.pf-tag', 'new'),
      el('span.pf-tag', 'packaging'),
      el('span.pf-caret'),
    ]),
    el('div.pf-ask', 'Two words. Which did you mean?'),
    el('div.pf-opts', MODES.map((mode) =>
      el(`div.pf-opt${mode.on ? '.on' : ''}`, [
        el('span.pf-radio'),
        el('span.pf-opt-b', [
          el('span.pf-opt-t', mode.t),
          mode.d ? el('span.pf-opt-d', mode.d) : null,
        ].filter(Boolean)),
      ]))),
  ]);
}

/* --- 2. the window belongs to the platform -------------------------------- */

export function proofReply() {
  return el('div.pf.pf-reply', { 'aria-hidden': 'true' }, [
    el('div.pf-h', [
      el('span.pf-who', '@dani.l'),
      el('span.pf-win', 'Window closes in 3h 12m'),
    ]),
    el('div.pf-msg', 'Are the new tins nut-free? My son reacts to traces.'),
    el('div.pf-box', [
      el('span.pf-ph', 'Yes — the tins are packed on a nut-free line, and the'),
      el('span.pf-send', 'Send'),
    ]),
    el('div.pf-note', 'Public comment · a DM would reopen the window for 24h'),
  ]);
}

/* --- 3. a week, against the week before ----------------------------------- */

const TOPICS = [
  { w: 'packaging', bars: [22, 30, 26, 41, 58, 72, 96], n: '41', d: '+18', dir: 'up' },
  { w: 'delivery', bars: [64, 58, 61, 44, 40, 35, 31], n: '23', d: '−12', dir: 'down' },
  { w: 'Bristol', bars: [8, 10, 9, 14, 30, 55, 80], n: '19', d: 'new', dir: 'up' },
];

export function proofSignals() {
  return el('div.pf.pf-signals', { 'aria-hidden': 'true' }, [
    el('div.pf-h', 'This week, against the seven days before'),
    el('div.pf-srows', TOPICS.map((topic) =>
      el('div.pf-srow', [
        el('span.pf-sw', topic.w),
        el('span.pf-bars', topic.bars.map((h) =>
          el('i', { style: `height:${h}%` }))),
        el('span.pf-sn', topic.n),
        el(`span.pf-sd.${topic.dir}`, topic.d),
      ]))),
  ]);
}
