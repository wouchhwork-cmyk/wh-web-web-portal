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
import { page, param } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, panel, loading, note, button, toast, time, count,
  searchBox, select, focusAfterRemoval,
} from '/shared/ui.js';
import {
  mentionTile, storyTile, commentTile, conversationTile, starButton,
  partnerControl, partnerTags, hasAccount,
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

/*
 * THE SECTION HEADINGS LIVE HERE, AND THE KEYS LIVE IN THE DATA LAYER.
 *
 * `head` doubles as the label in the kind control, so the word on the
 * heading and the word in the dropdown cannot drift apart — which is the
 * only way a filter stays legible once there are five of them.
 */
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
    /* NOT "threads". The house vocabulary has one word for this and it is
     * not that one: mention, story mention, direct message, and
     * collectively a conversation. "Thread" is what the implementation
     * calls it, and it had got out onto a screen a customer reads. */
    line: 'Conversations you set aside from the inbox.',
  },
  /*
   * THE BROKEN ONES ARE A SECTION, not an afterthought at the foot. They
   * were drawn by their own function with their own heading written inline,
   * which meant the kind control could not offer them and the counts could
   * not include them. Same shape as the other four; only the card differs.
   */
  {
    of: 'gone',
    head: 'No longer here',
    line: 'Whatever these were has gone from the account. The star is all that is left of them.',
  },
];

const HEAD = Object.fromEntries(SECTIONS.map((s) => [s.of, s.head]));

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

    /*
     * ═════════════════════════════════════════════════════════════════════
     * A COLLECTION THAT ONLY GREW.
     *
     * Four stars need no search. A year of them is four long card grids and
     * no way to ask the only question anybody brings to a collection —
     * “where is that thing I put aside” — which is how a bookmark list
     * becomes a place things go to be forgotten. The star already had its
     * other half built (this screen); this is the half that keeps the screen
     * worth opening once it is full.
     *
     * TWO CONTROLS, and no more: the words, and which kind. Who it is from
     * is the words. When it was starred is the order, and an order that is
     * also a filter is a screen with two answers to “why is this not here”.
     *
     * In the URL like every other narrowed list here, which on a private
     * collection is for coming back to rather than for sending — the link
     * works for its owner and shows the next person their own stars.
     * ═════════════════════════════════════════════════════════════════════
     */
    const view = { term: param('q') || null, of: param('of') || null };
    let refocus = null;

    function push() {
      const url = new URL(location.href);
      url.search = '';
      if (view.term) url.searchParams.set('q', view.term);
      if (view.of) url.searchParams.set('of', view.of);
      history.replaceState(null, '', url);
    }

    await draw();

    async function draw({ quiet = false } = {}) {
      push();
      /*
       * A `?of=` THAT NAMES NOTHING RECOVERS RATHER THAN FAILING. The layer
       * refuses a kind it does not know, which is right for a caller and
       * wrong for a bookmarked URL — painting “this screen did not finish
       * loading” over somebody's own collection because a word in the
       * address is stale is the worse of the two failures. It is said out
       * loud, though: a narrowing silently ignored is a screen lying about
       * what it is showing.
       */
      const ask = async () => {
        try {
          return await data.starred.list({ term: view.term, of: view.of });
        } catch (error) {
          if (!view.of || error?.code !== 'VALIDATION_FAILED') throw error;
          view.of = null;
          push();
          toast('No such kind of star — showing all of them.', 'warn');
          return data.starred.list({ term: view.term });
        }
      };
      const work = async () => {
        const [result, partners] = await Promise.all([ask(), partnerTags(me)]);
        tags = partners;
        return result;
      };
      if (!quiet) {
        await loading(host, work, paint);
        return;
      }
      try {
        paint(await work());
      } catch (error) {
        toast(error?.message || 'The collection could not be refreshed.', 'bad');
      }
    }

    function paint(result) {
      /* NOTHING STARRED AT ALL is a different screen from NOTHING MATCHED,
       * and the bar belongs on the second one and not the first: a search
       * box over a collection somebody has never added to is a control for
       * a problem they do not have. */
      if (!result.total) {
        mount(host, panel('Nothing starred yet', null, empty()));
        return;
      }

      const sections = SECTIONS
        .map((section) => [section, result.items.filter((row) => row.of === section.of)])
        /* A section with nothing in it is furniture. Five empty headings
         * would make a screen with one starred story look like a screen
         * that is mostly broken. */
        .filter(([, kept]) => kept.length);

      mount(host, [
        starBar(result),
        ...sections.map(([section, kept]) => sectionCard(section, kept, result)),
        sections.length ? null : nothingMatched(result),
      ].filter(Boolean));

      if (refocus === 'of') {
        host.querySelector('.boardbar select')?.focus();
        refocus = null;
      }
    }

    /**
     * THE NARROWING BAR, AND THE LINE THAT SAYS WHAT IT DID.
     *
     * The kind control counts over the whole collection rather than over
     * what is on screen, so “Comments 3” goes on saying three while a
     * search has cut the screen to one — the number names what picking it
     * would get you, which is the only number a chooser can use.
     */
    function starBar(result) {
      const find = searchBox({
        value: view.term,
        placeholder: 'Search a handle or the words…',
        label: 'Search what you have starred',
        onChange: (next) => { view.term = next; void draw({ quiet: true }); },
      });
      const kind = select('of', [
        { value: '', text: `Everything (${result.total})` },
        ...result.kinds.map((k) => ({
          value: k.key,
          text: `${HEAD[k.key] ?? k.key} (${k.count})`,
        })),
      ], view.of ?? '');
      kind.classList.add('tiny');
      kind.setAttribute('aria-label', 'Which kind of starred thing to show');
      kind.onchange = () => {
        view.of = kind.value || null;
        refocus = 'of';
        void draw({ quiet: true });
      };

      const narrowed = result.matched < result.total;
      return el('div.boardbar', [
        el('div.boardbar-ctl', [find, kind]),
        el('p.boardbar-says', narrowed
          ? `Showing ${count(result.matched)} of ${count(result.total)}.`
          : `All ${count(result.total)} ${result.total === 1 ? 'star' : 'stars'}, newest first.`),
      ]);
    }

    /**
     * A SEARCH THAT FOUND NOTHING, with the way back in it.
     *
     * Not `empty()`: that one explains what the star is to somebody who has
     * never used it, which is exactly the wrong thing to say to somebody
     * holding a collection of forty who mistyped a handle.
     */
    function nothingMatched(result) {
      const undo = button('Show everything', () => {
        view.term = null;
        view.of = null;
        void draw({ quiet: true });
      }, 'quiet.sm');
      return panel('Nothing here matches', null, el('div', [
        note('info', view.term
          ? `None of your ${count(result.total)} stars says “${view.term}”`
            + `${view.of ? ` in ${(HEAD[view.of] ?? view.of).toLowerCase()}` : ''}.`
          : `You have nothing starred in ${(HEAD[view.of] ?? view.of).toLowerCase()}.`),
        el('div.row', { style: 'margin-top:12px' }, [undo]),
      ]));
    }

    function sectionCard(section, rows, result) {
      /*
       * “N OF M” WHILE NARROWED, and the plain count otherwise. A heading
       * reading “Comments (1)” over a collection holding three is a screen
       * quietly disagreeing with the control directly above it.
       *
       * AND IT STAYS IN THE HEADING STRING, which was tried the other way
       * and measured. `panel` keeps a slot for a section's tally — "set at
       * the right of the rule" — and it is the only place in the product
       * that gives one tabular numerals, so it looked like the right home
       * for this. It is not, on this screen: the slot is pushed to the
       * right-hand edge of the panel, which is the full width of the page
       * column, and the sections here hold one 270px card. The result was
       * the word "Stories" with a lone "1" eleven hundred pixels away from
       * it and nothing in between — a tally aligns with a table's right
       * edge, and there is no table here to align with.
       *
       * Recorded rather than silently reverted: the slot is right for the
       * grids that do fill the column, and wrong for a sparse one.
       */
      const whole = result.kinds.find((k) => k.key === section.of)?.count ?? rows.length;
      const head = rows.length < whole
        ? `${section.head} (${count(rows.length)} of ${count(whole)})`
        : `${section.head} (${count(rows.length)})`;
      if (section.of === 'gone') return goneCard(head, section.line, rows);
      return panel(head, section.line, el('div.grid-gallery', rows.map(tileFor)));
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
          /* Explicitly wrapped: `draw` takes options, and handing it
           * straight to a callback is how it one day gets called with
           * somebody else's object. Quiet, because unstarring from the grid
           * is a tidy-up and the card simply goes. */
          /*
           * AND THE KEYBOARD GOES SOMEWHERE CHOSEN, because on this screen
           * the press always takes its own tile away. Every other grid in
           * the product keeps the tile and repaints the star, so the star
           * gets the keyboard straight back by name; here there is no star
           * to come back to, and the floor in `mount` can only offer the
           * whole content column.
           *
           * So: the star of the tile that moved up into this one's place,
           * or the last tile if this was the last, or the panel it was in
           * when the section empties. Somebody clearing a collection of
           * twelve presses Space twelve times without once reaching for
           * the mouse, which is the entire point of the screen.
           */
          starButton(row.refId, { starred: true, after: () => afterUnstar(row) }),
          /* No `after`: the handshake repaints itself and every sibling for
           * the same account. A redraw here would also be wrong — unstarring
           * removes the card from this screen and tagging does not, so the
           * two controls genuinely want different things. */
          partnerControl(row.refId, { tags, me, can: hasAccount(row.item) }),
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
    function goneCard(head, line, rows) {
      return panel(
        head,
        line,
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

    /*
     * Where the keyboard lands when a tile leaves the grid under it.
     *
     * The index is read BEFORE the redraw, off the live DOM rather than off
     * the data: the grid is what the person is looking at, and a section
     * they have narrowed with the search box holds a different set from the
     * one `result` describes.
     */
    async function afterUnstar(row) {
      const going = host.querySelector(`[data-keep="star:${CSS.escape(row.refId)}"]`);
      const grid = going?.closest('.grid-gallery') ?? null;
      const tile = going?.closest('.gtile') ?? null;
      /*
       * BOTH POSITIONS ARE READ BEFORE THE REDRAW, AND BOTH ARE NUMBERS,
       * because every node here is about to be replaced. Holding a
       * reference would hold a detached one.
       */
      const section = grid ? [...host.querySelectorAll('.grid-gallery')].indexOf(grid) : -1;
      const index = grid && tile ? [...grid.querySelectorAll('.gtile')].indexOf(tile) : -1;
      await draw({ quiet: true });
      if (section < 0 || index < 0) return;
      /*
       * The section can have emptied and gone with its last tile, taking
       * every later section's index down by one. Falling back to the last
       * grid is right, not arbitrary: sections are in a fixed order, so the
       * one that now sits at the end is the nearest thing above where the
       * person was.
       */
      const grids = [...host.querySelectorAll('.grid-gallery')];
      const where = grids[section] ?? grids[grids.length - 1] ?? null;
      focusAfterRemoval({
        list: where,
        rowSel: '.gtile',
        index,
        colSel: 'button.star',
        /* Not `host`: the panel is a named place a screen reader can read
         * out, and the content column is not. */
        fallback: where?.closest('.panel') ?? host.querySelector('.panel') ?? host,
      });
    }

    async function unstar(row) {
      try {
        await data.starred.unstar(row.refId);
        toast('Star taken off.');
        /* Quiet, because the person is clearing up a list and a skeleton
         * between every row is the screen flashing at them. */
        void draw({ quiet: true });
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }
  },
);
