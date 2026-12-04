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
 * that — a second card is a line here, not a rebuild of the section.
 *
 * EVERY CLAIM BELOW IS A FIELD THAT EXISTS. The emotional reading is not
 * marketing language bolted onto a list of messages: the backend records a
 * mood per turn (happy, neutral, unhappy, unclear), a reading of how the turn
 * went (moving, resolving, struggling), and a trajectory for the thread
 * (in progress, closing, escalating, stalled).
 *
 * THE FOURTH MOOD IS THE ONE WORTH SELLING. `unclear` is the default, and it
 * is there because most inbound messages are three words or fewer, where
 * short-text sentiment accuracy collapses. A classifier with nowhere to put
 * "I cannot tell" does not abstain, it guesses — and a confident wrong mood
 * is what has a business reply cheerfully into a conversation going badly.
 * Saying so on the card is more honest AND a better pitch than claiming to
 * read everyone perfectly.
 *
 * What The Eye does beyond watching and understanding is not settled, so the
 * card says nothing about it. A card is a promise.
 */
const PRODUCTS = [
  {
    name: 'The Eye',
    line: 'Look past what your customers said, to how they felt saying it.',
    includes: [
      'How each person seemed, turn by turn — and an honest “not sure” when it cannot tell',
      'Which conversations are going well, which are struggling, and which are getting worse',
      'What every thread was really about, and how it ended',
      'Who talks about you, how often, and what they keep coming back to',
      'Nothing to set up beyond connecting a channel',
    ],
    actions: [
      { href: '/demo.html', text: 'Book a free demo', kind: 'solid' },
      { href: '/products.html', text: 'See what it shows you', kind: 'line' },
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
      el('div.pcards', PRODUCTS.map((product) =>
        el('article.pcard', [
          el('h3', product.name),
          el('p.pcard-line', product.line),
          el('ul.pcard-list', product.includes.map((item) => el('li', item))),
          el('div.pcard-actions', (product.actions || []).map((action) =>
            el(`a.btn.${action.kind || 'line'}`, { href: action.href, text: action.text }))),
        ]))),
    ]),
  ]),

  siteFooter(),
]);

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
