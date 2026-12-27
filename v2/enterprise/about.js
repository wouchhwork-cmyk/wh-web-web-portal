/**
 * About.
 *
 * THIS PAGE USED TO SAY "NOT WRITTEN YET".
 *
 * A yellow strip explaining that a page exists so a link works is our own
 * build status, printed on a marketing page, for a reader who has no stake
 * in it and no way to act on it. The house rule is that nothing puts its own
 * plumbing on somebody else's screen \u2014 the same rule that keeps our rate
 * limits and our model's cold starts off the portal \u2014 and a stub is exactly
 * that, with the additional cost of being the first page a careful buyer
 * clicks.
 *
 * So it is written. Everything on it is a claim the product can be held to:
 * the two things it sells, the four it refuses to sell, and the one platform
 * that actually works today. Nothing about a mission, a journey, or how
 * passionate anybody is.
 */
import { el, mount } from '/shared/ui.js';
import { siteTopBar, siteFooter } from '/shared/site.js';
import { usingFixtures } from '/shared/data/index.js';

document.documentElement.dataset.portal = 'enterprise';
document.title = 'About \u00b7 Wouchh';

/*
 * WHAT WE DO NOT DO IS THE INTERESTING HALF.
 *
 * Every tool in this category says it understands your customers. The part a
 * buyer cannot get anywhere else is the list of things we have decided
 * against, because that list is what they are choosing when they choose us,
 * and it is the only part a competitor cannot match by shipping a feature.
 */
const NOT = [
  [
    'We do not reply for you',
    'The assistant drafts, suggests, and stays quiet; a person presses send. A product '
    + 'that answers a customer on its own is a product that eventually answers one '
    + 'badly in your name, and \u201cthe system did it\u201d has never been an apology anybody '
    + 'accepted.',
  ],
  [
    'We do not build a dossier',
    'Everything on a person\u2019s page is either what the platform publishes about a '
    + 'public account or something they said to you themselves. No address, no phone '
    + 'number, no purchase history bought from a broker. A better memory of your own '
    + 'conversations is a different thing from a file on a stranger.',
  ],
  [
    'We do not hold your password',
    'Not your team, and not us. Replies go out on the connection\u2019s own token, so there '
    + 'is no login to share, to rotate, or to walk out of the building with.',
  ],
  [
    'We do not score your colleagues',
    'Workload shows what each person is carrying and what came of it, and stops there. '
    + 'There is no single figure blending volume and quality, because the one thing a '
    + 'number like that reliably changes is behaviour, in the direction of the number.',
  ],
];

mount(document.body, [
  siteTopBar(),

  el('article.legal', [
    el('div.wrap', [
      el('h1', 'About'),
      el('p.lead', 'New age products for new age brands.'),

      el('h2', 'What this is'),
      el('p',
        'A business with an Instagram account gets comments, tags, story mentions and '
        + 'direct messages all day \u2014 a few hundred a week, or a few thousand. The platform '
        + 'gives you one app, one inbox and no memory. Somebody on your team reads them in '
        + 'whatever order they arrived, answers the ones they can, and has no way to know '
        + 'that the message in front of them is the third time this person has asked.'),
      el('p',
        'Wouchh reads all of it as it arrives, says what it understood, and shows its '
        + 'working: what someone is asking for, how they seemed, whether this exchange '
        + 'moved them along, and what you have already promised them. The queue stops '
        + 'being ordered by when things happened and starts being ordered by what they '
        + 'cost you to miss.'),

      el('h2', 'Who it is for'),
      el('p',
        'Brands whose customers talk to them in public, and whose social team is more '
        + 'than one person \u2014 an agency, community managers, regional staff, somebody '
        + 'covering the weekend. If one person runs the account from their own phone, '
        + 'this is more machinery than the problem deserves.'),

      el('h2', 'What we do not do'),
      el('p',
        'Four decisions, listed because they are what you are choosing when you choose '
        + 'this, and because every one of them is something we could ship and have '
        + 'decided against.'),
      el('div.role-list', NOT.map(([heading, body]) =>
        el('div.role', [el('h3', heading), el('p', body)]))),

      el('h2', 'Where it works'),
      el('p',
        'Instagram today, through Meta\u2019s own Graph API, with the business granting the '
        + 'access and able to take it back at any point. Facebook, TikTok, WhatsApp and X '
        + 'are named on the home page as coming and carry no date, because none of them '
        + 'has one yet.'),

      el('h2', 'Talking to us'),
      el('p', [
        'A person reads everything that arrives through ',
        el('a', { href: '/contact.html', text: 'Contact' }),
        ', and if you would rather see it working first, ',
        el('a', { href: '/demo.html', text: 'book a demo' }),
        '. Both go to the same small team.',
      ]),
    ]),
  ]),

  siteFooter(),
]);

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
