/**
 * Products — which is The Eye, and four names on the way.
 *
 * EVERY CLAIM ON THIS PAGE IS SOMETHING THE BACKEND ACTUALLY DOES. The three
 * readings and their values are the `CustomerMood`, `TurnReading` and
 * `TopicTrajectory` enums; "unclear" being a real answer rather than a gap is
 * in the enum's own comment and is the reason the set has four values. A
 * product page that describes behaviour nobody built is the fastest way to
 * make the demo a disappointment, so the rule here is: if it is not in the
 * API, it is not on this page.
 *
 * THE OTHER FOUR SAY "COMING SOON" AND MEAN IT. They are the banner headings
 * from the landing page and nothing more — no dates, no feature lists, because
 * neither exists.
 */

import { el, mount } from '/shared/ui.js';
import { siteTopBar, siteFooter } from '/shared/site.js';
import { usingFixtures } from '/shared/data/index.js';

document.documentElement.dataset.portal = 'enterprise';
document.title = 'Products · Wouchh';

/* The three questions it answers about every turn, with the real vocabulary.
 * Showing the actual values matters: it is the difference between "sentiment
 * analysis" and a thing somebody can picture on their own inbox. */
const READINGS = [
  {
    heading: 'How they seemed',
    values: 'happy · neutral · unhappy · unclear',
    body: 'One reading per message, not one per thread — a mood belongs to a person at a '
      + 'moment. "Unclear" is a real answer and the most common one: most of what arrives '
      + 'is three words or fewer, and a model with nowhere to put "I cannot tell" does not '
      + 'abstain, it guesses.',
  },
  {
    heading: 'Where the turn went',
    values: 'moving · resolving · struggling',
    body: 'Whether this exchange moved them along, finished the thing they came for, or '
      + 'left them repeating themselves. Three values rather than a score, because a '
      + 'coarse answer that holds up is worth more than a precise one that does not.',
  },
  {
    heading: 'Where the thread is heading',
    values: 'in progress · closing · escalating · stalled',
    body: 'Read from a run of turns rather than the last one, so a single bad message does '
      + 'not trip it. This is the one that tells you which open conversation to look at '
      + 'first, and it is deliberately not the same field as how a thread ended.',
  },
];

const SOON = [
  ['CRM', 'The customer, kept — not just the thread they are in.'],
  ['Helpdesk', 'Tickets for the things a conversation turns into.'],
  ['Interactions', 'Everything said about you, not only what was said to you.'],
  ['Retention', 'Keeping the people you have already earned.'],
];

mount(document.body, [
  siteTopBar(),

  el('section.plainband', [
    el('div.wrap', [
      el('p.eyebrow', 'Products'),
      el('h1', { text: 'The Eye', style: 'font-size:38px;margin:0 0 10px;letter-spacing:-0.02em' }),
      el('p.pcard-line', { style: 'max-width:30ch;font-size:26px;margin:0 0 22px' },
        'Look past the interaction, into the feeling underneath it.'),
      el('p', { style: 'max-width:62ch;margin:0 0 22px;line-height:1.7;color:var(--ink-soft)' },
        'Your customers are already telling you how they feel. They do it in comments, in '
        + 'replies, in the messages nobody has time to read twice. The Eye reads all of it, '
        + 'says what it understood, and shows its working.'),
      el('div.row', { style: 'gap:10px' }, [
        el('a.btn.solid.big', { href: '/demo.html', text: 'Book a free demo' }),
        el('a.btn.line.big', { href: '/signup.html', text: 'Get onboarded' }),
      ]),
    ]),
  ]),

  /*
   * THE KEYRING, SOLD AS A REASON TO SAY YES RATHER THAN A FEATURE LIST.
   *
   * The objection this answers is the first one every brand raises and the
   * last one any vendor addresses: connecting an Instagram account has always
   * meant giving the password to whoever answers the DMs. Everything else on
   * this page is worth nothing to somebody who will not connect the account.
   *
   * Priced at nothing, and the page says WHY it is free, because a free thing
   * with no stated reason reads as a trial that will end.
   */
  el('section.band', [
    el('div.wrap', [
      el('p.eyebrow', 'Included, free, always'),
      el('h2', { style: 'font-size:30px;margin:0 0 8px;letter-spacing:-0.02em' }, 'The Keyring'),
      el('p.pcard-line', { style: 'max-width:28ch;font-size:22px;margin:0 0 20px' },
        'Keys, not passwords.'),
      el('p', { style: 'max-width:62ch;margin:0 0 26px;line-height:1.7;color:var(--ink-soft)' },
        'Connecting a social account has always meant handing the login to everybody who answers '
        + 'the messages. The Keyring ends that. You connect the account once; your team gets keys. '
        + 'Each key opens exactly what that person needs and nothing else, and you can take one '
        + 'back without disturbing anybody.'),
      el('div.three', [
        el('div', [
          el('h3', 'Nobody holds the password'),
          el('p', 'Not your team, and not us. Replies go out on the connection\u2019s own token. '
            + 'There is no shared login to leak, rotate, or take with somebody when they leave.'),
        ]),
        el('div', [
          el('h3', 'A key per surface, not per account'),
          el('p', 'Comments, direct messages and mentions are separate keys. Somebody can answer '
            + 'every comment on a post and never see a private message \u2014 which is the arrangement '
            + 'most marketing teams actually want and almost none of them can have.'),
        ]),
        el('div', [
          el('h3', 'Every public word has a name on it'),
          el('p', 'An append-only log of who said what as the brand, who hid what, and who was '
            + 'given which key. Nothing in it can be edited or deleted, by anybody, including us.'),
        ]),
      ]),
      el('p', { style: 'max-width:62ch;margin:26px 0 0;line-height:1.7;color:var(--ink-soft)' },
        'It costs nothing, and it is worth saying why: it is not a module we bolted on, it is how '
        + 'the product is built, so charging for it would be charging you for our own architecture. '
        + 'The rest of this industry sells access by the seat, which is how brands end up rationing '
        + 'logins and the person who most needs to see a thread is the one without one. '
        + 'We charge for the reading, not the readers \u2014 so add the whole team.'),
    ]),
  ]),

  el('section.band', [
    el('div.wrap', [
      el('p.eyebrow', 'What it reads'),
      el('p', { style: 'max-width:62ch;margin:0 0 30px;color:var(--ink-soft)' },
        'Three questions, asked of every message that arrives. The words below are the '
        + 'answers it can give — there are no others.'),
      el('div.three', READINGS.map((reading) =>
        el('div', [
          el('h3', reading.heading),
          el('p.values', reading.values),
          el('p', reading.body),
        ]))),
    ]),
  ]),

  el('section.plainband', [
    el('div.wrap', [
      el('p.eyebrow', 'And why'),
      el('div.three', [
        el('div', [
          el('h3', 'It shows its working'),
          el('p', 'Every reading comes with the line that produced it. You are never asked to '
            + 'take a label on trust, and when it is wrong you can see exactly where it went wrong.'),
        ]),
        el('div', [
          el('h3', 'It knows when to stop'),
          el('p', 'Most threads are better left alone. It holds back on the ones that are going '
            + 'fine, stays out of a conversation that is escalating, and will not raise a second '
            + 'thing in the same breath as the first.'),
        ]),
        el('div', [
          el('h3', 'It never speaks for you'),
          el('p', 'Nothing here replies to anybody. It reads, sorts and ranks, and your team '
            + 'writes every word that leaves — from this portal, with a name against it.'),
        ]),
      ]),
    ]),
  ]),

  el('section.band', [
    el('div.wrap', [
      el('p.eyebrow', 'Where it watches'),
      el('p', { style: 'max-width:62ch;margin:0 0 14px;color:var(--ink-soft)' },
        'Instagram today — comments, direct messages, mentions and story replies. '
        + 'Facebook, WhatsApp, TikTok and X are coming; nothing on this page pretends '
        + 'they are here yet.'),
    ]),
  ]),

  el('section.plainband', [
    el('div.wrap', [
      el('p.eyebrow', 'Coming soon'),
      el('div.three', { style: 'grid-template-columns:repeat(4,minmax(0,1fr))' },
        SOON.map(([name, line]) =>
          el('div', [
            el('h3', [name, ' ', el('span.badge.soon', 'Soon')]),
            el('p', line),
          ]))),
    ]),
  ]),

  siteFooter(),
]);

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
