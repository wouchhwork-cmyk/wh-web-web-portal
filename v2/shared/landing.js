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
import { appShot } from './appshot.js';
import { siteTopBar, siteFooter } from './site.js';
import { logoStrip } from './strip.js';
import { proofWatch, proofReply, proofSignals } from './proofshots.js';

/*
 * What is offered, as cards.
 *
 * ONE PRODUCT IS VISIBLE TODAY, and the array is the only thing that decides
 * that — a second card is a line here, not a rebuild of the section.
 *
 * THE CARD IS A PROMISE AND A DOOR, NOT A SPEC. One line and one action: the
 * detail belongs on the product page, where somebody who is already
 * interested goes looking for it. A card that lists everything asks a
 * stranger to read a specification before they have decided they care.
 *
 * `includes` is still honoured when a product carries it, so bullets come
 * back as one line in this array rather than a change to the markup.
 */
const PRODUCTS = [
  {
    name: 'The Eye',
    line: 'Look past the interaction, into the feeling underneath it.',
    actions: [{ href: '/demo.html', text: 'Book a free demo', kind: 'solid' }],
  },
  /*
   * Second, not first, and never on its own. The Pass answers the
   * objection — "I am not giving nine people the keys to our Instagram" —
   * and an objection is only worth answering once somebody wants the thing
   * it is blocking. Leading with it would sell access control to people who
   * have not yet been told what they would be accessing.
   *
   * The line names the SURFACE, not the password. Handing over a password is
   * the symptom; the disease is that the platform's only grant is the whole
   * account, so letting somebody answer a DM also lets them post.
   */
  {
    name: 'The Pass',
    line: 'Let somebody answer your DMs without letting them post.',
    actions: [{ href: '/products.html', text: 'Free with The Eye', kind: 'line' }],
  },
];

/*
 * What this is, in four lines.
 *
 * These were four full-bleed SVG banners in an auto-advancing carousel.
 * Placeholder artwork is the thing a page puts up when it has nothing to
 * show, and a carousel put three of the four behind a timer — including
 * moving the one somebody was mid-sentence on. The sentences were always
 * the content; the pictures never were.
 *
 * Each links into the products section rather than nowhere, because a card
 * that looks like a door and is not one is worse than a card that is
 * plainly a statement.
 */
const PROPOSITIONS = [
  {
    name: 'New age CRM',
    line: 'Customer records built from real conversations, not forms somebody remembered to fill in.',
  },
  {
    name: 'New age Helpdesk',
    line: 'Every question answered in one place, inside the window the platform actually allows.',
  },
  {
    name: 'New age Interactions',
    line: 'Comments, mentions and messages understood as they arrive, not read back later.',
  },
  {
    name: 'Customer retentions',
    line: 'Rewards and benefits tracked as obligations you owe, never as money we hold.',
    soon: true,
  },
];

/*
 * Three claims, each shown rather than asserted.
 *
 * A marketing page can say "understands your customers" all day and it
 * costs nothing to write and nothing to believe. These three are the ones
 * worth the room because each has a piece of interface behind it that a
 * competitor's page cannot show: the watchword modes, the platform's own
 * reply window, and a week measured against the week before it.
 *
 * `art` is a FUNCTION, not a node. Building all three at module scope
 * would run them whether the section renders or not, and the page would
 * pay for artwork it never shows the first time this array grows a
 * condition.
 */
const PROOF = [
  {
    name: 'Your words, not our categories',
    line: 'Type the phrase your customers use. We ask how you meant it — both '
      + 'words together, either one, or exactly that — and then count it the '
      + 'same way every week.',
    link: { href: '/products.html', text: 'How watchwords work' },
    art: proofWatch,
  },
  {
    name: 'The clock is the platform\u2019s, so we show the platform\u2019s clock',
    line: 'Instagram decides how long you have to answer, and it is not the '
      + 'same for a comment, a story mention and a DM. The time left is on '
      + 'the message, not buried in a help page.',
    link: { href: '/products.html', text: 'What the window means' },
    art: proofReply,
  },
  {
    name: 'A week only means something against the week before',
    line: 'Every count here is a comparison. Forty-one mentions of packaging '
      + 'is a number; forty-one against twenty-three is a thing somebody '
      + 'needs to go and look at.',
    link: { href: '/products.html', text: 'See the signals screen' },
    art: proofSignals,
  },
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

  /*
   * THE HERO, AND IT SHOWS THE PRODUCT.
   *
   * One promise, one sentence under it, two doors, and the working
   * interface beside them. The claim is deliberately the narrow one this
   * backend can actually stand behind: we read what arrives and say what it
   * means. Not "AI-powered customer intelligence", which is a sentence
   * about a category rather than about a thing that happens.
   */
  el('section.hero', [
    el('div.wrap', [
      el('div.hero-copy', [
        el('div.hero-badge', [el('i'), 'Live on Instagram today']),
        el('h1', 'Know what your customers actually said.'),
        el('p.hero-sub',
          'Every comment, mention, story tag and DM in one place — read as it '
          + 'arrives, sorted by what it costs you to miss, and answered before '
          + 'the person stops expecting an answer.'),
        el('div.hero-acts', [
          el('a.btn.solid', { href: '/demo.html', text: 'Book a free demo' }),
          el('a.btn.line', { href: '/products.html', text: 'See what it does' }),
        ]),
      ]),
      el('div.hero-shot', appShot()),
    ]),
  ]),

  logoStrip({ label: 'Integrations with', items: PLATFORMS }),

  /*
   * THE FOUR PROPOSITIONS, AS A GRID RATHER THAN A CAROUSEL.
   *
   * These are the four banners' sentences. A carousel showed one at a time
   * and auto-advanced, so three quarters of what this page had to say was
   * behind a timer — and the one somebody was reading moved while they
   * read it. The same four, all visible, cost less markup than the
   * scroller they replaced.
   */
  el('section.plainband', [
    el('div.wrap', [
      el('p.eyebrow', 'What it is'),
      el('div.props', PROPOSITIONS.map((prop) =>
        el('a.prop', { href: '#products' }, [
          el('div.prop-h', [
            el('h3', prop.name),
            prop.soon ? el('span.prop-soon', 'Coming soon') : null,
          ].filter(Boolean)),
          el('p', prop.line),
        ]))),
    ]),
  ]),

  /*
   * THE PROOF ROWS. Claim on one side, the interface that makes it true on
   * the other, sides alternating down the page. Everything on the right is
   * live markup rather than a screenshot — see proofshots.js.
   */
  el('section.plainband', [
    el('div.wrap', [
      el('p.eyebrow', 'What it looks like'),
      el('div.proof-rows', PROOF.map((row) =>
        el('div.proof-row', [
          el('div.proof-copy', [
            el('h3', row.name),
            el('p', row.line),
            el('a.proof-link', { href: row.link.href, text: row.link.text }),
          ]),
          el('div.proof-art', row.art()),
        ]))),
    ]),
  ]),

  el('section.plainband', { id: 'products' }, [
    el('div.wrap', [
      el('p.eyebrow', 'Products'),
      el('div.pcards', PRODUCTS.map((product) =>
        el('article.pcard', [
          el('h3', product.name),
          el('p.pcard-line', product.line),
          product.includes?.length
            ? el('ul.pcard-list', product.includes.map((item) => el('li', item)))
            : null,
          el('div.pcard-actions', (product.actions || []).map((action) =>
            el(`a.btn.${action.kind || 'line'}`, { href: action.href, text: action.text }))),
        ]))),
    ]),
  ]),

  /*
   * THE CLOSER. Whoever is still here has read the whole page; the page
   * owes them something to do. The claim is the narrow one again — their
   * account, their real messages, half an hour — rather than "transform
   * your customer experience", which promises something nobody can be held
   * to and therefore asks for nothing.
   */
  el('section.closer', [
    el('div.wrap', [
      el('h2', 'See it reading your own account.'),
      el('p',
        'Half an hour, your real Instagram, and the first thing it finds that '
        + 'nobody on your side had seen yet.'),
      el('div.hero-acts', [
        el('a.btn.solid', { href: '/demo.html', text: 'Book a free demo' }),
        el('a.btn.line', { href: '/contact.html', text: 'Ask a question first' }),
      ]),
    ]),
  ]),

  siteFooter(),
]);

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
