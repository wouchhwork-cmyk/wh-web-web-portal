/**
 * Story mentions — who put you on their story, while it is still up.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE CLOCK ON THIS SCREEN IS THE CUSTOMER'S, NOT OURS.
 *
 * Worth saying because this product has got that wrong before and tore out a
 * whole tile for it. Meta's 24-hour messaging window is OUR limit — the
 * account can open the app and reply at hour thirty. A story's 24 hours is
 * not ours at all: Instagram deletes the story, for everybody, including the
 * person who posted it. Nothing we do or do not build changes that date.
 *
 * So the countdown here is legitimate in a way the inbox one never was. It
 * is not "hurry up before our integration stops working", it is "this will
 * not exist tomorrow and neither will the chance to say thank you while it is
 * still on their profile".
 *
 * ──────────────────────────────────────────────────────────────────────────
 * AND THEN THE PART THE INSTAGRAM APP CANNOT DO.
 *
 * Expired stories stay on this screen. `GET /{mid}?fields=story` re-issues a
 * freshly signed CDN link on demand, so our copy outlives the original: the
 * account itself can no longer see what somebody posted about it yesterday,
 * and this can.
 *
 * That is the single clearest "why this product" moment in the whole portal,
 * so expired cards are NOT greyed out, NOT collapsed, and NOT hidden behind
 * an advanced toggle that defaults to off. They are kept, marked, and the
 * marking says what it means: gone from Instagram, still here.
 */
import { page, param } from '/shared/page.js';
import { canSeeReading, readingPanels } from '/shared/reading.js';
import { liveSection } from '/shared/live.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, panel, loading, badge, note, hours, toast,
  pageState, pager, showingLine,
} from '/shared/ui.js';
import {
  mediaTile, authorHead, cardFoot, when, openDetail, detailHead, chatThread, readingBlock,
  filterBar, handleActions, composer, menuButton,
  bulkStrip, bulkTick, sortControl,
  starButton, storyTile, storyLeft, partnerControl, partnerTags, partnerBar, hasAccount,
  standingBar, showHistory, placeHere,
  correctReadingDialog,
} from '/shared/gallery.js';

page(
  { portal: 'enterprise', title: 'Story mentions', subtitle: 'Who put you on their story.' },
  async ({ host, me }) => {
    /* What the URL says, so a narrowed grid is a thing you can send
     * somebody — see the note on Mentions, which does the same. */
    const view = {
      includeExpired: true, filters: [], moreFilters: false,
      term: param('q') || null, sort: 'newest', open: null,
    };
    const paging = pageState();
    /* Held across redraws, so a page change or a search does not quietly
     * drop half a selection somebody is still building. */
    const picked = new Set();
    /* The strip the ticks talk to. Declared here, assigned by every draw. */
    let strip = null;
    /* Starred by this person, one call per draw. See the same note on
     * Mentions \u2014 the set is held here so no row renderer can be missed. */
    let starred = new Set();
    /* And which of these accounts is in the partnerships pipeline. A story
     * mention from a large account is the single commonest way a
     * collaboration offer announces itself on this product. */
    let tags = new Map();
    const [people, filterSet] = await Promise.all([
      data.team.employees({}), data.interactions.filters(),
    ]);
    /* A hand-typed `?sort=` falls back to the default rather than red-screening
     * the grid; the data layer refuses what it does not define. */
    const asked = param('sort');
    if (asked && filterSet.sorts.some((o) => o.key === asked)) view.sort = asked;
    const canAssign = me.permissions.includes('conversations.assign');
    /* Replying is a write and so is closing. A role granted `conversations.view`
     * alone is here to read, and must not be shown controls that change what
     * everybody else on the account sees. */
    const canReply = me.permissions.includes('conversations.reply');
    const canHandle = canReply || canAssign;
    const filters = el('div');
    /* THE SAME RHYTHM AS THE PAGE ABOVE IT. Seven screens draw their
     * controls, then a container, then everything else into that
     * container — and the container was a bare div, so the gap the page
     * gives its own children stopped at its edge and the sections inside
     * stacked with nothing between them. Now that most of those sections
     * are panels with no border, nothing separated them at all. */
    const body = el('div.page-stack');
    /*
     * HOW OLD THIS GRID IS. A story tag that arrived twenty minutes ago is
     * not on a screen fetched thirty minutes ago — and these expire, so
     * the clock matters here more than anywhere. See `shared/live.js`:
     * offered, never applied.
     */
    const live = liveSection({
      noun: 'grid',
      unit: 'story mentions',
      reload: () => { void draw({ keepPage: true }); },
      refetch: async () => (await data.interactions.storyMentions({
        includeExpired: view.includeExpired, filters: view.filters,
        term: view.term, sort: view.sort,
      })).items,
    });
    mount(host, [filters, live.host, body]);

    /*
     * ARRIVING AT ONE ITEM. A person's page lists everything they have ever
     * said to us, and every tile on it pointed at this grid — the whole
     * grid, newest first, with the thing they clicked somewhere inside it.
     * The click was spent getting to the right screen and the finding was
     * left to the eye. `?i=<ref>` opens the one they picked.
     *
     * Read before the first draw, which rewrites the URL to say what is on
     * screen. `i` is an arrival, not a state, so it is not written back.
     */
    const wanted = param('i');
    await draw();
    if (wanted) open(wanted);

    /** What is on screen, in the address bar, so it can be sent to somebody. */
    function push() {
      const url = new URL(location.href);
      url.search = '';
      if (view.sort !== 'newest') url.searchParams.set('sort', view.sort);
      if (view.term) url.searchParams.set('q', view.term);
      /* THE CARD THAT IS OPEN, while it is open. The inbox does the same
       * with the conversation it is reading: a panel somebody wants a
       * colleague to look at has to be a link, and a panel they have shut
       * must not come back on the next reload. */
      if (view.open) url.searchParams.set('i', view.open);
      history.replaceState(null, '', url);
    }

    function drawFilters(counts) {
      mount(filters, filterBar(filterSet.items, filterSet.groups, view.filters, counts, (next) => {
        view.filters = next;
        void draw();
      }, {
        only: 'story',
        /* A story is a picture with a few words on it, so the words are
         * most of what there is to go on — that and the handle. Both are
         * searched; neither is a chip. */
        search: {
          value: view.term,
          placeholder: 'Search the handle, or what it said…',
          label: 'Search story mentions',
          onChange: (next) => { view.term = next; void draw(); },
        },
        /* Ordering, on the line with the count. */
        extra: sortControl(filterSet.sorts, view.sort, (next) => {
          view.sort = next;
          void draw();
        }, { label: 'Order the story mentions' }),
        total: counts.total, noun: counts.total === 1 ? 'story mention' : 'story mentions',
        open: view.moreFilters,
        onToggle: (next) => { view.moreFilters = next; drawFilters(counts); },
      }));
    }

    async function draw({ keepPage = false } = {}) {
      /* A change to what is being searched or filtered starts at page one;
       * acting on one row does not move you off the page it was on. */
      if (!keepPage) { paging.cursor = null; paging.back = []; }
      push();
      await loading(body, async () => {
        const [result, keys, partners] = await Promise.all([
          data.interactions.storyMentions({
            includeExpired: view.includeExpired, filters: view.filters,
            term: view.term, sort: view.sort, cursor: paging.cursor,
          }),
          data.starred.keys(),
          partnerTags(me),
        ]);
        return { ...result, starred: new Set(keys), partners };
      },
        (result) => {
          live.seen(result.items);
          starred = result.starred;
          tags = result.partners;
          drawFilters(result.counts);
          strip = (canAssign || canHandle) && result.items.length
            ? bulkStrip({
                picked, people: people.items, canAssign, canHandle, noun: 'story mentions',
                onDone: () => draw({ keepPage: true }),
              })
            : null;
          mount(body, [
            /*
             * THE FOUR-NUMERAL STRIP THAT STOOD HERE IS GONE. Three of its
             * four numbers were the chips immediately below it, drawn again
             * in a bigger typeface — one derivation, two surfaces, and the
             * work pushed below the fold to make room for the repetition.
             * The total now heads the bar; the rest were always chips.
             */
            /*
             * ═══════════════════════════════════════════════════════════
             * THE HEADING WENT; THE SENTENCE UNDER IT STAYED.
             *
             * Measured: 455px of apparatus above the first card, of which
             * 32 were a heading reading "Everywhere you were tagged" set
             * 340px under a masthead reading "Story mentions — who put you
             * on their story". Two statements of one fact, and the smaller
             * one is the one the page can do without.
             *
             * THE SENTENCE IS NOT THE SAME KIND OF THING and does not go
             * with it. It carries the one fact this screen exists for —
             * that a story dies on Instagram in a day and does not die
             * here — and nothing else on the page says it. P1's rule for
             * the inbox's two notes applies: shrink, do not delete. It is
             * now the panel's whole header, which is what `panel` draws
             * when it is given a hint and no title, and it keeps the
             * measure that a bare paragraph on this page would not have.
             *
             * An earlier note here recorded that the heading used to read
             * "The last day" and was wrong about the expired cards under
             * it. That fault is settled twice over now: the sentence below
             * says what the day means, and there is no heading left to
             * disagree with the rows.
             * ═══════════════════════════════════════════════════════════
             */
            panel(
              null,
              {
                hint: `A story lives ${hours(result.windowHours)} on Instagram. The ones past that are gone `
                  + 'for everybody else and still here — filter by Where to see only one or the other.',
              },
              result.items.length
                ? el('div.grid-gallery', result.items.map(tile))
                : note('info', view.term
                    ? `Nothing here says “${view.term}”.`
                    : view.filters.length
                      ? 'Nothing matches all of those at once. Take one of the chips off.'
                      : 'Nobody has mentioned you in a story today. '
                        + 'They arrive here the moment somebody does.'),
            ),
            /* The grid drew every row it held and had no second page. Fine
             * at nine stories; not fine on an account that gets ninety. */
            result.items.length
              ? el('p.hint.listshowing', showingLine({
                  shown: result.items.length,
                  start: result.pagination.start,
                  matched: result.pagination.matched,
                  total: result.counts.total,
                  unit: result.counts.total === 1 ? 'story mention' : 'story mentions',
                  whole: 'in this list',
                }))
              : null,
            strip,
            pager(result.pagination, paging, () => draw({ keepPage: true })),
          ].filter(Boolean));
        });
    }

    /*
     * THE CARD ITSELF LIVES IN gallery.js, because Starred draws the same
     * one. What stays here is what belongs to this page rather than to a
     * story: who may reply, where "open" goes, and the controls beside it.
     */
    function tile(item) {
      return storyTile(item, {
        me: me.employeeRefId,
        canReply,
        onOpen: () => open(item.refId),
        pick: bulkTick(item, {
          picked, can: canAssign || canHandle, onChange: () => strip?.redraw(),
        }),
        acts: [
          /* A story is gone from Instagram in a day. Starring one is the only
           * way anybody keeps hold of it, which makes this the surface the
           * control matters most on. */
          starButton(item.refId, { starred: starred.has(item.refId) }),
          partnerControl(item.refId, { tags, me, can: hasAccount(item) }),
          menuButton(handleActions(item, {
            people: people.items, canAssign, canHandle, after: () => draw({ keepPage: true }), vocab: filterSet,
            links: item.conversationRefId
              ? [{ label: 'Open the conversation', href: `/app/inbox.html?c=${item.conversationRefId}` }]
              : [],
          })),
        ],
      });
    }

    /**
     * One story, opened: the media on the left, the DM it arrived in on the
     * right.
     *
     * THE RIGHT-HAND COLUMN IS THE DM THREAD, not a summary of it, because a
     * story mention IS a direct message — the story owner is the sender. So
     * opening one lands in the same conversation the inbox would show, with
     * the story sitting inside it where Instagram puts it: a thumbnail under
     * the words "mentioned you in a story".
     *
     * That shape is deliberate. Somebody checking this against their phone is
     * looking for the thing they half-remember seeing, and a line of text
     * reading "[story mention]" makes them do the matching in their head.
     */
    function open(refId) {
      view.open = refId;
      push();
      openDetail({
        label: 'A story mention, and the reply to it',
        onClose: () => { view.open = null; push(); },
        load: async () => {
          /* Fetched only for staff — an employee must not pay a round trip
             for a table they are never shown. See `canSeeReading`. */
          const [detail, reply, reading] = await Promise.all([
            data.interactions.storyMention(refId),
            data.interactions.replyTargets(refId),
            canSeeReading(me) ? data.interactions.reading(refId) : null,
          ]);
          return { ...detail, reply, reading };
        },
        /* Every panel carries the bar, so the close sits in the same place
         * on all of them. A story has no level above it; the bar says what
         * you are looking at instead. */
        bar: ({ story }) => placeHere(`${story.handle}\u2019s story`,
          story.expired ? 'gone from Instagram' : 'live on Instagram'),
        render: ({ story, conversation, messages, reply, reading }, close, reload) => [
          /* `.tall` because a story is portrait. The shared shell is built
           * for a feed post and crops to 4:3, which is the wrong shape for
           * the one kind of media that is never that shape. */
          el('div.postleft.tall', [
            /* The same words as the grid corner, so opening a card does not
             * rename the state somebody just read. */
            mediaTile(story, { label: story.expired ? 'gone from Instagram' : storyLeft(story.expiresAt) }),
            el('div.postmeta', [
              authorHead(story),
              el('p', story.caption ? `“${story.caption}”` : el('span.hint', 'No text on the story.')),
              readingBlock(story, { onCorrect: canHandle
                ? () => correctReadingDialog(story, filterSet, async () => { await reload(); await draw({ keepPage: true }); }) : null }),
              /* One line, as on a mention: the state, whose it is, and the
               * way to how it got there — not three fragments stacked flush,
               * and not a trail taking the room the story needs. */
              standingBar(story, {
                meRefId: me.employeeRefId,
                onHistory: () => showHistory(story.refId),
              }),
              /* No `video` here either: `mediaTile` has already put VIDEO on
               * the picture. See the note in `gallery.js`. */
              cardFoot([
                when(story.at),
                story.expired ? badge('gone from Instagram', 'info') : null,
              ]),
              /* THE BADGE SAYS THE STATE AND THE NOTE SAYS THE REST. It read
               * "gone from Instagram · we kept it" — a 32-character sentence
               * set in 11px semibold, and its second half is said properly,
               * four lines down, by the note directly beneath it. A badge is
               * a state, and the state is that it is gone from Instagram.
               * That it is still here is demonstrated by its being here. */
              story.expired
                ? note('info', 'This has expired on Instagram, so nobody can see it there any more '
                    + '— including the person who posted it. You can still see it here.')
                : null,
              /*
               * THE PIPELINE STATE, ON THE THING ITSELF.
               *
               * The handshake above opens a question; this IS the answer,
               * and the two changes anybody makes to it. Asked for three
               * times, which is the point at which "it is one press away"
               * stops being a defence.
               */
              partnerBar(story.refId, { me, can: hasAccount(story), after: reload }),
            ].filter(Boolean)),

            /*
             * HOW WE READ IT, UNDER WHAT WE READ — left column, last.
             *
             * The right column is the reply somebody came here to write.
             * The left is what the thing is. Our own reading belongs with
             * the thing, at the bottom, because it is the last question
             * anybody asks and the first one they should not be distracted
             * by. A story is portrait, so this column is already tall and
             * scrolls; the band sits below the fold on purpose.
             */
            reading ? readingPanels({ ...reading, noun: 'story mention' }) : null,
          ].filter(Boolean)),

          el('div.postright', [
            /*
             * THE SAME MENU AS THE CARD, in the same words and the same
             * order, because it is the same list of things you can do to
             * this story. It was on the grid and not in here, so opening a
             * card to read it took away the ability to hand it on, note it
             * or close it — and the moment you most want those is after
             * you have read the thing, not before.
             *
             * Nothing is dropped for being offered twice in the panel.
             * History sits under the standing block and the reading can be
             * corrected on the block itself; those are the fast paths to two
             * of these. The menu is the complete list, and a complete list
             * with a hole in it is worse than one with a repeat.
             */
            detailHead(story.replied ? 'The conversation' : 'The conversation · not answered',
              el('div.headacts', [
                starButton(story.refId, { starred: starred.has(story.refId) }),
                /* WHEREVER THERE IS A STAR THERE IS A HANDSHAKE. The same
                 * hole this panel's sibling had: the strip in the left
                 * column draws nothing until the account is already in the
                 * pipeline, on the stated grounds that the header carries
                 * the control — and the header did not. See the longer note
                 * in mentions.js, which is where the rule is written down. */
                partnerControl(story.refId, {
                  tags, me, can: hasAccount(story),
                  after: async () => { await reload(); await draw({ keepPage: true }); },
                }),
              menuButton(handleActions(story, {
                people: people.items, canAssign, canHandle, vocab: filterSet,
                /* Both, and in this order: the panel is redrawn in place so
                 * the standing block agrees with what just happened, and the
                 * grid behind it is redrawn so closing the panel does not
                 * reveal a stale card. */
                after: async () => { await reload(); await draw({ keepPage: true }); },
                links: story.conversationRefId
                  ? [{ label: 'Open the conversation', href: `/app/inbox.html?c=${story.conversationRefId}` }]
                  : [],
              }), { drop: 'down' }),
              ])),
            messages.length
              /*
               * THE SAME CHAT SCREEN AS THE INBOX, because it is the same
               * conversation. A story mention is delivered as a direct
               * message with the story owner as the sender, so somebody who
               * opens it here and then opens it in the inbox must find the
               * thread drawn one way, not two.
               *
               * The story rides on the message it arrived in — the first
               * inbound one — rather than being drawn separately above the
               * thread, because that is where the platform puts it.
               */
              ? el('div.chatbody', chatThread(messages, {
                  who: { handle: story.handle, displayName: story.displayName },
                  storyFor: (m) => (m === messages.find((x) => x.direction === 'inbound') ? story : null),
                }))
              : el('div', { style: 'padding:var(--space-8)' },
                  note('info', 'We have the mention but not the conversation it arrived in — nothing was '
                    + 'said either way after it.')),
            /*
             * TONE, NOT A SECOND HAIRLINE.
             *
             * This row drew its own `border-top` forty-five pixels above
             * the composer's, so the foot of the panel was two rules with
             * one line of text between them — the exact stacking F5 names
             * ("three nested bordered boxes look like a spreadsheet"), and
             * in dark mode both rules measure 1.17:1 against the surface,
             * so the thing doing the separating was invisible anyway.
             *
             * A tone step does the job in both modes and leaves the
             * composer's rule as the only line in the column.
             */
            story.conversationRefId
              ? el('div', { style: 'padding:var(--space-6) var(--space-8);background:var(--surface-sunk)' },
                  el('a.btn-link', { href: `/app/inbox.html?c=${story.conversationRefId}` },
                    'Open it in the inbox →'))
              : null,
            /*
             * THE REPLY GOES INTO THE THREAD, not next to it. A story mention
             * arrives as a direct message, so the only thing that can be sent
             * back is a direct message — the composer sits at the foot of the
             * conversation exactly as it does in the inbox, because it is the
             * same conversation.
             *
             * WHEN THE WINDOW HAS CLOSED THE BOX IS NOT SHOWN. The reason is
             * said instead. A composer that accepts a reply the platform will
             * refuse is worse than no composer.
             */
            !canReply
              ? el('div', { style: 'padding:var(--space-6) var(--space-8)' }, note('info',
                  'You can read this conversation but not reply in it. Somebody with the reply '
                  + 'permission has to send it.'))
              : conversation && conversation.canReply === false
              ? el('div', { style: 'padding:var(--space-6) var(--space-8)' }, note('warn',
                  /* Whose clock, said plainly \u2014 and what is still true,
                     which on this panel is most of it. */
                  'This conversation has passed Instagram\u2019s 24-hour reply window, so a '
                  + 'direct message cannot be sent from here. The story and everything '
                  + 'said in it stay on this screen either way.'))
              : composer({
                  handles: reply.handles,
                  targets: reply.targets,
                  placeholder: 'Reply in the DM…',
                  /* A story tag is answered in the DM thread it arrived in,
                   * so the library fills against the person who sent it. */
                  savedFor: { interactionRefId: story.refId },
                  me,
                  onSend: async ({ body, target, commentRefId, note }) => {
                    /*
                     * NOT CAUGHT HERE ANY MORE. The composer is the only
                     * thing that can put the words back, so it is the only
                     * thing that can usefully be told the reply was refused
                     * — and it used to be told nothing, because this
                     * swallowed the error and returned normally, after
                     * which the box was cleared whatever had happened. A
                     * refused reply took the words with it.
                     *
                     * THE REDRAW IS STILL CAUGHT, SEPARATELY. A grid that
                     * fails to repaint is not a reply that failed to go,
                     * and treating them as one would put a sent reply back
                     * in the box as a draft.
                     */
                    await data.interactions.reply(story.refId, { body, target, commentRefId, note });
                    toast('Sent.');
                    try {
                      await reload();
                      await draw({ keepPage: true });
                    } catch (error) {
                      console.warn('the reply went; the redraw did not', error);
                    }
                  },
                }),
          ].filter(Boolean)),
        ],
      });
    }

    /* `msLeft` moved to gallery.js as `storyLeft`, because the card that
     * reads it moved there and two copies of a clock is how one of them ends
     * up a minute behind the other. */

  },
);
