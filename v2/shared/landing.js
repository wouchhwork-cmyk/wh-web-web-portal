/**
 * The business-facing landing page.
 *
 * ONE TOP BAR holds everything a visitor navigates with: the logo at the far
 * left, the section links beside it, and the account actions pinned right. It
 * is sticky, because the sign-in and sign-up buttons are the only two things
 * on this page that matter and they should never require scrolling back.
 *
 * WHAT IT CLAIMS IS WHAT THE BACKEND ACTUALLY DOES. Every line maps to
 * something that exists: conversations projected from Meta comments and DMs,
 * topics and goals recorded per thread, a reply window the platform enforces,
 * handoffs that only a person clears. No pricing, no tiers, no invented
 * numbers — a claim on a public page is a claim somebody has to stand behind.
 *
 * It offers three doors and no others: sign in, create a business, accept an
 * invitation. The platform console is not among them, is not named here, and
 * is not reachable from this origin at all.
 */

import { el, mount } from './ui.js';
import { usingFixtures } from './data/index.js';
import { bannerScroller } from './scroller.js';
import { siteTopBar, siteFooter } from './site.js';
import { logoStrip } from './strip.js';

const PRODUCTS = [
  {
    name: 'Wouchh',
    line: 'The whole thing: watch, understand, and answer.',
    includes: [
      ['One inbox', 'Comments, mentions and direct messages from Instagram and Facebook in one place, as conversations with a person attached rather than a wall of notifications.'],
      ['What each one is about', 'Every thread carries the subjects it raised and how each one ended, so picking it up a day later does not mean reading it from the top.'],
      ['Replies you can stand behind', 'The assistant drafts, answers the ordinary questions, and asks for a person when it should. What it promised is recorded beside the thread.'],
      ['Your team, with real roles', 'Who may read and who may reply are separate permissions, so a colleague can be given the inbox without being given your voice.'],
    ],
  },
];

/*
 * The banners. Placeholder artwork, generated as SVG and served from this
 * origin — a landing page should not be making a request to somebody else's
 * image host, and a prototype should not be carrying a licence nobody checked.
 * Swap the files; the scroller renders whatever is in this list.
 *
 * Every `alt` is the sentence on the banner, not "banner 1". The words on an
 * image are the only part of it a screen reader can relay.
 */
const BANNERS = [
  { src: '/shared/banners/banner-1.svg', alt: 'New age CRM — customer records built from real conversations, not forms somebody remembered to fill in', href: '#products' },
  { src: '/shared/banners/banner-2.svg', alt: 'New age Helpdesk — every question answered in one place, inside the window the platform actually allows', href: '#products' },
  { src: '/shared/banners/banner-3.svg', alt: 'New age Interactions — comments, mentions and messages understood as they arrive, not read back later', href: '#products' },
  { src: '/shared/banners/banner-4.svg', alt: 'Customer retentions, coming soon — rewards and benefits tracked as obligations you owe, never as money we hold', href: '#products' },
];

/*
 * The platforms, and which of them actually works today.
 *
 * ONLY INSTAGRAM IS LIVE, and the rest carry "Coming soon" rather than being
 * left to imply otherwise — a strip of logos reads as a list of things that
 * work, and a business choosing this product because it saw a WhatsApp mark
 * has been misled by a decoration.
 *
 * The marks are placeholders, and their filenames say so. Each real logo is a
 * trademark with its own brand guidelines; swap in files from each platform's
 * official brand resources once somebody has read those terms.
 */
const PLATFORMS = [
  { name: 'Instagram', src: '/shared/logos/placeholder-instagram.svg' },
  { name: 'Facebook', src: '/shared/logos/placeholder-facebook.svg', soon: true },
  { name: 'TikTok', src: '/shared/logos/placeholder-tiktok.svg', soon: true },
  { name: 'WhatsApp', src: '/shared/logos/placeholder-whatsapp.svg', soon: true },
  { name: 'X', src: '/shared/logos/placeholder-x.svg', soon: true },
];

/* --- the page ------------------------------------------------------------ */

mount(document.body, [
  siteTopBar(),

  bannerScroller({ slides: BANNERS, label: 'What Wouchh does' }),

  logoStrip({ label: 'Integrations with', items: PLATFORMS }),

  el('section.plainband', { id: 'products' }, [
    el('div.wrap', [
      el('p.eyebrow', 'Products'),
      ...PRODUCTS.map((product) =>
        el('div.product', [
          el('div.product-head', [
            el('h3', product.name),
            el('p', product.line),
          ]),
          el('div.three', product.includes.map(([title, body]) =>
            el('div', [el('h3', title), el('p', body)]))),
        ])),
    ]),
  ]),

  siteFooter(),
]);

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
