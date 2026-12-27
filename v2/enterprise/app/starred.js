/**
 * Starred — what one person set aside to come back to.
 *
 * THE OTHER HALF OF A BOOKMARK. A star that can be put on is a feature; a
 * star that can be put on and never found again is a button that does
 * nothing. This screen exists so the control on the other six surfaces means
 * something, and it is the reason the control is worth having at all.
 *
 * PRIVATE, AND IT SAYS SO ON THE PAGE. Everything else on this product's
 * interaction screens is shared — who holds it, whether it is finished, what
 * a colleague noted. A star is the one mark that is nobody's business but the
 * person who made it, and somebody deciding whether to star a complaint needs
 * to know that before they press it, not after.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * ONE SECTION PER KIND, AND A CARD GRID IN EVERY ONE OF THEM.
 *
 * The first version was one flat list of thin rows: a chip saying what the
 * thing was, the handle, one line of its words. It was readable and it was
 * wrong, for two reasons that are really the same reason.
 *
 * A STORY AND A DIRECT MESSAGE ARE NOT THE SAME THING. A story is a picture
 * with a clock on it — how long is left, or that it is gone from Instagram
 * and this is the only copy anybody has. A DM is who, how big, how long they
 * have waited, whether the window is closing. Flattened into one row shape,
 * the story loses the clock that is the whole reason to keep it and the DM
 * loses the wait that is the whole reason to open it.
 *
 * AND A COLLECTION IS NOT A QUEUE. The second version fixed the first by
 * giving two kinds their own screen's card and leaving the other two as
 * their own screen's LIST ROW — a comment row under a post, an inbox row.
 * Side by side in four sections those rows said the wrong thing about this
 * screen: a row is a shape you work down, and it implies a next item and an
 * order to get through. Nothing here is next. Four stars are four unrelated
 * things somebody set aside on four different days, and the shape for that
 * is a card.
 *
 * So all four sections are card grids. Two of the cards are exactly what
 * Mentions and Story mentions draw, from `gallery.js`, because a collected
 * thing must not read differently from the thing — a second, thinner
 * rendering is a screen to learn twice, and the two copies drift the first
 * time either is improved. The other two had no card anywhere, and are
 * built in the same file out of the same pieces, so one grid holds one
 * family of card and not four dialects of one.
 *
 * WHAT CHANGES IS "OPEN", and only that. On its own grid, opening is a panel
 * over the list; from here it is a navigation to the screen the thing lives
 * on. So it is a link rather than a button — middle-click, open-in-new-tab
 * and "where does this go" in the status bar are not things a button can
 * fake, and from a collection those are exactly what somebody reaches for.
 * ──────────────────────────────────────────────────────────────────────────
 *
 * ORDERED BY WHEN IT WAS STARRED, inside each section. Not by when the thing
 * happened: the order somebody put things aside in is the only order they can
 * predict, and a list that reshuffles itself because a customer replied is a
 * list you cannot build a habit on.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, panel, loading, note, button, toast, time, count,
} from '/shared/ui.js';
import {
  mentionTile, storyTile, commentTile, conversationTile, starButton,
  partnerControl, partnerTags,
} from '/shared/gallery.js';

/*
 * THE SECTIONS, IN THE ORDER THEY ARE LOOKED FOR.
 *
 * Stories first because they are the ones that expire — a starred story is
 * often the only copy left of it, and that makes it the one thing on this
 * screen that can stop existing elsewhere while somebody is not looking.
 */
/*
 * WHICH CARD DRAWS WHICH KIND.
 *
 * AT MODULE SCOPE, NOT INSIDE `page`. A `const` declared in the page body
 * below the first `await draw()` is in its temporal dead zone while that
 * first draw runs, and the whole screen renders as one line of red error
 * text — which is what this map did on its first run. Nothing here closes
 * over the signed-in person, so nothing here needs to be in there.
 */
const TILE = {
  'story mention': storyTile,
  mention: mentionTile,
  comment: commentTile,
  conversation: conversationTile,
};

const SECTIONS = [
  {
    of: 'story mention',
    head: 'Stories',
    line: 'Where somebody put you on their story. Instagram drops these after a day; '
      + 'what is here is ours to keep.',
  },
  {
    of: 'mention',
    head: 'Mentions and captions',
    line: 'Where you were named — in somebody\u2019s caption, or in a comment under their post.',
  },
  {
    of: 'comment',
    head: 'Comments',
    line: 'Comments under your own posts.',
  },
  {
    of: 'conversation',
    head: 'Direct messages',
    line: 'Threads from the inbox.',
  },
];

page(
  {
    portal: 'enterprise',
    title: 'Starred',
    subtitle: 'What you put a star on, wherever you were standing. Only you can see this.',
  },
  async ({ host, me }) => {
    /*
     * THE HANDSHAKE IS ON THESE CARDS TOO, and this is the screen where it
     * earns its place twice over. Somebody stars a story mention on Tuesday
     * because it looked like it might be something; this is where they come
     * back on Thursday having decided that it is. Leaving the control off
     * the collection would mean the decision has to be taken back to the
     * screen the thing came from.
     */
    let tags = new Map();
    await draw();

    async function draw() {
      await loading(host, async () => {
        const [rows, partners] = await Promise.all([data.starred.list(), partnerTags(me)]);
        tags = partners;
        return rows;
      }, (rows) => {
        if (!rows.length) {
          mount(host, panel('Nothing starred yet', null, empty()));
          return;
        }

        const gone = rows.filter((row) => row.gone);
        mount(host, [
          ...SECTIONS
            .map((section) => [section, rows.filter((row) => row.of === section.of)])
            /* A section with nothing in it is furniture. Four empty headings
             * would make a screen with one starred story look like a screen
             * that is mostly broken. */
            .filter(([, kept]) => kept.length)
            .map(([section, kept]) => sectionCard(section, kept)),
          gone.length ? goneCard(gone) : null,
        ].filter(Boolean));
      });
    }

    function sectionCard(section, rows) {
      return panel(
        `${section.head} (${count(rows.length)})`,
        section.line,
        el('div.grid-gallery', rows.map(tileFor)),
      );
    }

    /**
     * WHEN IT WAS STARRED — the fact that explains the order.
     *
     * Every card already carries a time, and it is the wrong one: how long
     * ago the customer wrote, not how long ago somebody set it aside. Sorted
     * by the second and showing only the first, the sections look shuffled.
     * It goes in the acts row rather than the facts, because it is a fact
     * about this screen's own list and not about the thing it is listing.
     */
    function when(row) {
      return el('span.hint.starwhen-t', ['starred ', time(row.starredAt)]);
    }

    /**
     * ONE CARD PER STARRED THING, whatever kind it is.
     *
     * Two of the four are the card their own screen draws, unchanged. The
     * other two have no card anywhere else — a comment and a conversation
     * are list rows on the screens they live on — and the note at the top
     * of `gallery.js`'s medialess pair says why a collection asks for a card
     * where a queue asks for a row.
     */
    function tileFor(row) {
      return TILE[row.of](row.item, {
        me: me.employeeRefId,
        /* A LINK, NOT A BUTTON. See the note at the top: from a collection,
         * opening is a navigation, and a navigation has to behave like one. */
        openHref: row.href,
        acts: [
          starButton(row.refId, { starred: true, after: draw }),
          /* No `after`: the handshake repaints itself and every sibling for
           * the same account. A redraw here would also be wrong — unstarring
           * removes the card from this screen and tagging does not, so the
           * two controls genuinely want different things. */
          partnerControl(row.refId, { tags, me, can: !row.item?.anonymous && !row.item?.us }),
          when(row),
        ],
      });
    }

    /**
     * STARS WHOSE TARGET IS GONE, kept and said plainly.
     *
     * Dropping them would leave somebody looking for a thing they remember
     * starring, finding nothing, and having no way to tell a deleted comment
     * from a broken screen. In their own card at the foot, because they are
     * not a kind of thing — they are the absence of one.
     */
    function goneCard(rows) {
      return panel(
        `No longer here (${count(rows.length)})`,
        'Whatever these were has gone from the account. The star is all that is left of them.',
        el('ul.starlist', rows.map((row) => el('li.starrow.gone', [
          el('div.starrow-main', [
            el('p.starrow-what', 'Gone from the account.'),
            el('div.starrow-meta', [el('span.hint', ['starred ', time(row.starredAt)])]),
          ]),
          el('div.starrow-right', [button('Take the star off', () => unstar(row), 'quiet')]),
        ]))),
      );
    }

    /**
     * Not a shrug. Somebody on this screen with nothing on it has either
     * never used the star or cannot find where it is, and the empty state is
     * the only place left to answer the second one.
     */
    function empty() {
      return el('div', [
        note('info', 'The star sits on every mention, story mention, comment and direct message '
          + '\u2014 on the card, in the list, and inside the one you have open.'),
        el('p.hint', { style: 'margin:12px 0 0' },
          'Starring changes nothing about the work: it does not assign it, does not close it, '
          + 'and nobody else on the account is told. It is a way back to something, and that is all.'),
      ]);
    }

    async function unstar(row) {
      try {
        await data.starred.unstar(row.refId);
        toast('Star taken off.');
        void draw();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }
  },
);
