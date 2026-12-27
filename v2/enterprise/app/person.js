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
  button, toast, explain, emptyState,
} from '/shared/ui.js';
import { chipMeaning } from '/shared/chip-meanings.js';
/* `replyBox`, `resolveAction` and `handAction` are the Inbox's own three,
   shared rather than copied. See the block at the foot of gallery.js. */
import {
  mediaTile, readingBlock, handledChips, noteStrip, cardFoot, cardActions, when, noteBox,
  historyTrail, chatThread, handleActions, menuButton,
  atBottom, replyBox, resolveAction, handAction,
} from '/shared/gallery.js';

const MOOD_TONE = { happy: 'good', unhappy: 'bad', neutral: 'flat', unclear: 'unknown' };

/*
 * A COUNTED CHIP MEANS TWO THINGS AND HAS ROOM TO SAY ONE.
 *
 * "Complaint 4" carries the word, which `chip-meanings.js` already explains
 * everywhere else, and the number, which is this screen's own and means
 * something narrower than it looks: four of this person's messages, pooled
 * across tags, comments and stories \u2014 not four complaints about one order
 * and not four on this surface. Both halves, or the panel is explaining the
 * half nobody was asking about.
 */
function tally(meaning, n, what) {
  const counted = `${n} of what they have sent ${n === 1 ? 'was' : 'were'} ${what}, `
    + 'across every tag, comment and story.';
  return meaning ? `${meaning} ${counted}` : counted;
}
const STANDING = {
  champion: { label: 'Champion', tone: 'good', line: 'They keep saying good things about you, unprompted.' },
  critic: { label: 'Critic', tone: 'warn', line: 'They keep running into problems. That is not the same as disliking you.' },
  neutral: { label: 'Neutral', tone: null, line: 'Nothing strong either way yet.' },
  hostile: { label: 'Hostile', tone: 'bad', line: 'Abuse rather than feedback. Nothing here is a customer problem to solve.' },
};

page({ portal: 'enterprise', title: 'A person', subtitle: null }, async ({ host, me }) => {
  /*
   * REACHABLE BY HANDLE AS WELL AS BY REF, because every place a handle is
   * written — a mention card, a comment in somebody else's comment section,
   * a thread — is somewhere a person will click it, and the handle is all
   * those surfaces have to go on.
   */
  const refId = param('p');
  const handle = param('h');
  if (!refId && !handle) {
    /* Landing here with no reference is not an error — it is a page waiting
     * for a choice made somewhere else. So it names where that choice lives
     * and puts the door in the room. */
    mount(host, emptyState({
      mark: 'user',
      title: 'No person opened yet',
      /* NOT "at the top of a thread". The word is not one this product uses
       * anywhere a customer can read it — see the note above `dmPanel`. */
      body: 'Every handle in the product is a way in — on a mention, under one of your '
        + 'posts, or at the top of a direct message. Open one and their whole history '
        + 'is here.',
      action: el('a.btn.quiet', { href: '/app/mentions.html' }, 'Go to mentions'),
    }));
    return;
  }

  const canAssign = me.permissions.includes('conversations.assign');
  /* Replying is a write and so is closing. A role granted `conversations.view`
   * alone is here to read, and must not be shown controls that change what
   * everybody else on the account sees. */
  const canReply = me.permissions.includes('conversations.reply');
  const canHandle = canReply || canAssign;
  /*
   * WHAT THE CARDS NEED TO BE ACTED ON. The grid screens load both of these
   * for exactly the same reason: `handleActions` hands work to a colleague
   * by name and closes it with the account's own vocabulary, and neither is
   * derivable from the person being looked at.
   */
  const [people, filterSet] = await Promise.all([
    data.team.employees({}), data.interactions.filters(),
  ]);

  /*
   * REDRAW WITHOUT THROWING THE READER TO THE TOP.
   *
   * Sending a message, resolving a piece of work or handing it on all change
   * numbers at the top of this page, so the honest response to each is to
   * rebuild it. But this pane is now a chat, and people send two or three
   * messages in a row: a full rebuild that scrolls the page back to the
   * identity card between every one of them makes the surface unusable for
   * the thing it was just made able to do.
   *
   * The shell owns the scroll, not the window — the app is 100vh with its
   * own scrolling middle — so this finds whichever ancestor actually
   * scrolls and puts it back where it was.
   */
  const redraw = async () => {
    let box = host;
    while (box && box.scrollHeight <= box.clientHeight + 4) box = box.parentElement;
    const was = box ? box.scrollTop : 0;
    await draw();
    if (box) box.scrollTop = was;
  };

  /*
   * THE SAME THREE ACTS AS EVERY GRID, from the same module. A tag read on
   * this page is the same tag as on Mentions and the same work on the same
   * person's day; being able to see it and not hand it on meant leaving the
   * page to do the thing the page had just told you needed doing.
   */
  const acts = {
    people, canAssign, canHandle, canReply, vocab: filterSet, after: () => redraw(),
  };

  /*
   * ═════════════════════════════════════════════════════════════════════
   * HOW MUCH OF THEM IS ON SCREEN.
   *
   * Three lists on this page grow without limit: everything they sent,
   * every post of theirs we were named on, and the pooled trail of
   * everything we did. All three were drawn whole. A regular — the account
   * that tags this business every week — is the person somebody most often
   * opens this page for, and is exactly the person for whom it built four
   * hundred cards before showing anything.
   *
   * Each section keeps its own count, so asking for more of one does not
   * silently reload the other two. Null means “whatever the source gives
   * first”, which keeps the default in one place rather than two.
   * ═════════════════════════════════════════════════════════════════════
   */
  const show = { touches: null, taggedIn: null, trail: null };

  /**
   * “Showing 12 of 48” and the press that asks for the next twelve.
   *
   * Returns null when there is nothing held back — a line saying “all 4 of
   * 4” under a list of four is furniture, and a disabled button under it is
   * worse.
   */
  function more(person, key, { unit = '', verb = 'more' } = {}) {
    const list = person.lists?.[key];
    if (!list || list.shown >= list.total) return null;
    const step = person.lists.step;
    return el('div.showmore', [
      /* The card's own heading says what is being counted, so the two grids
       * pass no unit — "Showing 12 of 48 of them" under "Everything they
       * have sent you" is the heading said twice and worse the second
       * time. The trail passes one because it also says which end. */
      el('p.showmore-says',
        `Showing ${count(list.shown)} of ${count(list.total)}${unit ? ` ${unit}` : ''}.`),
      button(`Show ${Math.min(step, list.total - list.shown)} ${verb}`, async () => {
        show[key] = list.shown + step;
        await redraw();
      }, 'quiet.sm'),
    ]);
  }

  const draw = () => loading(host, () => data.people.profile({ refId, handle, show }), (person) => {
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
          /*
           * THE NAME, NOT THE HANDLE A SECOND TIME.
           *
           * The page head above already prints `@kettle.and.co` — that is
           * what `setTitle` is for, and it is what the browser history and a
           * bookmark get. This card printed the same eight characters again
           * 50px lower at nearly the same weight, so the single most
           * prominent slot on the page was spent twice on one string. It
           * leads with who they are and keeps the handle in the line below,
           * which is also the order you would read them in.
           */
          el('h2', [
            person.displayName || person.handle,
            /*
             * EVERY BADGE HERE IS A PLATFORM FACT, and we only hold them for
             * somebody who has MESSAGED us — a scoped id is what
             * `getInstagramUserProfile` is keyed on. For a person we know
             * only from a tag they are not false, they are unknown, so they
             * are absent rather than drawn as "not verified".
             */
            /*
             * SAID BOTH WAYS, not only the bad one.
             *
             * This drew "not a customer" and nothing at all for somebody who
             * is one, so the commonest case was silent — and silence is not
             * a reading. Somebody glancing at a page with no badge could not
             * tell whether it meant "they are a customer", "we have not
             * worked it out", or "the badge is only drawn sometimes".
             *
             * THE RULE IS BELOW, in the note: a customer is anybody who has
             * come to us by ANY route they have — a message, a tag, a
             * comment, a story. The account whose post somebody ELSE tagged
             * us under has not, and is the case this exists for.
             */
            person.isCustomer
              ? badge('customer', 'good')
              : badge('not a customer', 'warn'),
            person.isVerified ? badge('verified', 'info') : null,
            person.followsUs ? badge('follows you', null) : null,
          ].filter(Boolean)),
          el('p.hint', [
            /* Only when it is not already the heading, which it is for
             * somebody the platform gave us no name for. */
            person.displayName ? person.handle : null,
            person.displayName ? ' · ' : null,
            label(person.platform),
            ' · first heard from ', time(earliest(person.interactions.firstAt, person.firstSeenAt)),
          ].filter((part) => part !== null)),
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

      /*
       * THREE STACKED BLOCKS OF COUNTING BECAME ONE, because they were one
       * thought and the page made you assemble it.
       *
       * What was here: a standing strip, then four stat tiles, then a strip
       * of four more counts — three full-width blocks in a row, every one of
       * them a number about this person. Three faults ran through them.
       *
       *   MOOD WAS SAID TWICE, 30px apart. The standing strip read "Neutral
       *   — nothing strong either way yet" and the fourth tile read
       *   "● Neutral / how they usually sound". The fourth tile was also a
       *   STAT TILE WITH NO STAT: a row whose grammar is a big number over a
       *   unit, with a chip dropped into the number's place.
       *
       *   THE BREAKDOWN WAS AN ORPHAN. "1 thread · 1 mention · 0 story tags
       *   · 1 comment" sums to 3, which is the FIRST tile. It is that
       *   number's own breakdown and it sat below all four, in its own card,
       *   reading as a fifth unrelated row of counts.
       *
       *   NOBODY SAID THE HEADLINE. Three tiles each showing 3 means
       *   everything they have ever sent is open and none of it has been
       *   answered. That is the page's whole point and it was left as
       *   arithmetic for the reader.
       *
       * So: the standing keeps its own strip, because it is about THEM. The
       * rest is about US, it gets one card, it opens with the sentence, and
       * the breakdown sits under the number it breaks down.
       */
      el(`div.standingnote.${standing.tone || 'flat'}`, [
        el('strong', standing.label),
        el('span', standing.line),
      ]),

      /*
       * WHAT WE HAVE LEARNED ABOUT THEM — AT THE TOP, WITH THEM.
       *
       * A note on a comment belongs to that comment: "checked with ops, we
       * do not sell the liners separately" is about that question and dies
       * with it. What had nowhere to live is the thing about the PERSON —
       * they are wholesale not retail, they are a journalist, they have been
       * promised a refund twice and must not be promised a date again. It
       * outlives every thread it was learned in, and the next contact will
       * be on another surface entirely.
       *
       * IT SITS DIRECTLY UNDER THEIR CARD because it is a fact about THEM,
       * in the same class as their name and their standing — and because
       * "do not send them the discount code" is worth nothing read after
       * you have sent it. Buried under the grids it was a record; here it
       * is a warning.
       *
       * MANY, BY MANY, IN ORDER. Not one editable field — that would let
       * the fourth person to open this page quietly delete what the first
       * three learned, with nothing saying it had happened. Every note is
       * signed and dated and stays.
       */
      notesCard(person, redraw),

      card('Where this has got to', null, [
        owedLine(person.interactions),
        el('div.grid.cols-3.owed-stats', [
          tile(count(person.interactions.total), 'times they have come to you'),
          tile(count(person.interactions.open), 'still open',
            person.interactions.open > 0 ? 'warn' : null),
          tile(count(person.interactions.unanswered), 'never answered',
            person.interactions.unanswered > 0 ? 'bad' : null),
        ]),
        /*
         * WHERE THE FIRST NUMBER CAME FROM, under the first number.
         *
         * Its cells used to be links to `/app/inbox.html` and
         * `/app/mentions.html` with no parameter on them — the same fault
         * as every other dead deep link: a number that promises its own
         * evidence and delivers the unfiltered list of everybody's. The
         * evidence is already further down THIS page, so that is where they
         * go.
         */
        el('div.breakdown', [
          ['direct message', 'direct messages', person.interactions.threads, '#dms'],
          ['mention', 'mentions', person.interactions.mentions, '#sent'],
          ['story tag', 'story tags', person.interactions.stories, '#sent'],
          ['comment on our posts', 'comments on our posts', person.interactions.comments, '#sent'],
        ].map(([one, many, n, href]) => {
          /* "1 story tags" is the kind of sentence that makes a reader stop
           * and check whether the number is right. */
          const word = n === 1 ? one : many;
          return el(`span.breakdown-cell${n ? '' : '.none'}`, [
            el('strong', String(n)), ' ', (n ? el('a', { href }, word) : el('span', word)),
          ]);
        })),
      ]),

      /*
       * TWO CARDS THAT WERE EACH 85% EMPTY, SIDE BY SIDE.
       *
       * Topics and the tallies are both "what they talk about and how it
       * sounds". Full width, one above the other, each held two chips
       * against 700px of nothing and the pair read as a page that had run
       * out of things to say. Half the width each, in one row, and they
       * read as two halves of one answer.
       *
       * "Across everything they have sent" also went: it was a near-synonym
       * of the heading two cards below it ("Everywhere they have tagged or
       * written to us") while meaning something else entirely — one is a
       * tally, the other is the things themselves.
       */
      /*
       * BELOW HERE THE PAGE SPLITS, and the split is the product's own.
       *
       * Everything on the left is PUBLIC: what they said where other people
       * could see it, and what we did about it. On the right is the one
       * place they spoke to us privately. Those are different in kind —
       * different surfaces, different reply rules, different reply windows
       * — and the page used to end with a list of links to the second,
       * labelled "Every thread", which is a word this product does not use
       * anywhere a customer-facing person can see it. Everything here is a
       * mention, a story mention, or a direct message.
       *
       * So the messages are READ HERE rather than linked to. "What have
       * they actually said to us" is the question this page exists for, and
       * it was the one question that sent you to another screen.
       */
      el('div.personsplit', [
       el('div.personsplit-main', [
      el('div.grid.cols-2', [
        card('What they keep coming about', 'The model\u2019s own words.',
          person.topics.length
            ? el('ul.topicchips', person.topics.map((topic) => el('li',
                /* THE SAME ANSWER FOR EVERY ONE OF THEM, because the chip is
                 * the model's own word and we cannot explain a word we did
                 * not choose. What needs saying is what the row IS \u2014 a
                 * summary of their history, not a label anybody applied. */
                explain(el('span.chip', topic),
                  `Something the model saw them come back to. Drawn from everything `
                  + `this person has sent, not from one message.`))))
            : el('p.hint', { style: 'margin:0' }, 'Nothing recorded yet.')),

        /*
         * HOW THEY SOUND AND WHAT ABOUT, over everything rather than one
         * surface. The question a person page is actually asked: is this
         * somebody who is usually fine and has had one bad week, or
         * somebody for whom every contact has been a complaint?
         */
        Object.keys(person.categories).length
          ? card('How it has landed', 'Every tag, comment and story, pooled.',
              el('div.spread', [
                el('div.spread-half', [
                  el('p.dialog-sub', 'What it was'),
                  el('ul.topicchips', Object.entries(person.categories)
                    .sort((a, b) => b[1] - a[1])
                    .map(([key, n]) => el('li', explain(el('span.chip', [
                      CATEGORY_WORD[key] || key, ' ', el('strong', String(n)),
                    ]), tally(chipMeaning(CATEGORY_WORD[key] || key), n, 'read that way'))))),
                ]),
                el('div.spread-half', [
                  el('p.dialog-sub', 'How it sounded'),
                  el('ul.topicchips', Object.entries(person.moods)
                    .sort((a, b) => b[1] - a[1])
                    .map(([key, n]) => el('li', explain(el('span.chip', [
                      el(`span.meter-dot.${MOOD_TONE[key] || 'unknown'}`), ' ',
                      label(key === 'unknown' ? 'unclear' : key), ' ', el('strong', String(n)),
                    ]), tally(chipMeaning(key === 'unknown' ? 'unclear' : key), n, 'sounded that way'))))),
                ]),
              ]))
          : null,
      ].filter(Boolean)),

      /*
       * THE GRID THE PAGE WAS MISSING: every post of theirs we were tagged
       * in, every story, every comment, with what we made of it and where it
       * got to. Newest first — on a person page the question is "what now".
       */
      anchored('sent', card('Everything they have sent you',
        /*
         * IT SAYS WHY IT DISAGREES WITH THE NUMBER ABOVE IT.
         *
         * "3 times they have come to you", then four hundred pixels lower,
         * "2, newest first". Both are right — the third is a DM thread and
         * threads are the section below — but a reader who counts finds the
         * page contradicting itself and has no way to learn it has not.
         */
        inPublic(person),
        person.touches.length
          ? el('div', [
              el('div.grid-gallery', person.touches.map((t) => touchTile(t, acts))),
              more(person, 'touches'),
            ].filter(Boolean))
          : el('p.hint', { style: 'margin:0' }, 'Nothing from them on any post or story yet.'))),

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
            /* THE WHOLE COUNT, not the number drawn. The subtitle names how
             * many posts of theirs we are on; the line under the grid says
             * how many of those are on screen. Two different facts, and the
             * subtitle was the one that would have started lying first. */
            person.lists.taggedIn.total === 1
              ? 'One, by somebody else.'
              : `${person.lists.taggedIn.total}, by other people.`,
            el('div', [
              el('div.grid-gallery', person.taggedIn.map((t) => taggedTile(t, acts))),
              more(person, 'taggedIn'),
            ].filter(Boolean)))
        : null,

      /*
       * EVERYTHING WE DID, pooled across everything they sent.
       *
       * Each tag, comment and story already carried its own trail behind a
       * History button on its own card. Nobody could see the shape of the
       * relationship from that: four separate dialogs, each a fragment, and
       * no way to ask "what have we actually done for this person". Same
       * rows, one sequence.
       */
      doneCard(person, more),
       ].filter(Boolean)),

       messagePane(person, { canAssign, onChanged: redraw, me }),
      ]),
    ].filter(Boolean));
  });

  await draw();
});

/*
 * AN ID ON THE SECTION, so the breakdown's cells land on their own evidence.
 *
 * Set on the card rather than wrapped around it: a wrapper would break the
 * `.grid` the cards sit in and the anchor would own a box of its own.
 */
function anchored(id, section) {
  section.id = id;
  return section;
}

/*
 * WHAT IS OUTSTANDING, in one sentence, before any of the numbers.
 *
 * Three tiles each reading 3 is the page's headline written as a puzzle.
 * Said plainly it is the only line on the page anybody has to read.
 */
function owedLine({ total, open, unanswered }) {
  if (!total) {
    return el('p.owed.flat', 'Nothing from them yet — their handle is here because '
      + 'of something that happened on their ground.');
  }
  if (unanswered >= total && total > 1) {
    return el('p.owed.bad',
      `Nothing they have sent has ever been answered — all ${count(total)} of them.`);
  }
  if (unanswered) {
    return el('p.owed.bad',
      `${count(unanswered)} of their ${count(total)} ${unanswered === 1 ? 'has' : 'have'} `
      + 'never been answered.');
  }
  if (open) {
    return el('p.owed.warn',
      `Every one of them has been answered. ${count(open)} ${open === 1 ? 'is' : 'are'} `
      + 'still open.');
  }
  return el('p.owed.good', 'Nothing outstanding. Everything they have sent has been handled.');
}

/*
 * The gallery's subtitle, and it reconciles itself with the total above it.
 */
function inPublic(person) {
  const shown = person.touches.length;
  const threads = person.interactions.threads;
  if (!shown) return null;
  const head = shown === 1 ? 'One, newest first.' : `${shown}, newest first.`;
  if (!threads) return head;
  return `${head} The other ${threads === 1 ? 'one came' : `${threads} came`} by message `
    + '\u2014 read those on the right.';
}

/*
 * The note thread, and the box to add to it.
 *
 * REDRAWS THE PAGE rather than appending to the list by hand: the note is
 * also an audit line and a change to what this page says, and a screen that
 * paints its own optimistic copy is how a list and its source start to
 * disagree.
 */
function notesCard(person, redraw) {
  const box = noteBox({
    label: 'Add a note about them',
    placeholder: 'Anything the next person to pick this up should know.',
    hint: 'colleagues only \u2014 never sent to Instagram',
    rows: '3',
  });
  const save = button('Save the note', async () => {
    const text = String(box.value || '').trim();
    if (!text) { toast('Write the note first.', 'warn'); return; }
    try {
      await data.people.note(person.handle, text);
      toast('Noted.');
      await redraw();
    } catch (error) {
      toast(error.message, 'bad');
    }
  });

  const acts = el('div.pnote-acts', save);
  const adder = el('div.pnote-add', [box, acts]);

  /*
   * NOTHING WRITTEN YET IS NOT A SECTION — AND IT IS NOT A CARD EITHER.
   *
   * First pass, an empty note card was a heading, a sentence about
   * emptiness, a textarea and a primary button: 190px of furniture above
   * the first fact, on every person nobody has needed to note, which is
   * most of them. That got cut to a heading, a sentence about emptiness
   * and a quiet button — still a titled, bordered section whose entire
   * content was the word "nothing" and a thing to press.
   *
   * A card earns its frame by holding something. This one holds an
   * invitation, so it is just the invitation: one button, the size of a
   * button. "Internal notes" is not a heading anybody needs before there
   * are any; the button says the word, and the box it opens says the rest.
   */
  if (!person.notes.length) {
    const open = button('Add an internal note', () => {
      acts.append(cancel);
      slot.replaceChildren(adder);
      adder.querySelector('textarea')?.focus();
    }, 'addnote');
    /* Opened by mistake, it must be closable, or the only way back to the
       small button is a page reload. */
    const cancel = button('Never mind', () => {
      cancel.remove();
      slot.replaceChildren(open);
    }, 'quiet');
    const slot = el('div.addnote-slot', open);
    return slot;
  }

  return card('Internal notes',
    `${person.notes.length} ${person.notes.length === 1 ? 'note' : 'notes'}, oldest first. `
      + 'Everyone on the account can read and add to these.',
    [
      el('ul.pnotes', person.notes.map((entry) => el('li.pnote', [
        el('div.pnote-head', [
          el('strong', entry.by),
          el('span.hint', ['\u00b7 ', time(entry.at)]),
        ]),
        el('p.pnote-body', entry.body),
      ]))),
      adder,
    ]);
}

/*
 * One trail out of every trail, newest last, so it reads as a sequence.
 */
function doneCard(person, more) {
  if (!person.trail?.length) return null;
  /*
   * EARLIER IS ABOVE, because the sequence reads downwards. The grids above
   * are newest-first and grow at the bottom; this one is oldest-first and
   * grows at the top, and putting its control at the foot would have asked
   * somebody to press “show more” at the end of a list to make something
   * appear at the start of it.
   */
  return card('Everything we did',
    'Every tag, comment, story and message from them, in one sequence.',
    el('div', [
      more(person, 'trail', { unit: 'entries — the most recent', verb: 'earlier' }),
      historyTrail(person.trail),
    ].filter(Boolean)));
}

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
function touchTile(item, acts = null) {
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
      : ((item.caption || item.body) ? el('p.gtile-cap.said.quoted', `“${item.caption || item.body}”`) : null),
    readingBlock(item, { compactLine: true }),
    /* What a colleague said about it, without having to open anything — the
     * same strip the grids carry, for the same reason. */
    noteStrip(item),
    el('div.gtile-state', handledChips(item)),
    cardFoot([
      when(item.at),
      item.likeCount ? el('span', `${compact(item.likeCount)} likes`) : null,
      item.commentCount ? el('span', `${compact(item.commentCount)} comments`) : null,
    ].filter(Boolean)),
    /*
     * AND THE ACTS, which this page used to be the one place without.
     *
     * Every one of these tiles is a mention, a story tag or a comment that
     * also appears on a grid where it can be answered, assigned, noted,
     * closed and read back. Here it was a picture with a caption. Somebody
     * looking at one person's history is in the best position in the
     * product to decide what to do about any of it — and had to go and find
     * the same card on another screen to do it.
     *
     * One button and one menu, the same split as the grids: what somebody
     * does forty times a day is on the card, everything rare or
     * navigational is behind the ⋯.
     */
    acts
      ? cardActions([
          button(acts.canReply ? 'Open and reply' : 'Open',
            () => { location.href = where; }, 'quiet'),
          menuButton(handleActions(item, {
            people: acts.people.items,
            canAssign: acts.canAssign,
            canHandle: acts.canHandle,
            vocab: acts.vocab,
            after: acts.after,
            links: [
              { label: 'Open where it sits', href: where },
              item.permalink
                ? { label: 'See it on Instagram', href: item.permalink, external: true }
                : null,
            ],
          })),
        ])
      : null,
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
function taggedTile(item, acts = null) {
  const tile = touchTile(item, acts);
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

/*
 * WHAT THEY SAID TO US PRIVATELY, read in place — and answered in place.
 *
 * STICKY, because the column beside it is long and this is the thing you
 * keep glancing back at while reading it — a complaint under a post reads
 * differently when you can see they also wrote to you about it on Tuesday.
 *
 * THE WORD IS "DIRECT MESSAGES", not "threads". A thread is a thing in our
 * storage; what the person on this page did was send a message, or tag us
 * in a post, or tag us in a story. Those three are the whole vocabulary and
 * the screens that use a fourth word make somebody translate.
 *
 * ───────────────────────────────────────────────────────────────────────
 * ONE PERSON, ONE THREAD, AND IT WORKS.
 *
 * This pane used to be a row of tabs, one per conversation record, over a
 * read-only transcript and a link reading "Open it in the inbox to reply".
 * Two things were wrong with that, and the second is the bigger one.
 *
 * THE TABS WERE OUR FILING, SHOWN AS THEIR BEHAVIOUR. A conversation record
 * is a unit of work: we open a new one when a new subject comes up, so a
 * customer who has written twice about different things has two of them. On
 * Instagram they have ONE thread with us and always have had. Three tabs
 * headed "3 conversations by message" told the reader this person had
 * started three separate correspondences, which never happened. The work
 * items are still here — as markers down the thread, where they read as
 * what they are: our bookkeeping laid over their messages, not instead of
 * them.
 *
 * (The other half of that fix is in the repository, and it was worse: two of
 * the three tabs were not direct messages at all.)
 *
 * AND IT WAS A DEAD END. The page showed a customer waiting on an answer and
 * then sent you to another screen to give them one. The note that used to
 * sit here argued that a second composer would be "a second set of rules to
 * keep in step, and the first one to fall behind" — which is true, and the
 * answer to it is a SHARED composer, not a link. `replyBox`,
 * `resolveAction` and `handAction` now live in gallery.js, and this pane
 * mounts the same three the Inbox does.
 */
/* A marker, and a note of where it is, so the chip above the scroller can
   find it again after the pane is rebuilt. */
function mark(marks, conversation, children) {
  const node = el('div.dmmark', children);
  marks.set(conversation.refId, node);
  return node;
}

function messagePane(person, { canAssign, onChanged, me }) {
  const threads = [...(person.conversations || [])]
    .sort((a, b) => new Date(a.lastMessageAt) - new Date(b.lastMessageAt));

  if (!threads.length) {
    return el('aside.personsplit-side', anchored('dms', card('Direct messages', null,
      el('p.hint', { style: 'margin:0' },
        person.isCustomer
          ? 'They have never sent you a direct message. Everything from them '
            + 'is public — it is on the left.'
          : 'They have never messaged you.'))));
  }

  /*
   * THE LAST ONE IS THE LIVE ONE. A reply typed at the foot of a thread
   * continues that thread, and the thread's newest piece of work is what it
   * continues — the same thing that would happen in the Instagram app. It
   * is NAMED above the box rather than assumed, because "which of these am
   * I answering" is a question with a wrong answer.
   */
  const live = threads[threads.length - 1];
  const open = threads.filter((c) => c.status === 'open');

  /*
   * ───────────────────────────────────────────────────────────────────────
   * THE WORK ITEMS, OUTSIDE THE SCROLL.
   *
   * The markers are the right thing in the right place: our bookkeeping
   * said at the point in the conversation where it starts. But they scroll
   * away with it, and the pane opens at the newest message — so the first
   * thing you see is the LAST stretch, and the question "what else is open
   * with this person" is answered by scrolling up through their messages
   * looking for seams.
   *
   * One row above the scroller answers it without reading anything, and
   * each chip is the way down to its own stretch. This is NOT the tab row
   * coming back: a tab replaces the thread with one slice of it, and these
   * move you within one unbroken thread. Nothing is ever hidden.
   *
   * Only when there is more than one. With a single piece of work the chip
   * would sit directly above a marker saying the same words.
   * ───────────────────────────────────────────────────────────────────────
   */
  const marks = new Map();
  const jump = (refId) => {
    const marker = marks.get(refId);
    const scroller = marker?.closest('.dmscroll');
    if (!marker || !scroller) return;
    /* Measured rather than `scrollIntoView`, which also scrolls every
       ancestor — including the page — and would throw the reader out of the
       pane in order to move them inside it. */
    scroller.scrollTop += marker.getBoundingClientRect().top
      - scroller.getBoundingClientRect().top;
    /* A jump with no confirmation leaves you wondering whether it happened.
       It fades, because it is an answer to a press and not a state. */
    marker.classList.add('lit');
    setTimeout(() => marker.classList.remove('lit'), 1200);
  };

  const jumper = threads.length > 1
    ? el('div.dmjump', threads.map((c) => {
        const chip = el(`button.dmchip${c.status === 'open' ? '.open' : ''}`, {
          type: 'button',
          title: `Go to ${c.topic?.subject || c.subject || 'this part of the conversation'}`,
        }, [
          el('span.dmchip-dot'),
          el('span.dmchip-what', c.topic?.subject || c.subject || 'Direct message'),
          el('span.dmchip-state', c.status === 'open' ? 'open' : 'done'),
        ]);
        chip.onclick = () => jump(c.refId);
        return chip;
      }))
    : null;

  /*
   * STORY TAGS ARE IN HERE, and the subtitle says so when any are.
   *
   * They belong here — Instagram delivers a story tag as a message in this
   * thread and it lands in the direct inbox like anything else they send.
   * But the breakdown under the header counts a story tag in its own cell,
   * so somebody can be reading "0 direct messages" eight inches above a
   * card headed Direct messages with a conversation in it. Both are true;
   * only one of them is obvious. The line that costs nothing is this one.
   */
  const stories = threads.filter((c) => c.conversationKind !== 'direct_message').length;
  const alsoStories = stories
    ? ` Story tags arrive here too — ${stories === 1 ? 'one of these is' : `${stories} of these are`} a story they tagged you in.`
    : '';

  return el('aside.personsplit-side', anchored('dms', card('Direct messages',
    (threads.length === 1
      ? 'Everything they have sent you by message.'
      : `Everything they have sent you by message, oldest first. ${threads.length} `
        + `pieces of work run through it${open.length ? `, ${open.length} still open` : ''}.`)
      + alsoStories,
    [
      jumper,
      atBottom(el('div.dmscroll', threads.flatMap((c) => [
        /*
         * WHERE A PIECE OF WORK STARTS, said inside the thread rather than
         * above it, and carrying the two verbs for that stretch — so
         * resolving the delivery question does not mean first working out
         * which tab it was behind.
         */
        mark(marks, c, [
          el('div.dmmark-line', [
            el('span.dmmark-what', c.topic?.subject || c.subject || 'Direct message'),
            badge(c.status),
            c.assignedTo
              ? el('span.hint', c.assignedTo.name)
              : el('span.hint.unassigned', 'nobody has it'),
          ]),
          el('div.dmmark-acts', [
            resolveAction(c, { onChanged }),
            handAction(c, { canAssign, onChanged }),
          ].filter(Boolean)),
        ]),
        /* The story a story tag arrived as, inside the thread where the app
         * puts it. Its message carries no text, so without this the pane
         * drew an empty bubble with a timestamp under it. */
        chatThread(c.messages, {
          who: person,
          storyFor: (m) => (c.story && m === c.messages.find((x) => x.direction === 'inbound')
            ? c.story : null),
        }),
      ]))),
      threads.length > 1
        ? el('p.dmsending', [
            'Sending continues ',
            el('strong', live.topic?.subject || live.subject || 'this conversation'),
            '.',
          ])
        : null,
      replyBox(live, { who: person, onSent: onChanged, me }),
    ].filter(Boolean))));
}
