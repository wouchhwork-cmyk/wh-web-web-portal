/**
 * Our posts — what we put out, and everything said underneath it.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * LIKES AND COMMENT COUNTS ARE NOT THE PRODUCT. The Instagram app shows those
 * for free, and a screen that reprints them has done nothing except make
 * somebody open a second tab to get the same numbers. What this adds is the
 * column the platform will never give you: of the 612 comments, how many
 * asked something and were left.
 *
 * So the grid leads with the post and the opened view leads with the
 * comments, because the comments are the part nobody else can show.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * "ANSWERED" MEANS ANSWERED THROUGH HERE, AND THE NUMBER IS DELIBERATELY
 * CONSERVATIVE.
 *
 * A reply typed into the Instagram app on somebody's phone is invisible to
 * this product — no webhook, no record, no name against it. So the unanswered
 * count on these cards can be higher than what the account knows to be true.
 *
 * That asymmetry is the right way round and must stay this way round. Showing
 * fewer unanswered than there really are would let a real question rot behind
 * a reassuring number; showing more at worst sends somebody to look at a
 * comment that is already handled. One of those failures costs a customer and
 * the other costs ten seconds.
 */
import { page, param } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { canSeeReading, readingPanels } from '/shared/reading.js';
import {
  el, mount, card, panel, count, compact, loading, badge, note, button, toast, stamp,
  searchBox, pageState, pager, showingLine,
  fig, figures,
} from '/shared/ui.js';
import {
  mediaTile, cardFoot, cardActions, when, openDetail, detailHead,
  filterBar, handleActions, kindStrip, workStrip, sortControl,
  composer, menuButton, placeHere, commentSection, starButton, partnerControl, partnerTags, hasAccount,
} from '/shared/gallery.js';

/**
 * THE ORDER COMMENTS ARE READ IN.
 *
 * Newest first matches the app and matches what somebody half-remembers
 * scrolling past, so it is the default. It is also the worst order for
 * clearing a backlog — the oldest unanswered question is the one that has
 * cost the most and it is at the bottom — which is why the other two exist.
 */
const SORTS = [
  { key: 'newest', label: 'Newest first' },
  { key: 'oldest', label: 'Oldest first' },
  { key: 'unanswered', label: 'Unanswered first' },
];

page(
  { portal: 'enterprise', title: 'Our posts', subtitle: 'What we published, and what came back.' },
  async ({ host, me }) => {
    /* THE SAME RHYTHM AS THE PAGE ABOVE IT. Seven screens draw their
     * controls, then a container, then everything else into that
     * container — and the container was a bare div, so the gap the page
     * gives its own children stopped at its edge and the sections inside
     * stacked with nothing between them. Now that most of those sections
     * are panels with no border, nothing separated them at all. */
    const body = el('div.page-stack');
    mount(host, body);
    const [people, filterSet] = await Promise.all([
      data.team.employees({}), data.interactions.filters(),
    ]);
    const canAssign = me.permissions.includes('conversations.assign');
    /* Replying is a write and so is closing. A role granted `conversations.view`
     * alone is here to read, and must not be shown controls that change what
     * everybody else on the account sees. */
    const canReply = me.permissions.includes('conversations.reply');
    const canHandle = canReply || canAssign;

    /*
     * Which comments this person has starred, one call per draw rather than
     * one per row. Held here so every renderer below can ask the same set.
     *
     * ABOVE `draw()`, NOT BESIDE THE OTHER SETUP FURTHER DOWN. `let` has a
     * temporal dead zone: declared below the first `await draw()`, the very
     * first render reads it before it exists and the whole screen renders as
     * one line of error text. The screen below was blank for exactly this
     * reason once already, on a different variable.
     */
    let starred = new Set();
    /*
     * And which of these accounts is in the pipeline. Under our OWN posts is
     * where a wholesale enquiry most often turns up in public — "do you do
     * this for wholesale orders too?" is a comment, not a DM — so the
     * handshake has to reach a list row and not only a card.
     *
     * Same dead-zone rule as the line above it. Both are read by the first
     * render, so both are declared before it.
     */
    let tags = new Map();

    /* The grid's own state. The comment list inside an opened post keeps a
     * `view` of its own — they filter different things, and one name for
     * both would be two things to get wrong. */
    const gridView = { term: null };
    const paging = pageState();

    await draw();

    /*
     * ARRIVING AT ONE POST, which three places in this product have been
     * linking to since they were written and none of them reached.
     *
     * `posts.html?p=<ref>` is what the person page puts on a comment, and
     * what the mention panel's "Open the post" is, twice over. The screen
     * read no parameters at all, so every one of those landed on the grid of
     * everything and left somebody to find the post again by eye. A link
     * that names its destination and does not go there is worse than no
     * link: it spends the click and the trust.
     */
    /*
     * AND WHICH COMMENT, where the link knows. The activity log points at a
     * comment, not at the post it is under \u2014 "Jo hid @greenwash_watch_'s" is
     * about one line in a column of forty, and opening the column was as far
     * as this screen could be told to go.
     */
    const wanted = param('p');
    if (wanted) openPost(wanted, param('c'));

    async function draw({ keepPage = false } = {}) {
      if (!keepPage) { paging.cursor = null; paging.back = []; }
      await loading(body, async () => {
        const [result, keys, partners] = await Promise.all([
          data.interactions.ourPosts({ term: gridView.term, cursor: paging.cursor }),
          data.starred.keys(), partnerTags(me),
        ]);
        return { ...result, starred: new Set(keys), partners };
      }, (result) => {
        starred = result.starred;
        tags = result.partners;
        mount(body, [
          figures([
            /*
             * ═════════════════════════════════════════════════════════════
             * THE RANKING IS THE COMPONENT, AND IT WAS THE WRONG WAY ROUND.
             *
             * `figures()` sizes its FIRST item up and widens it, and its own
             * contract says the caller must put the most important figure
             * first because "a screen that cannot say which of its numbers
             * matters most has a content problem that no layout fixes". The
             * screen's lead was the post count — rendered at 38px, the
             * largest thing on the page, and the one number here that is
             * free in the Instagram app and that nobody acts on.
             *
             * This file's own header already settles it: "LIKES AND COMMENT
             * COUNTS ARE NOT THE PRODUCT... What this adds is the column the
             * platform will never give you: of the 612 comments, how many
             * asked something and were left." That is the lead.
             *
             * Then the two that are somebody's to do — yours, then nobody's
             * — and the post count last, as the context it is.
             * ═════════════════════════════════════════════════════════════
             */
            /* The caveat stays — it is a number people act on and it can
             * overstate — but said from their side. "Invisible to us" and
             * "errs high rather than low" describe our measurement; what they
             * need to know is that answering in the app does not count here. */
            hero(count(result.unansweredComments), 'comments left unanswered',
              'A reply sent from the Instagram app is not counted here, so this can read higher '
              + 'than the truth. It will never read lower.'),
            hero(count(result.stats.mine), 'assigned to you',
              'Comments on our own posts that are yours to deal with, across every post below.'),
            hero(count(result.stats.unassigned), 'on nobody',
              'Still open and not on anybody in particular.'),
            /* ACCOUNT-WIDE, AND SAID TO BE. These were summed over the rows
             * the grid happened to be holding, which was every row until
             * the grid learned to page and to search — at which point
             * "everything published on the account" would have started
             * describing twenty of them. */
            hero(count(result.postCount), 'posts', 'Everything published on the account.'),
          ]),

          /*
           * THE SAME TWO STRIPS AS EACH CARD, summed over every post. They are
           * the same derivation served by the data layer, not a second count
           * taken here, so the header and the cards under it cannot disagree.
           */
          /* Not "what the platform will not tell you" — that is a line about
           * our competition, on a screen somebody is trying to work from. The
           * subtitle says what the strips are. */
          panel('Everything said under our posts',
            'What kind of comments came in, and how much of it is still open.',
            el('div', [
              kindStrip(result.stats, 'What came in'),
              workStrip(result.stats, 'Where it stands'),
            ].filter(Boolean))),

          panel('Everything we published', {
            hint: 'Newest first. Open one to read what was said under it.',
            /* THE CAPTION IS HOW A POST IS REMEMBERED. Nobody holds a post's
             * ref or its date; they hold "the packaging one" or "the
             * sourcing report". The grid gave them a wall of pictures and
             * their own memory. */
            action: searchBox({
              value: gridView.term,
              placeholder: 'Search captions…',
              label: 'Search our posts',
              onChange: (next) => { gridView.term = next; void draw(); },
            }),
          }, el('div', [
            result.items.length
              ? el('div.grid-gallery', result.items.map(postTile))
              : note('info', gridView.term
                  ? `No post says “${gridView.term}”.`
                  : 'Nothing published yet.'),
            /*
             * "SHOWING 1–4 OF 4 POSTS" UNDER FOUR POSTS IS FURNITURE.
             *
             * The line earns its place when it says something the grid does
             * not: that a page is one of several, or that the search is
             * holding rows back. When every post on the account is on the
             * screen it restates what the screen already shows, in a row of
             * its own, on the commonest case there is. The person page's
             * `more()` has refused that line since it was written ("a line
             * saying 'all 4 of 4' under a list of four is furniture"); this
             * is the same rule, held to by the screen next door.
             */
            result.items.length
              && (result.pagination.matched < result.postCount
                || result.pagination.start > 0
                || result.pagination.hasMore)
              ? el('p.hint.listshowing', showingLine({
                  shown: result.items.length,
                  start: result.pagination.start,
                  matched: result.pagination.matched,
                  total: result.postCount,
                  unit: result.postCount === 1 ? 'post' : 'posts',
                  whole: 'on the account',
                  hiddenBy: 'the search above',
                }))
              : null,
            pager(result.pagination, paging, () => draw({ keepPage: true })),
          ].filter(Boolean))),
        ]);
      });
    }

    function postTile(post) {
      const open = () => openPost(post.refId);
      return el('div.gtile', [
        /* No corner label: `mediaTile` already prints the media type at top
         * left, and passing it again rendered "IMAGE" and "Image" on the
         * same square. The corner slot carries what the type does not — how
         * much is still unanswered under it. */
        mediaTile(post, {
          label: post.unansweredComments ? `${post.unansweredComments} unanswered` : null,
          onclick: open,
        }),
        el('p.gtile-cap', post.caption),
        kindStrip(post.stats),
        workStrip(post.stats),
        post.latestComment
          ? el('p.gtile-cap', { style: 'padding-top:6px' }, [
              el('span.hint', 'latest: '),
              post.latestComment.withheld
                ? el('span.hint', `held back — ${post.latestComment.withheld}`)
                : el('span', `“${post.latestComment.body}”`),
            ])
          : null,
        cardFoot([
          when(post.publishedAt),
          el('span', `${compact(post.likeCount)} likes`),
          el('span', `${compact(post.commentCount)} comments`),
          /* The count already sits on the corner of the media. The footer
           * carries only the state the corner cannot show, which is the
           * good one — an absent badge and "nothing left" are different
           * claims and the second is worth making. */
          post.unansweredComments ? null : badge('all answered', 'good'),
        ]),
        /* VERB AND NOUN (Geist, via P1): a bare "Open" is clear while the
           card is under your eye and means nothing read aloud, or in a row
           of four identical buttons, or in the one place it matters most —
           a screen reader running the grid. The noun costs four characters
           and every other Open on this screen already carries one. */
        cardActions([button('Open the post', open, 'quiet')]),
      ].filter(Boolean));
    }

    /**
     * One post, opened.
     *
     * MEDIA AND CAPTION LEFT, EVERYTHING SAID RIGHT, newest first. The split
     * is not decoration: the left is the thing we control and already know,
     * and the right is the part somebody came here to read. Giving the
     * comments their own scrolling column means a post with four hundred of
     * them is still usable, which a single stacked page is not.
     */
    function openPost(refId, here = null) {
      /*
       * THE FILTERS LIVE WITH THE OPEN POST, not with the screen. Somebody
       * narrowing to "complaints, nobody has them" under one post is asking
       * about that post; carrying the chips over to the next one they open
       * would quietly answer a question they did not ask, and most often
       * answer it with an empty list.
       */
      const view = { filters: [], sort: 'newest', moreFilters: false, here };
      /* Once. A filter change redraws the column, and dragging somebody back
       * to the marked row every time they narrow it is the panel arguing
       * with them. */
      let brought = false;
      openDetail({
        label: 'A post of yours, and its comments',
        /*
         * TWO CALLS, NOT ONE, AND THE SECOND ONLY FOR US.
         *
         * The reading is keyed by interaction, and on this screen the
         * interaction is a COMMENT, not the post — so it is asked for only
         * when a link named one. A business never makes this call at all:
         * the gate is in front of the request, not in front of the markup,
         * so nothing about the assistant's internals crosses the seam for
         * somebody who is not allowed to see it.
         */
        load: async () => {
          const [detail, reading] = await Promise.all([
            data.interactions.post(refId, { filters: view.filters, sort: view.sort, here: view.here }),
            canSeeReading(me) && view.here ? data.interactions.reading(view.here) : null,
          ]);
          return { ...detail, reading };
        },
        /* Names the place. There is no level above our own post. */
        bar: ({ post }) => placeHere('A post of yours',
          post.publishedAt ? stamp(post.publishedAt) : null),
        render: ({ post, comments, stats, hiddenByFilter, hereMissing, reading }, close, reload) => {
          /*
           * BRING THE NAMED COMMENT INTO VIEW, once.
           *
           * Marking the row is half the job: on a post with forty
           * comments the mark can easily be eight screens below the
           * fold, and a link that lands somebody above the thing it
           * promised has spent the click the same way the old one did.
           *
           * After the panel has mounted — the row does not exist while
           * this function is still deciding what the panel contains.
           */
          if (view.here && !brought) {
            brought = true;
            setTimeout(() => {
              document.querySelector(`[data-comment="${view.here}"]`)
                ?.scrollIntoView({ block: 'center' });
            }, 0);
          }
          return [
            /* `.own` because NOTHING SITS UNDER THE PICTURE HERE. The 26vh
             * cap on `.postleft .gtile-media` exists for the mention panel,
             * where the comment section is below the image and a 390px photo
             * put every comment under the fold. In this panel the comments
             * are in the column to the right, so the cap was buying nothing
             * and costing 400px of empty column under a stamp-sized post. */
            el('div.postleft.own', [
              mediaTile(post),
              el('div.postmeta', [
                el('p', post.caption),
                /*
                 * THE COMMENT COUNT BELONGS TO THE COLUMN ABOUT COMMENTS.
                 *
                 * It was printed here and again 400px to the right, in the
                 * heading over the comment list — once as a bare "612
                 * comments" and once as "41 of 612 comments since you
                 * connected". The second is the true one, and the first was
                 * the one in the reader's eye first, which is the wrong way
                 * round for a number whose whole point is that we do not
                 * hold all of it.
                 *
                 * The split the panel already draws settles it: the left
                 * column is the post, the right column is what the post
                 * caused. Likes stay — nothing on this screen says them
                 * twice, and nothing on this screen can act on them either.
                 */
                cardFoot([
                  when(post.publishedAt),
                  el('span', `${compact(post.likeCount)} likes`),
                ]),
                /*
                 * WHAT THIS POST CAUSED, BESIDE THE POST THAT CAUSED IT.
                 *
                 * Both censuses used to sit at the top of the right-hand
                 * column, stacked above the filter card and the sort control,
                 * so a post with three comments opened with roughly 380px of
                 * apparatus before the first thing anybody came to read. They
                 * are not controls for the list and they do not change with
                 * the chips — they are facts about the POST, which is what
                 * this column is — and the column had 400px of nothing in it.
                 *
                 * Two problems, one move. The right-hand column is now the
                 * comments and the work on them; this one is the post and what
                 * it produced.
                 */
                el('div.postwhat', [
                  kindStrip(stats, 'What came in'),
                  workStrip(stats, 'Where it stands'),
                ]),
                post.permalink || post.momentRefId
                  ? el('div.postlinks', [
                      post.permalink
                        ? el('a.btn-link', { href: post.permalink, target: '_blank', rel: 'noreferrer' },
                            'See it on Instagram \u2192')
                        : null,
                      post.momentRefId
                        ? el('a.btn-link', { href: `/app/moment.html?m=${post.momentRefId}` },
                            'Why this one spiked \u2192')
                        : null,
                    ].filter(Boolean))
                  : null,
              ].filter(Boolean)),

              /*
               * ──────────────────────────────────────────────────────────
               * THE READING BAND, AND WHY THIS SCREEN NEEDED A SECOND SHAPE
               * OF IT.
               *
               * Same band as the inbox, mentions and story mentions, same
               * gate, same placement — the foot of the left column, under
               * the thing and not beside the work.
               *
               * What is different is the unit. Those three screens show one
               * interaction at a time, so "this mention" is unambiguous. A
               * post panel is one post and every comment under it, and the
               * reading is recorded per COMMENT. So the band is about the
               * comment a link named, and says which one; opened at post
               * level there is no single comment to read and it says THAT
               * instead of drawing two empty tables.
               *
               * Two empty tables would have been the worst of the options:
               * the module draws them empty on purpose, because "the reader
               * recorded nothing" is a finding, and here that is not what
               * happened — nothing was asked.
               */
              canSeeReading(me)
                ? (() => {
                    const one = view.here
                      ? comments.find((c) => c.refId === view.here)
                      : null;
                    if (!view.here) {
                      return readingPanels({
                        noun: 'comment',
                        unresolved: 'Recorded per comment, not per post. This panel '
                          + 'opened on the post, so there is no one comment to read '
                          + '— arrive from a link that names one, or open it on '
                          + 'Mentions.',
                      });
                    }
                    return readingPanels({
                      ...(reading || {}),
                      noun: 'comment',
                      /* Named by its author rather than by its ref: the ref is
                       * in the URL that got here and the handle is what the row
                       * itself is headed with. */
                      about: one?.handle || view.here,
                    });
                  })()
                : null,
            ].filter(Boolean)),

            el('div.postright', [
              /*
               * "SINCE YOU CONNECTED", not "there are". Instagram reports 612 on
               * this post and there are five here: the rest arrived before the
               * account was connected, and claiming otherwise would make the one
               * number on this screen nobody can check also the one that is
               * wrong.
               *
               * It said "comments we hold", which is the same caveat told from
               * our side of the integration. When the account was connected is
               * the customer's own fact and the one that explains the gap.
               *
               * The head counts everything we hold, not the filtered rows —
               * what the chips left is said underneath them instead, where it
               * reads as a consequence of the filter rather than as the truth
               * about the post.
               */
              detailHead(`${count(stats.total)} of ${compact(post.commentCount)} `
                + `${stats.total === 1 ? 'comment' : 'comments'} since you connected`),
              /*
               * ONE ROW OF CONTROLS, NOT FOUR STACKED BANDS.
               *
               * Count, sort and the way into the filters share the line the
               * eye is already on. The sort was a three-button segmented
               * control — 170px of chrome to choose between three orderings
               * of a list that is usually three long — and is a select, which
               * is what every other ordering control in this product is.
               */
              el('div.postcontrols', [
                /* The comment list is neither mentions nor stories, so the
                 * facets that only apply to those are left out and the rest —
                 * what it is, mood, who has it, state, waiting — apply here
                 * unchanged. */
                filterBar(filterSet.items, filterSet.groups, view.filters, stats, (next) => {
                  view.filters = next;
                  void reload();
                }, {
                  only: 'comment',
                  total: stats.total, noun: stats.total === 1 ? 'comment' : 'comments',
                  open: view.moreFilters,
                  onToggle: (next) => { view.moreFilters = next; void reload(); },
                  compact: true,
                  extra: sortControl(SORTS, view.sort, (next) => {
                    view.sort = next;
                    void reload();
                  }, { label: 'Order the comments' }),
                }),
                hiddenByFilter
                  ? el('p.hint', { style: 'margin:0' },
                      `${count(hiddenByFilter)} more under this post, hidden by the chips above.`)
                  : null,
              ].filter(Boolean)),
              /*
               * NAMED AND NOT THERE. A link that opens the right post and
               * silently shows a list without the comment it named leaves
               * somebody scrolling for a line that is not in front of them,
               * and concluding the log was wrong.
               */
              hereMissing
                ? el('div', { style: 'padding:0 16px 12px' },
                    note('warn', view.filters.length
                      ? 'The comment that link named is not in this list \u2014 the chips above are hiding it.'
                      : 'The comment that link named is not under this post any more.'))
                : null,
              comments.length
                /*
                 * THE SAME SECTION THE MENTION PANEL DRAWS, from the same
                 * function. `shown` and `total` are passed so the head carries
                 * the caveat this screen states in words above it: the account
                 * reports 612 on a post where we hold five, because the rest
                 * arrived before it was connected.
                 */
                ? commentSection({
                    ours: true,
                    comments,
                    shown: stats.total,
                    total: post.commentCount,
                  }, {
                    meRefId: me.employeeRefId,
                    acts: (comment) => actsFor(comment, reload),
                    head: null,
                  })
                : el('div', { style: 'padding:16px' },
                    note('info', view.filters.length
                      ? 'Nothing under this post matches all of those at once.'
                      : 'Nothing has come in under this one since you connected the account.')),
            ]),
          ];
        },
      });
    }

    /**
     * THE REPLY OPENS UNDER THE COMMENT IT ANSWERS, and nowhere else.
     *
     * A single composer at the foot of the column would make somebody scroll
     * back up to check which comment they were answering, and the reply would
     * publish under whichever one the code happened to hold. Opening it in
     * place keeps the words being answered on screen beside the words being
     * written.
     *
     * IT TOGGLES. A second press closes it, because the commonest thing after
     * opening a reply box by accident is wanting it gone.
     */
    function openReply(comment, reload) {
      const row = document.querySelector(`[data-comment="${comment.refId}"]`);
      if (!row) return;
      /* INSIDE THE ROW'S OWN COLUMN, so the box lines up under the words it
       * answers rather than under the avatar beside them. */
      const slot = row.querySelector('.igc-main') || row;
      const existing = slot.querySelector('.composer');
      if (existing) { existing.remove(); return; }
      void data.interactions.replyTargets(comment.refId).then((reply) => {
        const node = composer({
          handles: reply.handles,
          targets: reply.targets,
          placeholder: `Reply to ${comment.handle}\u2026`,
          savedFor: { interactionRefId: comment.refId },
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
            await data.interactions.reply(comment.refId, { body, target, commentRefId, note });
            toast('Published under their comment.');
            try {
              await reload();
              await draw({ keepPage: true });
            } catch (error) {
              console.warn('the reply went; the redraw did not', error);
            }
          },
        });
        slot.append(node);
        node.querySelector('.composer-input')?.focus();
      });
    }

    /*
     * THE ROW IS DRAWN BY `commentRow` IN THE GALLERY, because the mention
     * panel draws the same comments out of the same rows and a second copy
     * of a hundred lines of layout is how two screens stop agreeing about
     * what a comment looks like. What this screen adds is what it lets you
     * DO with one: the menu and the Reply, which the panel deliberately
     * does not offer because the reply is already being written beside it.
     */
    function actsFor(comment, reload) {
      /*
       * The same three acts as every other grid, from the same module, AND
       * THROUGH THE SAME CONTROL. They were spread straight into the row as
       * children: `handleActions` returns descriptions of actions — plain
       * `{label, onclick}` objects — and `el` appends anything that is not
       * a Node as text, so every comment under every post ended in a run of
       * "[object Object]" and not one of the three acts could be reached.
       * Fifteen of them on the post this was found on. A menu is what the
       * other grids wrap this in, and it is what makes the objects into
       * buttons.
       *
       * A comment handed to Sam here shows up on Sam's Workload row beside
       * the conversations and stories, because it is the same kind of claim
       * on the same person's day.
       */
      const menu = menuButton(handleActions(comment, {
        people: people.items,
        canAssign,
        canHandle,
        vocab: filterSet,
        /*
         * AND THE TWO ACTS THAT ONLY EXIST HERE. This is our own post, so
         * Instagram will let us hide and delete what is under it — the one
         * screen in the product where that is true. Everything else about
         * this row is identical to a tag under somebody else's post, which
         * is exactly why the difference has to be in the menu and not in a
         * sentence somewhere explaining it.
         */
        moderate: true,
        after: async () => { await reload(); await draw({ keepPage: true }); },
      }), { drop: 'down' });
      return {
        menu,
        /* On every comment, answered or not, ours or theirs, hidden or not:
         * what somebody wants to find again is not a function of its state. */
        star: starButton(comment.refId, { starred: starred.has(comment.refId) }),
        /* Not on our own comment, and not on one Instagram will not name an
         * author for: there is no account on the other end to have a
         * partnership with. */
        partner: partnerControl(comment.refId, {
          tags, me, can: hasAccount(comment),
        }),
        onReply: !comment.withheld && canReply
          ? () => openReply(comment, reload)
          : null,
      };
    }

    /* A DECLARATION, NOT A CONST. It is called above this line, inside
     * the same synchronous render — and a `const` arrow there is a
     * temporal-dead-zone error that paints the whole screen red. */
    function hero(value, unit, why) { return fig({ n: value, k: unit, d: why }); }
  },
);
