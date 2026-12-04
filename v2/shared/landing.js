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

const STEPS = [
  ['Connect your channels', 'Authorise Instagram or Facebook once. Nothing is read until you do, and you can disconnect at any time.'],
  ['Conversations start arriving', 'Existing threads are brought in, and new comments and messages land as they happen.'],
  ['The assistant reads and drafts', 'It records what each thread is about, answers what it safely can, and hands over when it should not.'],
  ['Your team picks up the rest', 'Assign, reply, and see what was already promised — with the handoffs the assistant raised at the top of the list.'],
];

const LIMITS = [
  ['It only sees what the platform shows us.',
   'A post somebody else owns has no link we can resolve, and a count the platform refuses is shown as unknown rather than as zero.'],
  ['Replies have a window.',
   'Meta decides how long you may answer a direct message. When it closes, the portal says so instead of letting you type into a refusal.'],
  ['A handoff is cleared by a person.',
   'When the assistant asks for help, a customer saying “all sorted” is evidence beside that request — never a reason to close it on your behalf.'],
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

/* --- the page ------------------------------------------------------------ */

mount(document.body, [
  siteTopBar(),

  bannerScroller({ slides: BANNERS, label: 'What Wouchh does' }),

  el('div', { id: 'top' }, [
    el('section.hero', [
      el('div.wrap', [
        el('h1', 'Everything being said about you, and what it means.'),
        el('p.sell',
          'Your Instagram and Facebook conversations in one place — read, understood and ' +
          'answered, with a record of what was promised to whom.'),
        el('div.cta', [
          el('a.btn.solid.big', { href: '/signup.html', text: 'Create a business account' }),
          el('a.btn.line.big', { href: '/signin.html', text: 'Log in' }),
          el('span.aside', 'Invited by a colleague? '),
          el('a', { href: '/accept-invite.html', text: 'Use your code', style: 'font-size:13px' }),
        ]),
      ]),
    ]),
  ]),

  el('section.band', { id: 'about' }, [
    el('div.wrap', [
      el('p.eyebrow', 'About'),
      el('div.three', [
        el('div', { style: 'grid-column: span 2' }, [
          el('h3', 'A business should not have to go looking.'),
          el('p',
            'Customers ask questions in comments, tag you in posts you cannot see, and send ' +
            'messages that expire if nobody answers in time. Across two platforms and several ' +
            'people, the cost is not the replying — it is working out what has already been ' +
            'said, by whom, and what was promised. Wouchh keeps that record so your team does ' +
            'not have to hold it in their heads.'),
        ]),
        el('div', [
          el('h3', 'Who it is for'),
          el('p',
            'Businesses whose customers talk to them on Instagram and Facebook, and whose ' +
            'replies are handled by more than one person.'),
        ]),
      ]),
    ]),
  ]),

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

  el('section.band', { id: 'how' }, [
    el('div.wrap', [
      el('p.eyebrow', 'How it works'),
      el('ol.steps', STEPS.map(([title, body]) =>
        el('li', [el('div', [el('strong', title), el('span', body)])]))),
    ]),
  ]),

  /*
   * The limits, on the front page rather than discovered in month two. These
   * are the three questions every customer eventually asks, and answering them
   * here is cheaper than answering them one support ticket at a time.
   */
  el('section.plainband', { id: 'limits' }, [
    el('div.wrap', [
      el('p.eyebrow', 'What it will not do'),
      el('div.three', LIMITS.map(([title, body]) =>
        el('div.card', [el('h2', title), el('p.hint', { text: body, style: 'margin:0' })]))),
    ]),
  ]),

  el('section.band', { id: 'contact' }, [
    el('div.wrap', [
      el('p.eyebrow', 'Contact'),
      el('div.three', [
        el('div', [el('h3', 'Already a customer'), el('p', [
          'Sign in and use the portal. ',
          el('a', { href: '/signin.html', text: 'Log in' }), '.',
        ])]),
        el('div', [el('h3', 'New here'), el('p', [
          'Create the business and its first account. ',
          el('a', { href: '/signup.html', text: 'Sign up' }), '.',
        ])]),
        el('div', [el('h3', 'Invited'), el('p', [
          'Use the code a colleague sent you. ',
          el('a', { href: '/accept-invite.html', text: 'Accept an invitation' }), '.',
        ])]),
      ]),
    ]),
  ]),

  siteFooter(),
]);

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
