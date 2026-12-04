/**
 * The business-facing landing page.
 *
 * THREE THINGS AND A FOOTER: the banners, who we integrate with, and what we
 * sell. Everything that used to be a section here is a page of its own now,
 * reachable from the bar and the footer.
 *
 * WHAT IT CLAIMS IS WHAT THE BACKEND ACTUALLY DOES. No pricing, no tiers, no
 * invented numbers, and nothing about a part of the product still being
 * decided — a claim on a public page is one somebody has to stand behind.
 *
 * The platform console is not named here and is not reachable from this
 * origin at all.
 */

import { el, mount } from './ui.js';
import { usingFixtures } from './data/index.js';
import { bannerScroller } from './scroller.js';
import { siteTopBar, siteFooter } from './site.js';
import { logoStrip } from './strip.js';

/*
 * What is offered, as cards.
 *
 * ONE PRODUCT IS VISIBLE TODAY, and the array is the only thing that decides
 * that — a second card is a line here, not a rebuild of the section. That is
 * the whole reason this is a list rather than a block of markup.
 *
 * The Eye is the watching-and-understanding half: everything being said about
 * a business, and what it means. What it does beyond that is not settled, so
 * the card says nothing about it. A card is a promise, and the parts still
 * being decided do not belong on one.
 */
const PRODUCTS = [
  {
    name: 'The Eye',
    line: 'Everything being said about you, and what it means.',
    includes: [
      'Every comment, mention and message in one place',
      'What each conversation is about, and how it ended',
      'Who is talking about you, and how often',
      'Nothing to set up beyond connecting a channel',
    ],
    href: '/products.html',
    cta: 'See what it shows you',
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
      el('div.pcards', PRODUCTS.map((product) =>
        el('article.pcard', [
          el('h3', product.name),
          el('p.pcard-line', product.line),
          el('ul.pcard-list', product.includes.map((item) => el('li', item))),
          product.href
            ? el('a.btn.line.pcard-cta', { href: product.href, text: product.cta || 'Learn more' })
            : null,
        ]))),
    ]),
  ]),

  siteFooter(),
]);

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
