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
import { setTitle } from '/shared/shell.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, loading, badge, time, stamp, compact, count, avatar, note, label,
} from '/shared/ui.js';
import { mediaTile, readingBlock, handledChips, cardFoot, when } from '/shared/gallery.js';

const MOOD_TONE = { happy: 'good', unhappy: 'bad', neutral: 'flat', unclear: 'unknown' };
const STANDING = {
  champion: { label: 'Champion', tone: 'good', line: 'They keep saying good things about you, unprompted.' },
  critic: { label: 'Critic', tone: 'warn', line: 'They keep running into problems. That is not the same as disliking you.' },
  neutral: { label: 'Neutral', tone: null, line: 'Nothing strong either way yet.' },
  hostile: { label: 'Hostile', tone: 'bad', line: 'Abuse rather than feedback. Nothing here is a customer problem to solve.' },
};

page({ portal: 'enterprise', title: 'A person', subtitle: null }, async ({ host }) => {
  /*
   * REACHABLE BY HANDLE AS WELL AS BY REF, because every place a handle is
   * written — a mention card, a comment in somebody else's comment section,
   * a thread — is somewhere a person will click it, and the handle is all
   * those surfaces have to go on.
   */
  const refId = param('p');
  const handle = param('h');
  if (!refId && !handle) {
    mount(host, note('warn', 'No person was asked for. Open one from any handle '
      + 'on a mention, a comment or a thread.'));
    return;
  }

  await loading(host, () => data.people.profile({ refId, handle }), (person) => {
    setTitle(person.handle);
    const standing = STANDING[person.standing] || STANDING.neutral;

    mount(host, [
      /*
       * NO "← PEOPLE" LINK, because there is no People list to go back to.
       * This product does not offer a browsable directory of everybody who
       * has ever spoken to the business; a person is reached from something
       * they did. The browser's own back button goes where they came from,
       * which is the mention, comment or thread that raised the question.
       */
      el('div.personhead', [
        avatar(person.handle, person.displayName),
        el('div.personhead-main', [
          el('h2', [
            person.handle,
            /*
             * EVERY BADGE HERE IS A PLATFORM FACT, and we only hold them for
             * somebody who has MESSAGED us — a scoped id is what
             * `getInstagramUserProfile` is keyed on. For a person we know
             * only from a tag they are not false, they are unknown, so they
             * are absent rather than drawn as "not verified".
             */
            person.isVerified ? badge('verified', 'info') : null,
            person.followsUs ? badge('follows you', null) : null,
            person.isCustomer ? null : badge('not a customer', 'warn'),
          ].filter(Boolean)),
          el('p.hint', [
            person.displayName || 'No name given',
            ' · ', label(person.platform),
            ' · first heard from ', time(earliest(person.interactions.firstAt, person.firstSeenAt)),
          ]),
        ]),
        /* `null` is not nought. We do not know their follower count and the
         * page must not make that claim on the platform's behalf. */
        person.followerCount === null || person.followerCount === undefined
          ? null
          : el('div.personhead-reach', [
              el('strong', compact(person.followerCount)),
              el('span', 'followers'),
            ]),
      ].filter(Boolean)),

      /*
       * WHICH OF THE TWO PEOPLE THIS IS, said once and plainly.
       *
       * A page that looks identical for somebody with nine threads and
       * somebody who tagged us once invites the reader to assume a
       * relationship that does not exist — and then to write a reply in a
       * voice that assumes it too.
       */
      !person.isCustomer
        ? note('info', 'This account has never contacted you. Their handle is here '
            + 'because somebody else tagged you under a post of theirs, and Instagram '
            + 'names the owner of a post — that is the whole of what we know about '
            + 'them. Below is what has happened to you on their ground.')
        /*
         * THE SECOND SHAPE, AND IT IS NOT THE SAME ONE. Somebody can be a
         * customer — they have tagged you, commented, sent a story — and
         * still be a handle and nothing more, because the platform only
         * hands over a profile for people who have MESSAGED you. Being
         * known to us and being knowable by Instagram are different
         * questions, and a page that answered only the first one read as
         * though we had lost their details.
         */
        : person.platformProfile === 'observed-only'
        ? note('info', 'They have come to you in public — tags, comments, stories — but '
            + 'never by message, and Instagram only hands over a profile for people who '
            + 'have messaged you. So there is no picture, no follower count and no way '
            + 'to tell whether they follow you. Everything below they did themselves.')
        : null,

      /* The standing, said in a sentence rather than left as a chip. The word
       * on its own invites the wrong reading — "critic" sounds like somebody
       * who dislikes you, and usually means somebody you have let down. */
      el(`div.standingnote.${standing.tone || 'flat'}`, [
        el('strong', standing.label),
        el('span', standing.line),
      ]),

      /*
       * EVERY TIME THEY HAVE TOUCHED US, not only the threads.
       *
       * The page counted `conversationCount` and called it the relationship,
       * which quietly said that somebody who has tagged us in four posts and
       * never opened a DM has no history with this business. They have four.
       * A tag is an interaction; so is a comment; so is a story.
       */
      el('div.grid.cols-4', [
        tile(count(person.interactions.total), 'times they have touched us'),
        tile(count(person.interactions.open), 'still open',
          person.interactions.open > 0 ? 'warn' : null),
        tile(count(person.interactions.unanswered), 'never answered',
          person.interactions.unanswered > 0 ? 'bad' : null),
        tile(
          el('span.moodchip', [el(`span.meter-dot.${MOOD_TONE[person.mood] || 'unknown'}`), label(person.mood)]),
          'how they usually sound'),
      ]),

      /* The same total, broken into where it came from — four threads and
       * four tags are a different relationship from eight of either. */
      el('div.breakdown', [
        ['thread', 'threads', person.interactions.threads, '/app/inbox.html'],
        ['mention', 'mentions', person.interactions.mentions, '/app/mentions.html'],
        ['story tag', 'story tags', person.interactions.stories, '/app/story-mentions.html'],
        ['comment on our posts', 'comments on our posts', person.interactions.comments, '/app/posts.html'],
      ].map(([one, many, n, href]) => {
        /* "1 story tags" is the kind of sentence that makes a reader stop
         * and check whether the number is right. */
        const word = n === 1 ? one : many;
        return el(`span.breakdown-cell${n ? '' : '.none'}`, [
          el('strong', String(n)), ' ', (n ? el('a', { href }, word) : el('span', word)),
        ]);
      })),

      card('What they keep coming about', 'The model’s own words, across everything they have said.',
        person.topics.length
          ? el('ul.topicchips', person.topics.map((topic) => el('li', el('span.chip', topic))))
          : el('p.hint', { style: 'margin:0' }, 'Nothing recorded yet.')),

      /*
       * HOW THEY SOUND AND WHAT ABOUT, over everything rather than one
       * surface. Two numbers a person page is actually asked for: is this
       * somebody who is usually fine and has had one bad week, or somebody
       * for whom every contact has been a complaint?
       */
      Object.keys(person.categories).length
        ? card('Across everything they have sent', null, el('div.spread', [
            el('div.spread-half', [
              el('p.dialog-sub', 'What it was'),
              el('ul.topicchips', Object.entries(person.categories)
                .sort((a, b) => b[1] - a[1])
                .map(([key, n]) => el('li', el('span.chip', [
                  CATEGORY_WORD[key] || key, ' ', el('strong', String(n)),
                ])))),
            ]),
            el('div.spread-half', [
              el('p.dialog-sub', 'How it sounded'),
              el('ul.topicchips', Object.entries(person.moods)
                .sort((a, b) => b[1] - a[1])
                .map(([key, n]) => el('li', el('span.chip', [
                  el(`span.meter-dot.${MOOD_TONE[key] || 'unknown'}`), ' ',
                  label(key === 'unknown' ? 'unclear' : key), ' ', el('strong', String(n)),
                ])))),
            ]),
          ]))
        : null,

      /*
       * THE GRID THE PAGE WAS MISSING: every post of theirs we were tagged
       * in, every story, every comment, with what we made of it and where it
       * got to. Newest first — on a person page the question is "what now".
       */
      card('Everywhere they have tagged or written to us',
        person.touches.length === 1 ? 'One, newest first.' : `${person.touches.length}, newest first.`,
        person.touches.length
          ? el('div.grid-gallery', person.touches.map(touchTile))
          : el('p.hint', { style: 'margin:0' }, 'Nothing from them on any post or story yet.')),

      /*
       * THEIR GROUND, NOT THEIR DOING — and never summed into the total
       * above it.
       *
       * This is the half of a person the product kept losing: the listings
       * account whose round-up your customers argue in, the reviewer whose
       * post produced four complaints. They did nothing to you; four other
       * people did, on a post of theirs. For an account that has never
       * spoken to you this is the entire page, and it is the only thing
       * that answers "who is this and why do they keep turning up".
       *
       * Each tile names WHO tagged you, because on somebody else's post
       * that is the fact that decides what you do next — and that person is
       * one click away, where this page's own question gets asked of them.
       */
      person.taggedIn.length
        ? card('Posts of theirs you were tagged in',
            person.taggedIn.length === 1
              ? 'One, by somebody else.'
              : `${person.taggedIn.length}, by other people.`,
            el('div.grid-gallery', person.taggedIn.map(taggedTile)))
        : null,

      card('Every thread', null,
        person.conversations.length
          ? el('ul.threadlist', person.conversations.map(threadRow))
          /* An empty state about THIS PERSON, not about how much of the
           * product is built. What we have or have not finished is not a fact
           * about the customer they are looking at. */
          : el('p.hint', { style: 'margin:0' },
              person.isCustomer ? 'No threads with this person yet.'
                : 'They have never messaged us.')),
    ].filter(Boolean));
  });
});

/* The EARLIER of the two, not whichever we happened to compute. Taking the
   observed one alone said "first heard from 7h ago" about somebody who has
   been a customer since last October. */
function earliest(a, b) {
  const times = [a, b].filter(Boolean).map((at) => new Date(at)).filter((d) => !Number.isNaN(+d));
  return times.length ? new Date(Math.min(...times)).toISOString() : null;
}

const CATEGORY_WORD = {
  praise: 'Praise', complaint: 'Complaint', abuse: 'Abuse',
  enquiry: 'Question', other: 'Nothing for us', unknown: 'Not categorised',
};

/*
 * ONE OF THEIR POSTS, STORIES OR COMMENTS — the same card the Interactions
 * grids use, cut down. Deliberately the same shape: somebody arriving here
 * from a mention card should recognise what they are looking at, and the
 * reading, the state and the metrics are the reason to look.
 */
function touchTile(item) {
  const ref = String(item.refId);
  /*
   * THE TILE POINTS AT THE THING ON IT, not at the screen it lives on.
   * Two of these three went to a bare grid and the third carried a `?p=`
   * that nothing read, so every tile on this page — which is a history,
   * and whose whole use is "what was that one" — answered with a list.
   */
  const where = ref.startsWith('stm-') ? `/app/story-mentions.html?i=${ref}`
    : ref.startsWith('cmt-') ? `/app/posts.html?p=${item.postRefId}`
    : `/app/mentions.html?i=${ref}`;
  const kind = ref.startsWith('stm-') ? 'their story'
    : ref.startsWith('cmt-') ? 'on our post'
    : (item.kind === 'post' ? 'in a caption' : 'in a comment');

  return el('div.gtile', [
    mediaTile(item, { label: kind, onclick: () => { location.href = where; } }),
    item.withheld
      ? el('p.gtile-cap', el('span.hint', `Held back — ${item.withheld}.`))
      : ((item.caption || item.body) ? el('p.gtile-cap', `“${item.caption || item.body}”`) : null),
    readingBlock(item, { compactLine: true }),
    el('div.gtile-state', handledChips(item)),
    cardFoot([
      when(item.at),
      item.likeCount ? el('span', `${compact(item.likeCount)} likes`) : null,
      item.commentCount ? el('span', `${compact(item.commentCount)} comments`) : null,
    ].filter(Boolean)),
  ].filter(Boolean));
}

/*
 * A POST OF THEIRS THAT SOMEBODY ELSE TAGGED US UNDER.
 *
 * Same tile, one line different and that line is the whole point: the
 * handle it names is the TAGGER, not the owner of the page you are on. Drop
 * it and the tile reads as something this account did, which is the exact
 * confusion this section exists to prevent.
 */
function taggedTile(item) {
  const tile = touchTile(item);
  tile.prepend(el('p.gtile-by', [
    'Tagged by ',
    el('a.wholink', { href: `/app/person.html?h=${encodeURIComponent(item.handle)}` }, item.handle),
  ]));
  return tile;
}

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
