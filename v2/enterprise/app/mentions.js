/**
 * Mentions — being talked about, which is not the same as being talked to.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE SPLIT THAT MAKES THIS SCREEN WORTH HAVING.
 *
 * Half of these sit under somebody else's post, where no reply from us would
 * make any sense at all — a food blogger listing six roasters is not asking
 * us a question, and a brand that answers it looks like a brand that has
 * alerts switched on. The other half are on our own posts, where silence is a
 * choice somebody made.
 *
 * Those two need different verbs, so the filter is the first control on the
 * screen and the card says which kind it is. Treating them as one list is how
 * this category produces the reply-guy behaviour everybody complains about.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHY SOME OF THESE DO NOT LINK ANYWHERE.
 *
 * A mention inside somebody else's post cannot be resolved to a permalink.
 * This was settled by live probing against the Graph API, not assumed: an
 * `ig_post` belonging to an external account returns 400 on every field, the
 * `shares` edge comes back empty for it, oEmbed needs a review we do not
 * have, and the shortcode cannot be derived from the media id because the two
 * use different numbering systems entirely.
 *
 * So there is no button. What there is NOT is a sentence explaining the Graph
 * API: the card used to carry "No link — the post is not ours, so the platform
 * gives us none" on every one of the seven cards that sit on somebody else's
 * post, which is our integration's problem written across the customer's
 * screen. Whether we are allowed to resolve a permalink is not a fact about
 * their business and there is nothing they can do with it.
 *
 * A link that is there can be clicked and one that is not is absent. The
 * opened view keeps three words — "No link to it" — because somebody who has
 * gone in looking for it should not be left wondering whether the screen is
 * broken. The grid does not need it seven times.
 */
import { page, param } from '/shared/page.js';
import { canSeeReading, readingPanels } from '/shared/reading.js';
import { liveSection } from '/shared/live.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, panel, count, compact, loading, badge, note, button, toast,
  pageState, pager, showingLine,
} from '/shared/ui.js';
import {
  mediaTile, authorHead, cardFoot, when, openDetail, detailHead, readingBlock,
  filterBar, handledChips, handleActions, composer, commentSection, menuButton,
  bulkStrip, bulkTick, sortControl,
  starButton, mentionTile, partnerControl, partnerTags, partnerBar, hasAccount,
  wayUp, placeHere,
  standingBar, showHistory,
  correctReadingDialog,
} from '/shared/gallery.js';

page(
  { portal: 'enterprise', title: 'Mentions', subtitle: 'Where you were named, and by whom.' },
  async ({ host, me }) => {
    /*
     * ONE FILTER MODEL, NOT TWO. This screen carried a segmented control
     * ("Everything / In their posts / In comments") above a row of chips:
     * two shapes, two logics, two things to learn for one job — and the
     * numbers obeyed one and ignored the other, so picking "In comments"
     * recounted the chips and left the headline figures untouched. The kind
     * is now two chips in the Where facet, beside the on-ours/on-theirs
     * split that decides far more and could not be filtered on at all.
     */
    /*
     * WHAT THE URL SAYS, so a narrowed grid is a thing you can send somebody.
     *
     * The search box and the order were held in a closure and nowhere else:
     * reloading threw both away, and "the unanswered ones from the kettle
     * people" could only be reached by typing it again. Both are read from
     * the URL here and written back on every change.
     */
    const view = { filters: [], moreFilters: false, term: param('q') || null, sort: 'newest', open: null };
    const paging = pageState();
    /*
     * HELD ACROSS REDRAWS, so a page change or a search does not quietly
     * drop half a selection somebody is still building. The strip says how
     * many are in it, which is the only honest way to carry a selection
     * that is partly off screen.
     */
    const picked = new Set();
    /* The strip the ticks talk to. Declared here, assigned by every draw. */
    let strip = null;
    /*
     * WHICH OF THESE THIS PERSON HAS STARRED, fetched once per draw beside
     * the list itself. Held here rather than threaded through `tile` because
     * every screen with a star needs the same thing in the same shape, and a
     * second argument on every row renderer is how one of them gets missed.
     */
    let starred = new Set();
    /* The same shape, for the same reason, one line down: which of these
     * accounts is already in the partnerships pipeline. Empty when the
     * business does not hold the feature, so nothing below has to ask. */
    let tags = new Map();
    const [people, filterSet] = await Promise.all([
      data.team.employees({}), data.interactions.filters(),
    ]);
    /* A HAND-TYPED `?sort=` MUST NOT RED-SCREEN THE GRID. The data layer
     * refuses an order it does not define, which is right for a caller and
     * wrong for a URL somebody mistyped: the screen falls back to its own
     * default rather than showing a stack of apparatus where the mentions
     * should be. */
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
     * HOW OLD THIS GRID IS. A tag that arrived twenty minutes ago is not on
     * a screen fetched thirty minutes ago, and nothing said so. See
     * `shared/live.js`: offered, never applied — a grid that rebuilds
     * itself moves the card somebody was about to open.
     */
    const live = liveSection({
      noun: 'grid',
      unit: 'mentions',
      reload: () => { void draw({ keepPage: true }); },
      refetch: async () => (await data.interactions.mentions({ filters: view.filters, term: view.term, sort: view.sort })).items,
    });
    mount(host, [filters, live.host, body]);

    /*
     * ARRIVING AT ONE ITEM. A person's page lists everything they have ever
     * said to us, and every tile on it pointed at this grid — the whole
     * grid, newest first, with the thing they clicked somewhere inside it.
     * The click was spent getting to the right screen and the finding was
     * left to the eye. `?i=<ref>` opens the one they picked.
     *
     * READ BEFORE THE FIRST DRAW, because the draw rewrites the URL to say
     * what is being shown and `i` is not part of that — it is an arrival,
     * not a state. Leaving it in would re-open a panel somebody had closed
     * every time they reloaded.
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
        only: 'mention',
        /* WHAT THEY WROTE, WHO WROTE IT, AND WHOSE POST IT IS ON. The third
         * is the one people actually use: "the one under Ben's post" is how
         * these get referred to, and it is the one fact the chips cannot
         * narrow by. */
        search: {
          value: view.term,
          placeholder: 'Search what was said, or who said it…',
          label: 'Search mentions',
          onChange: (next) => { view.term = next; void draw(); },
        },
        /* Ordering, on the line with the count, because narrowing and
         * ordering are the same question asked two ways. */
        extra: sortControl(filterSet.sorts, view.sort, (next) => {
          view.sort = next;
          void draw();
        }, { label: 'Order the mentions' }),
        /* The one number that is not a chip. It used to head a second strip
         * of four numerals whose other three WERE chips, in a different
         * typeface, twenty pixels away. */
        total: counts.total, noun: counts.total === 1 ? 'mention' : 'mentions',
        open: view.moreFilters,
        onToggle: (next) => { view.moreFilters = next; drawFilters(counts); },
      }));
    }

    async function draw({ keepPage = false } = {}) {
      /* Any change to what is being searched or filtered starts at page one.
       * Staying on page three of a list that just became four rows long is
       * an empty screen with no cause on it. */
      if (!keepPage) { paging.cursor = null; paging.back = []; }
      push();
      await loading(body, async () => {
        /* One call for the whole grid, not one per card. The stars are a set
         * of ids; every card asks the set rather than the server. */
        const [result, starred, partners] = await Promise.all([
          data.interactions.mentions({
            filters: view.filters, term: view.term, sort: view.sort, cursor: paging.cursor,
          }),
          data.starred.keys(),
          partnerTags(me),
        ]);
        return { ...result, starred: new Set(starred), partners };
      }, (result) => {
          live.seen(result.items);
        starred = result.starred;
        tags = result.partners;
        drawFilters(result.counts);
        /* Rebuilt with the grid, because the ticks in it are. It keeps the
         * selection, which lives outside this render. */
        strip = (canAssign || canHandle) && result.items.length
          ? bulkStrip({
              picked, people: people.items, canAssign, canHandle, noun: 'mentions',
              onDone: () => draw({ keepPage: true }),
            })
          : null;
        mount(body, [
          /*
           * THE SUMMARY STRIP IS GONE, and this is the whole reason.
           *
           * It carried four numbers — total, still open, nobody has it,
           * waiting 12h+ — stacked directly under a chip row that already
           * carried three of them. The same derivation, drawn twice, in two
           * typefaces, one clickable and one not, twenty pixels apart. Two
           * numbers that must agree should be one number; the only one of
           * the four that is not a chip is the total, and it now heads the
           * bar itself.
           */
          /*
           * ═════════════════════════════════════════════════════════════
           * THE SECTION HEADING IS GONE, AND SO IS THE LINE UNDER IT.
           *
           * Measured: 436px of apparatus stood between the top of the page
           * column and the first card. Fifty-two of those pixels were a
           * heading reading "Everywhere you were named" sitting 320px below
           * a masthead reading "Mentions — where you were named, and by
           * whom", above a line reading "Newest first." sitting 250px below
           * a control reading "Newest first".
           *
           * Both were the page saying a thing it had already said. The one
           * that had been defended — "said once, not twice", taken from the
           * served sort list so it could not drift — was right about drift
           * and wrong about the sentence existing at all: a control that
           * names the order IS the statement of the order, and a second
           * copy of it can only ever agree redundantly or disagree.
           *
           * `panel` with no title draws no header, which is what the
           * component is for on a section that is the whole page. Kept as a
           * panel rather than a bare div so the section still has a named
           * slot if a heading ever earns its place here.
           * ═════════════════════════════════════════════════════════════
           */
          panel(
            null,
            null,
            result.items.length
              ? el('div.grid-gallery', result.items.map(tile))
              : note('info', view.term
                  ? `Nothing here says \u201C${view.term}\u201D.`
                  : view.filters.length
                    ? 'Nothing matches all of those at once. Take one of the chips off.'
                    : 'Nothing here yet.'),
          ),
          /* WHAT IS ON SCREEN, SAID IN WORDS — and the way to the rest of
           * it. This grid drew every row it was given and had no second page
           * at all, which is invisible at thirteen mentions and is the whole
           * screen at nine hundred. */
          result.items.length
            ? el('p.hint.listshowing', showingLine({
                shown: result.items.length,
                start: result.pagination.start,
                matched: result.pagination.matched,
                total: result.counts.total,
                unit: result.counts.total === 1 ? 'mention' : 'mentions',
                whole: 'in this list',
              }))
            : null,
          strip,
          pager(result.pagination, paging, () => draw({ keepPage: true })),
        ].filter(Boolean));
      });
    }

    /** One composer, told what this particular mention allows. */
    function composerFor(mention, reply, reload) {
      const node = composer({
        handles: reply.handles,
        targets: reply.targets,
        placeholder: reply.targets.length > 1
          ? 'Write it, then choose where it goes…'
          : 'Write a reply…',
        savedFor: { interactionRefId: mention.refId },
        me,
        onSend: async ({ body, target, commentRefId, note }) => {
          /*
          * NOT CAUGHT HERE ANY MORE. The composer is the only thing that
          * can put the words back, so it is the only thing that can
          * usefully be told the reply was refused — and it used to be
          * told nothing, because this swallowed the error and returned
          * normally, after which the box was cleared whatever had
          * happened. A refused reply took the words with it.
          *
          * THE REDRAW IS STILL CAUGHT, SEPARATELY. A list that fails to
          * repaint is not a reply that failed to go, and treating them
          * as one would put a sent reply back in the box as a draft.
          */
          await data.interactions.reply(mention.refId, { body, target, commentRefId, note });
          toast('Sent.');
          try {
            await reload();
            await draw({ keepPage: true });
          } catch (error) {
            console.warn('the reply went; the redraw did not', error);
          }
        },
      });
      node.setTaggedComments(reply.taggedComments || []);
      return node;
    }

    /*
     * THE CARD ITSELF LIVES IN gallery.js, because Starred draws the same
     * one. What stays here is everything that is about this page rather than
     * about a mention: who may do what, where "open" goes, and the two
     * controls that sit beside it.
     */
    function tile(item) {
      return mentionTile(item, {
        me: me.employeeRefId,
        canReply,
        onOpen: () => open(item.refId),
        /* Only where there is a group verb to use it for. A reader with
         * `conversations.view` gets the card exactly as it was. */
        pick: bulkTick(item, {
          picked, can: canAssign || canHandle, onChange: () => strip?.redraw(),
        }),
        acts: [
          /* No redraw after it: the button repaints itself, and rebuilding
           * ninety cards to fill one star would lose the reader's place. */
          starButton(item.refId, { starred: starred.has(item.refId) }),
          /* Beside the star and never inside the menu. An offer is
           * recognised in the half-second before somebody scrolls past, and
           * a control behind a disclosure is a control that loses to the
           * scroll. */
          partnerControl(item.refId, { tags, me, can: hasAccount(item) }),
          menuButton(handleActions(item, {
            people: people.items, canAssign, canHandle, after: () => draw({ keepPage: true }), vocab: filterSet,
            /* ONLY ON OUR OWN MEDIA. On somebody else's post Instagram gives
             * us no endpoint at all, and an act that is going to be refused
             * does not belong in a menu. */
            moderate: item.ours === true,
            links: [
              /* NOT "Open the thread". A tag in a post has no thread \u2014 it is
               * readable under that post and nowhere else, and it is not in
               * the DM inbox. What a person actually wants from here is the
               * rest of this handle's history with us, which is a page that
               * exists and is honest about how little it may hold. */
              { label: `Everything from ${item.handle}`, href: `/app/person.html?h=${encodeURIComponent(item.handle)}` },
              item.permalink
                ? { label: 'See it on Instagram', href: item.permalink, external: true }
                : null,
            ],
          })),
        ],
      });
    }

    /**
     * ONE POST, AND EVERY TAG ON IT — the level above a single mention.
     *
     * The question this screen exists for is the one nobody could ask from
     * inside a mention: is this a bad batch or one unlucky customer. Four
     * complaints under one post is a product problem; the same four spread
     * over four months is four conversations. You cannot tell them apart
     * from inside any one of them.
     *
     * LEFT IS THE ROOM, RIGHT IS THE WORK. The comment section is the post
     * as the public sees it, in order, unowned. The column beside it is
     * every tag we hold on that post with its state, its owner and its
     * reading — the same cards as the grid, because somebody arriving here
     * from one should recognise the other.
     */
    function openPost(mediaRefId) {
      openDetail({
        label: 'The post this tag is on',
        load: () => data.interactions.mentionPost(mediaRefId),
        /* The post IS the top level here — there is nothing above it — so
         * the bar names the place rather than offering a way out of it. */
        bar: ({ owner, ours }) => placeHere(ours
          ? 'A post of yours'
          : `${owner.handle || 'Somebody'}\u2019s post`),
        render: ({ owner, ours, caption, subject, mentions, room, counts }, close) => [
          el('div.postleft', [
            mediaTile(caption || subject),
            el('div.postmeta', [
              /* The OWNER heads this screen, not whoever tagged us — their
               * post is what we are looking at. The tags each name their own
               * author in the column beside it. */
              ours
                ? el('p', el('strong', 'Your own post.'))
                : el('p.posthead-who', [
                    el('a.wholink', {
                      href: `/app/person.html?h=${encodeURIComponent(owner.handle || '')}`,
                    }, owner.handle || 'Unknown account'),
                    owner.name ? el('span.hint', owner.name) : null,
                  ].filter(Boolean)),
              (caption || subject).caption && caption
                ? el('p', `\u201c${caption.caption}\u201d`)
                : el('p.hint', 'We were tagged in the comments, so we do not hold this post\u2019s caption.'),
              cardFoot([
                when((caption || subject).at),
                (caption || subject).likeCount
                  ? el('span', `${compact((caption || subject).likeCount)} likes`) : null,
                (caption || subject).commentCount
                  ? el('span', `${compact((caption || subject).commentCount)} comments`) : null,
              ].filter(Boolean)),
            ].filter(Boolean)),
            commentSection(room, {
              meRefId: me.employeeRefId,
              /*
               * READ-ONLY, BESIDE A COMPOSER. The reply to the tag that was
               * opened is already being written in the column to the right;
               * a Reply on every row here would be a second answer to the
               * same question. What a row may offer is the way to itself,
               * and only when it is a tag in its own right.
               */
              acts: (c) => ({
                /* Every comment in the section can be kept, including the
                 * ones Instagram will not name an author for \u2014 the row is
                 * still the thing somebody wants to find again. */
                star: starButton(c.refId, { starred: starred.has(c.refId) }),
                /* `commentRow` drops a null act, and this is null for an
                 * anonymous comment's account the source refuses to name. */
                partner: partnerControl(c.refId, { tags, me, can: hasAccount(c) }),
                ...(c.mentionRefId && !c.here
                  ? { onOpen: () => { close(); open(c.mentionRefId); } }
                  : {}),
              }),
              postHref: room?.postRefId ? `/app/posts.html?p=${room.postRefId}` : null,
            }),
          ]),

          el('div.postright', [
            detailHead(`${count(counts.tags)} ${counts.tags === 1 ? 'tag' : 'tags'} here`),
            el('div.postright-body', [
              counts.open
                ? note('warn', `${counts.open} of ${counts.tags} still open`
                    + (counts.unanswered ? `, ${counts.unanswered} never answered.` : '.'))
                : note('good', 'Every tag on this post has been handled.'),
              el('div.postmentions', mentions.map((row) => postMentionRow(row, close))),
            ]),
          ]),
        ],
      });
    }

    /* One tag on the post view: who, what we made of it, where it got to. */
    function postMentionRow(row, close) {
      const node = el('button.pmrow', { type: 'button' }, [
        el('div.pmrow-who', [
          el('strong', row.handle),
          badge(row.kind === 'post' ? 'in the caption' : 'in a comment', null),
        ]),
        row.withheld
          ? el('p.pmrow-said', el('span.hint', `Held back \u2014 ${row.withheld}.`))
          : el('p.pmrow-said', `\u201c${row.caption}\u201d`),
        el('div.gtile-state', handledChips(row, me.employeeRefId)),
      ]);
      node.onclick = () => { close(); open(row.refId); };
      return node;
    }

    /**
     * One mention, opened — the same shell Our posts uses.
     *
     * The right-hand column is the reply. What this mention IS, and the room
     * it was said in, are on the left; the level above — every other tag on
     * the same post — is one click up through the crumb.
     */
    function open(refId) {
      view.open = refId;
      push();
      openDetail({
        label: 'A mention, and the reply to it',
        onClose: () => { view.open = null; push(); },
        load: async () => {
          /* The staff band's data is only fetched for staff — see
             `canSeeReading`. An employee opening a mention must not pay a
             round trip for a table they are not shown. */
          const [detail, reply, reading] = await Promise.all([
            data.interactions.mention(refId),
            data.interactions.replyTargets(refId),
            canSeeReading(me) ? data.interactions.reading(refId) : null,
          ]);
          return { ...detail, reply, reading };
        },
        /*
         * The bar says WHERE YOU ARE. The way up out of here is under the
         * picture, where it is about the post rather than level with the
         * close — see `wayUp`.
         */
        bar: ({ mention }) => placeHere(
          mention.ours ? 'On a post of yours'
            : mention.mediaOwnerHandle ? `On ${mention.mediaOwnerHandle}\u2019s post`
            : 'In a post',
          mention.kind === 'post' ? 'tagged in the caption' : 'tagged in a comment'),
        render: ({ mention, reply, room, onPost, reading }, close, reload) => [
          el('div.postleft', [
            /*
             * THE WAY BACK UP, and it only exists where there is something
             * above to go to.
             *
             * Somebody opens one complaint, reads a comment section with
             * three more of the same underneath it, and the next question is
             * never about the comment they opened — it is "how many of these
             * are there, and who has them". From inside one mention that was
             * unanswerable: you could step sideways to a sibling but never up
             * to the post they are all on. The post view answers it, and this
             * is how you reach it without closing anything.
             */
            mediaTile(mention),
            /*
             * THE WAY BACK UP, under the picture it belongs to.
             *
             * Somebody opens one complaint, reads a comment section with
             * three more of the same underneath it, and the next question
             * is never about the comment they opened — it is "how many of
             * these are there, and who has them". From inside one mention
             * that was unanswerable: you could step sideways to a sibling
             * but never up to the post they are all on.
             */
            onPost
              ? wayUp(onPost, () => { close(); openPost(onPost.mediaRefId); })
              : null,
            el('div.postmeta', [
              authorHead(mention),
              mention.withheld
                ? el('p', el('span.hint', `Held back — ${mention.withheld}.`))
                : el('p', mention.caption ? `“${mention.caption}”` : el('span.hint', 'No caption.')),
              readingBlock(mention, { onCorrect: canHandle
                ? () => correctReadingDialog(mention, filterSet, async () => { await reload(); await draw({ keepPage: true }); }) : null }),
              /*
               * ONE LINE, NOT THREE BLOCKS. A note strip, a row of chips and
               * a reopen paragraph used to stack here flush against each
               * other — everything on screen, nothing readable, three
               * fragments of one story in three voices. They are one story,
               * and the story is now one line with its history behind a
               * button, so the comment section below starts near the top of
               * the panel rather than below five rows of bookkeeping.
               */
              standingBar(mention, {
                meRefId: me.employeeRefId,
                onHistory: () => showHistory(mention.refId),
              }),
              cardFoot([
                when(mention.at),
                mention.ours ? badge('on our post', 'accent') : badge('on theirs', null),
                mention.likeCount ? el('span', `${compact(mention.likeCount)} likes`) : null,
                mention.commentCount ? el('span', `${compact(mention.commentCount)} comments`) : null,
              ]),
              mention.permalink
                ? el('a.btn-link', { href: mention.permalink, target: '_blank', rel: 'noreferrer' },
                    'See it on Instagram →')
                : el('p.hint', 'No link to it.'),
              /*
               * THE PIPELINE STATE, ON THE THING ITSELF.
               *
               * The handshake above opens a question; this IS the answer,
               * and the two changes anybody makes to it. Asked for three
               * times, which is the point at which "it is one press away"
               * stops being a defence.
               */
              partnerBar(mention.refId, { me, can: hasAccount(mention), after: reload }),
            ].filter(Boolean)),
            /*
             * THE ROOM THE MENTION IS IN. Under the post, as the app has it,
             * and in the same shape whoever owns the post.
             *
             * ON OUR OWN POST this was a heading, one sentence saying the
             * comments are held in full, and a link to the screen that holds
             * them — on the reasoning that a stripped copy of our own data is
             * worse than a door to the real thing. The reasoning was right and
             * the conclusion was not, because nothing made the copy stripped:
             * these are our comments, we have the names and the readings and
             * the replies, and the component that draws them on Our posts
             * draws them here. Somebody reading one tag left under their own
             * post needs to know whether the same question was already
             * answered three comments down before they answer it again, and
             * they were being sent to another screen to find out — losing the
             * reply they had come here to write.
             *
             * The door stays, under the section, for the moderating and
             * filtering this panel does not do.
             */
            commentSection(room, {
              meRefId: me.employeeRefId,
              /*
               * READ-ONLY, BESIDE A COMPOSER. The reply to the tag that was
               * opened is already being written in the column to the right;
               * a Reply on every row here would be a second answer to the
               * same question. What a row may offer is the way to itself,
               * and only when it is a tag in its own right.
               */
              acts: (c) => ({
                /* Every comment in the section can be kept, including the
                 * ones Instagram will not name an author for \u2014 the row is
                 * still the thing somebody wants to find again. */
                star: starButton(c.refId, { starred: starred.has(c.refId) }),
                /* `commentRow` drops a null act, and this is null for an
                 * anonymous comment's account the source refuses to name. */
                partner: partnerControl(c.refId, { tags, me, can: hasAccount(c) }),
                ...(c.mentionRefId && !c.here
                  ? { onOpen: () => { close(); open(c.mentionRefId); } }
                  : {}),
              }),
              postHref: room?.postRefId ? `/app/posts.html?p=${room.postRefId}` : null,
            }),

            /*
             * HOW WE READ IT, UNDER WHAT WE READ — and in the left column,
             * not the right.
             *
             * The right column is the reply somebody came here to write.
             * The left is what the thing is: the post, the words, the
             * comment section around it. Our own reading of it belongs with
             * the thing and not with the answer, and it sits at the bottom
             * because it is the last question anybody asks and the first
             * one they should not be distracted by.
             */
            reading ? readingPanels({ ...reading, noun: 'mention' }) : null,
          ].filter(Boolean)),

          el('div.postright', [
            /* The same menu as the card, for the same reason it is on the
             * story mention panel: reading the thing is when you decide what
             * to do with it, and until now that meant closing it first. The
             * links differ because a tag in a post has no thread to open —
             * what there is instead is everything else from that handle. */
            detailHead('Your reply',
              el('div.headacts', [
                /* The same control as the card, because deciding to keep
                 * something is what reading it leads to. */
                starButton(mention.refId, { starred: starred.has(mention.refId) }),
                /*
                 * AND THE HANDSHAKE, FOR EXACTLY THE SAME REASON — which
                 * the strip in the left column was relying on and nobody
                 * had put here.
                 *
                 * `partnerBar` draws nothing at all when the account is not
                 * in the pipeline, and the comment over that decision says
                 * why it is safe to draw nothing: “the same control sits on
                 * the row in the list and in the header beside the star, lit
                 * when the account is in the pipeline and quiet when it
                 * is not.” On this panel that was not true. The card in the
                 * grid carried the control, the panel you open from the card
                 * did not, and for every account not yet in the pipeline
                 * — which is nearly all of them — opening a mention LOST
                 * the one control that puts it in. Reading the thing is when
                 * somebody decides it is worth a partnership; that decision
                 * was one close away from where it is made.
                 *
                 * The rule, stated once: WHEREVER THERE IS A STAR THERE IS
                 * A HANDSHAKE. They are the same kind of act — this is
                 * worth keeping, this is worth money — and a surface that
                 * offers one without the other is a surface somebody has to
                 * leave to finish a thought.
                 */
                partnerControl(mention.refId, {
                  tags, me, can: hasAccount(mention),
                  after: async () => { await reload(); await draw({ keepPage: true }); },
                }),
              menuButton(handleActions(mention, {
                people: people.items, canAssign, canHandle, vocab: filterSet,
                moderate: mention.ours === true,
                after: async () => { await reload(); await draw({ keepPage: true }); },
                links: [
                  { label: `Everything from ${mention.handle}`, href: `/app/person.html?h=${encodeURIComponent(mention.handle)}` },
                  mention.permalink
                    ? { label: 'See it on Instagram', href: mention.permalink, external: true }
                    : null,
                ],
              }), { drop: 'down' }),
              ])),
            /*
             * THIS COLUMN NO LONGER DRAWS A DM THREAD, because a mention
             * does not have one.
             *
             * It used to: the fixture gave each mention a conversation whose
             * single "message" was the post's own caption, and this column
             * rendered it as though somebody had sent it to us. Nobody sent
             * anything. A tag in a post reaches us as a mention notification
             * and is readable under that post and nowhere else — strictly
             * not in the inbox. Every message bubble here was invented, and
             * invented in the one direction that matters: it made a public
             * statement look like a private one.
             *
             * The whole column is the reply now, which is what somebody
             * opened it to write. Where that reply lands is the composer's
             * first question; the post and everything said under it are in
             * the left column, where they actually are.
             */
            /*
             * AND NOTHING STANDS IN FOR IT. Not a note saying there is no
             * thread — an absence nobody asked about, explaining our own
             * model to somebody who came here to write two sentences back.
             * The column is the reply.
             */
            /*
             * WHAT CAN BE SENT BACK DEPENDS ON WHERE THE TAG WAS, and the
             * composer asks the data layer rather than deciding here. A
             * comment that tagged us has one answer — reply under it. A
             * caption that tagged us has two, and they reach different
             * people: a top-level comment is addressed to their whole
             * audience, a reply is addressed to one person. Choosing for
             * somebody would be choosing their audience for them.
             */
            !canReply
              ? el('div', { style: 'padding:var(--space-6) var(--space-8)' }, note('info',
                  'You can read this but not reply to it. Somebody with the reply permission '
                  + 'has to send it.'))
              : mention.withheld
              /*
               * TWO SITUATIONS, AND THE PANEL USED TO PRINT ONE SENTENCE FOR
               * BOTH — which contradicted itself on the commonest of them.
               *
               * "Hiding or deleting it is only possible where it sits on our
               * own post" was shown on a panel headed "On a post of yours",
               * above a block already reading "This is our own post, so its
               * comments are held in full" and a link to open that post. The
               * condition was met, said twice, and then refused.
               *
               * On our own media the act is available and the screen it is
               * on is one link away, so say that and point at it. On
               * somebody else's it genuinely is not available anywhere, and
               * the reason is Instagram's rather than ours — which is worth
               * naming, because a limit with no owner reads as a gap in the
               * product.
               */
              ? el('div', { style: 'padding:var(--space-6) var(--space-8)' }, [
                  note('warn', room?.ours
                    ? 'Held back, and there is nothing useful to reply to. It sits on your own '
                      + 'post, so you can hide or delete it — both are in the menu above.'
                    : 'Held back, and there is nothing useful to reply to. Instagram only lets '
                      + 'an account moderate comments on its own posts, and this one is not '
                      + 'yours — so there is nothing to do here but leave it.'),
                  /* STILL A WAY THROUGH TO THE POST, because seeing what else
                   * is under it is most of how somebody decides whether one
                   * withheld comment is a person having a bad day or the
                   * twentieth of its kind within an hour. It is no longer
                   * where the act lives, so it no longer claims to be. */
                  room?.ours && room.postRefId
                    ? el('a.btn-link', { href: `/app/posts.html?p=${room.postRefId}` },
                        'See the rest of this post →')
                    : null,
                ].filter(Boolean))
              : composerFor(mention, reply, reload),
          ]),
        ],
      });
    }

  },
);
