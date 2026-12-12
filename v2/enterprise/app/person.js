/**
 * One person, and everything you have been to each other.
 *
 * THE SCREEN AN INBOX CANNOT HAVE. An inbox shows you the last message; this
 * shows you the ninth one, and the eight before it that explain why this one
 * is sharp. "This is the third time" is a fact somebody shouted into a DM
 * and the product should already have known.
 *
 * WHAT IS DELIBERATELY NOT HERE: an address, a phone number, a purchase
 * history, anything bought from a data broker. Everything on this page is
 * either what the platform publishes about a public account or what this
 * person said to this business themselves. The product is a better memory of
 * your own conversations, not a dossier, and the line between those two is
 * the whole difference between a tool people trust and one they do not.
 */
import { page, param } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, loading, badge, time, stamp, compact, count, avatar, note, label,
} from '/shared/ui.js';

const MOOD_TONE = { happy: 'good', unhappy: 'bad', neutral: 'flat', unclear: 'unknown' };
const STANDING = {
  champion: { label: 'Champion', tone: 'good', line: 'They keep saying good things about you, unprompted.' },
  critic: { label: 'Critic', tone: 'warn', line: 'They keep running into problems. That is not the same as disliking you.' },
  neutral: { label: 'Neutral', tone: null, line: 'Nothing strong either way yet.' },
  hostile: { label: 'Hostile', tone: 'bad', line: 'Abuse rather than feedback. Nothing here is a customer problem to solve.' },
};

page({ portal: 'enterprise', title: 'A person', subtitle: null }, async ({ host }) => {
  const refId = param('p');
  if (!refId) {
    mount(host, note('warn', 'No person was asked for. Pick one from People.'));
    return;
  }

  await loading(host, () => data.people.get(refId), (person) => {
    document.title = `${person.handle} · People`;
    const standing = STANDING[person.standing] || STANDING.neutral;

    mount(host, [
      el('p.backlink', el('a', { href: '/app/people.html' }, '← People')),

      el('div.personhead', [
        avatar(person.handle, person.displayName),
        el('div.personhead-main', [
          el('h2', [
            person.handle,
            person.isVerified ? badge('verified', 'info') : null,
            person.followsUs ? badge('follows you', null) : null,
          ].filter(Boolean)),
          el('p.hint', [
            person.displayName || 'No name given',
            ' · ', label(person.platform),
            ' · first heard from ', time(person.firstSeenAt),
          ]),
        ]),
        el('div.personhead-reach', [
          el('strong', compact(person.followerCount)),
          el('span', 'followers'),
        ]),
      ]),

      /* The standing, said in a sentence rather than left as a chip. The word
       * on its own invites the wrong reading — "critic" sounds like somebody
       * who dislikes you, and usually means somebody you have let down. */
      el(`div.standingnote.${standing.tone || 'flat'}`, [
        el('strong', standing.label),
        el('span', standing.line),
      ]),

      el('div.grid.cols-3', [
        tile(count(person.conversationCount), 'threads, all time'),
        tile(count(person.unanswered), person.unanswered === 1 ? 'still unanswered' : 'still unanswered',
          person.unanswered > 0 ? 'bad' : null),
        tile(
          el('span.moodchip', [el(`span.meter-dot.${MOOD_TONE[person.mood] || 'unknown'}`), label(person.mood)]),
          'how they usually sound'),
      ]),

      card('What they keep coming about', 'The model’s own words, across every thread.',
        person.topics.length
          ? el('ul.topicchips', person.topics.map((topic) => el('li', el('span.chip', topic))))
          : el('p.hint', { style: 'margin:0' }, 'Nothing recorded yet.')),

      card('Every thread', null,
        person.conversations.length
          ? el('ul.threadlist', person.conversations.map(threadRow))
          /* An empty state about THIS PERSON, not about how much of the
           * product is built. What we have or have not finished is not a fact
           * about the customer they are looking at. */
          : el('p.hint', { style: 'margin:0' }, 'No threads with this person yet.')),
    ]);
  });
});

function tile(value, unit, tone) {
  return el(`div.stat${tone ? '.' + tone : ''}`, [
    el('div.n', value),
    el('div.k', unit),
  ]);
}

function threadRow(c) {
  const row = el('li.thread', [
    el('div.thread-main', [
      el('p.thread-what', c.topic?.subject || c.subject),
      el('div.thread-meta', [
        c.reading?.mood
          ? el('span.moodchip', [el(`span.meter-dot.${MOOD_TONE[c.reading.mood] || 'unknown'}`), label(c.reading.mood)])
          : null,
        el('span.hint', label(c.conversationKind)),
        badge(c.status),
        c.assignedTo ? el('span.hint', `→ ${c.assignedTo.name}`) : el('span.hint.unassigned', 'nobody'),
      ].filter(Boolean)),
    ]),
    el('div.thread-right', [el('span.hint', time(c.lastMessageAt))]),
  ]);
  row.onclick = () => { location.href = `/app/inbox.html?lane=all&c=${c.refId}`; };
  return row;
}
