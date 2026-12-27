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
import { figure } from '/shared/figures.js';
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
    body: 'One reading per message, not one per conversation — a mood belongs to a person at a '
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
    heading: 'Where the conversation is heading',
    values: 'in progress · closing · escalating · stalled',
    body: 'Read from a run of turns rather than the last one, so a single bad message does '
      + 'not trip it. This is the one that tells you which open conversation to look at '
      + 'first, and it is deliberately not the same field as how a conversation ended.',
  },
];

const SOON = [
  ['CRM', 'The customer, kept — not just the conversation they are in.'],
  ['Helpdesk', 'Tickets for the things a conversation turns into.'],
  ['Interactions', 'Everything said about you, not only what was said to you.'],
  ['Retention', 'Keeping the people you have already earned.'],
];

mount(document.body, [
  siteTopBar(),

  /*
   * TWO COLUMNS, BECAUSE THE SECOND ONE WAS ALREADY THERE AND EMPTY.
   *
   * The copy caps at 62ch, as prose should — which left 670px of nothing to
   * the right of every line on a 1,440px screen. Blank space is a decision
   * when something sits in it and an oversight when nothing does, and this
   * read as the second. The figure is the paragraph drawn: one message, three
   * readings hanging off it. See figures.js.
   */
  el('section.plainband', [
    el('div.wrap.split', [
      el('div', [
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
      el('div.split-art', figure('eye')),
    ]),
  ]),

  /*
   * THE PASS, SOLD AS A REASON TO SAY YES RATHER THAN A FEATURE LIST.
   *
   * THE ARGUMENT IS ALL-OR-NOTHING ACCESS, not password hygiene. A brand's
   * social team is not one person: there is an agency, community managers,
   * regional staff, support, somebody on nights. The platform has one answer
   * for all of them — give them the account. And the account is total: once
   * somebody is signed in they can post, delete a post, read every private
   * message, reply as the brand to anyone, rewrite the bio and remove the
   * person who let them in.
   *
   * So "can this person answer DMs and do nothing else" is not a policy a
   * brand has failed to set. It is a sentence Instagram cannot express. That
   * is the gap, and it is the whole product: hygiene advice does not close it
   * and a password manager does not close it.
   *
   * Priced at nothing, and the page says WHY it is free, because a free thing
   * with no stated reason reads as a trial that will end.
   */
  el('section.band', [
    el('div.wrap', [
      el('div.split', [
        el('div', [
          el('p.eyebrow', 'Included, free, always'),
          el('h2', { style: 'font-size:30px;margin:0 0 8px;letter-spacing:-0.02em' }, 'The Pass'),
          el('p.pcard-line', { style: 'max-width:34ch;font-size:22px;margin:0 0 20px' },
            'Letting somebody answer your DMs should not mean letting them post.'),
          el('p', { style: 'max-width:62ch;margin:0 0 26px;line-height:1.7;color:var(--ink-soft)' },
            'A brand\u2019s social team is a lot of people \u2014 an agency, community managers, regional '
            + 'staff, somebody covering the weekend. Instagram has one way to let any of them in: '
            + 'give them the account. And the account is all of it. Whoever signs in can post, delete '
            + 'a post, read every private message, reply as you to anyone, rewrite the bio and lock '
            + 'out the person who let them in.'),
          el('p', { style: 'max-width:62ch;margin:0;line-height:1.7;color:var(--ink-soft)' },
            'The Pass makes the sentence sayable. You connect the account once, and each person '
            + 'gets a key to one surface: this one answers direct messages and cannot post, cannot '
            + 'see the comments, cannot touch the profile. Take the key back in a click \u2014 no '
            + 'password change, nobody else disturbed.'),
        ]),
        el('div.split-art', figure('pass')),
      ]),
      el('div.three', { style: 'margin-top:34px' }, [
        el('div', [
          el('h3', 'DMs only, and it means only'),
          el('p', 'Direct messages, comments and mentions are separate passes, and so are reading '
            + 'and replying. Somebody can answer every DM that arrives and never see a comment, '
            + 'never publish anything, never open the profile. On the platform itself that '
            + 'arrangement does not exist at any price.'),
        ]),
        el('div', [
          el('h3', 'Nobody holds the password'),
          el('p', 'Not your team, and not us. Replies go out on the connection\u2019s own token, so '
            + 'there is no login to share, to rotate, or to walk out of the building with. '
            + 'Removing somebody is a key, not a fire drill.'),
        ]),
        el('div', [
          el('h3', 'Every message has a name on it'),
          el('p', 'On a shared account every reply is just \u201cfrom the brand\u201d \u2014 Instagram keeps no '
            + 'record of which person typed it, so when one goes wrong there is nothing to look '
            + 'at. Here every DM, every comment reply, every hide and block carries the colleague '
            + 'who did it, in an append-only log nothing can edit or delete, including us.'),
        ]),
      ]),
      el('p', { style: 'max-width:62ch;margin:26px 0 0;line-height:1.7;color:var(--ink-soft)' },
        'It costs nothing, and it is worth saying why: it is not a module we bolted on, it is how '
        + 'the product is built, so charging for it would be charging you for our own architecture. '
        + 'The rest of this industry sells access by the seat, which is how brands end up rationing '
        + 'logins \u2014 and a rationed login is a shared login, which is the thing we just fixed. '
        + 'We charge for the reading, not the readers, so put the whole team on it.'),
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
          el('p', 'Most conversations are better left alone. It holds back on the ones that are going '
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
