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
import {
  el, mount, card, count, compact, loading, badge, note, button, toast, time, stamp,
  select,
} from '/shared/ui.js';
import {
  mediaTile, cardFoot, cardActions, when, openDetail, detailHead, readingBlock,
  filterBar, handledChips, reopenNote, noteStrip, handleActions, kindStrip, workStrip,
  composer, menuButton, placeHere,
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

/* Ordering, in the control this product uses for ordering everywhere else.
   Three buttons in a segmented strip spent 170px saying what 120px of
   <select> says, in a column where every pixel above the first comment is
   paid for by the comment. */
function sortSelect(view, reload) {
  const node = select('sort', SORTS.map(({ key, label }) => ({ value: key, text: label })), view.sort);
  node.classList.add('tiny');
  node.setAttribute('aria-label', 'Order the comments');
  node.onchange = () => { view.sort = node.value; void reload(); };
  return node;
}

const MOOD_TONE = { happy: 'good', unhappy: 'bad', neutral: null, unclear: null };

page(
  { portal: 'enterprise', title: 'Our posts', subtitle: 'What we published, and what came back.' },
  async ({ host, me }) => {
    const body = el('div');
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
    const wanted = param('p');
    if (wanted) openPost(wanted);

    async function draw() {
      await loading(body, () => data.interactions.ourPosts(), (result) => {
        const unanswered = result.items.reduce((sum, p) => sum + p.unansweredComments, 0);
        mount(body, [
          el('div.heroes', [
            hero(count(result.items.length), 'posts', 'Everything published on the account.'),
            /* The caveat stays — it is a number people act on and it can
             * overstate — but said from their side. "Invisible to us" and
             * "errs high rather than low" describe our measurement; what they
             * need to know is that answering in the app does not count here. */
            hero(count(unanswered), 'comments left unanswered',
              'A reply sent from the Instagram app is not counted here, so this can read higher '
              + 'than the truth. It will never read lower.'),
            hero(count(result.stats.mine), 'assigned to you',
              'Comments on our own posts that are yours to deal with, across every post below.'),
            hero(count(result.stats.unassigned), 'on nobody',
              'Still open and not on anybody in particular.'),
          ]),

          /*
           * THE SAME TWO STRIPS AS EACH CARD, summed over every post. They are
           * the same derivation served by the data layer, not a second count
           * taken here, so the header and the cards under it cannot disagree.
           */
          /* Not "what the platform will not tell you" — that is a line about
           * our competition, on a screen somebody is trying to work from. The
           * subtitle says what the strips are. */
          card('Everything said under our posts',
            'What kind of comments came in, and how much of it is still open.',
            el('div', [
              kindStrip(result.stats, 'What came in'),
              workStrip(result.stats, 'Where it stands'),
            ].filter(Boolean))),

          card('Everything we published', 'Newest first. Open one to read what was said under it.',
            el('div.grid-gallery', result.items.map(postTile))),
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
        cardActions([button('Open', open, 'quiet')]),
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
    function openPost(refId) {
      /*
       * THE FILTERS LIVE WITH THE OPEN POST, not with the screen. Somebody
       * narrowing to "complaints, nobody has them" under one post is asking
       * about that post; carrying the chips over to the next one they open
       * would quietly answer a question they did not ask, and most often
       * answer it with an empty list.
       */
      const view = { filters: [], sort: 'newest', moreFilters: false };
      openDetail({
        load: () => data.interactions.post(refId, { filters: view.filters, sort: view.sort }),
        /* Names the place. There is no level above our own post. */
        bar: ({ post }) => placeHere('A post of yours',
          post.publishedAt ? stamp(post.publishedAt) : null),
        render: ({ post, comments, stats, hiddenByFilter }, close, reload) => [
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
              cardFoot([
                when(post.publishedAt),
                el('span', `${compact(post.likeCount)} likes`),
                el('span', `${compact(post.commentCount)} comments`),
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
          ]),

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
            detailHead(`${count(stats.total)} ${stats.total === 1 ? 'comment' : 'comments'} since you connected`),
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
                extra: sortSelect(view, reload),
              }),
              hiddenByFilter
                ? el('p.hint', { style: 'margin:0' },
                    `${count(hiddenByFilter)} more under this post, hidden by the chips above.`)
                : null,
            ].filter(Boolean)),
            comments.length
              ? el('ul.comments', comments.map((comment) => commentRow(comment, reload)))
              : el('div', { style: 'padding:16px' },
                  note('info', view.filters.length
                    ? 'Nothing under this post matches all of those at once.'
                    : 'Nothing has come in under this one since you connected the account.')),
          ]),
        ],
      });
    }

    /**
     * ONE COMMENT, SHAPED THE WAY THE APP SHAPES IT — avatar, handle, the
     * words, then the small print — because the person reading this is
     * matching it against something they scrolled past on their phone.
     *
     * EVERYTHING WE ADD SITS BELOW THEIR WORDS: the reading, who has it, what
     * can be done. Above the words is theirs; below it is ours.
     */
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
      const existing = row.querySelector('.composer');
      if (existing) { existing.remove(); return; }
      void data.interactions.replyTargets(comment.refId).then((reply) => {
        const node = composer({
          handles: reply.handles,
          targets: reply.targets,
          placeholder: `Reply to ${comment.handle}…`,
          onSend: async ({ body, target, commentRefId, note }) => {
            try {
              await data.interactions.reply(comment.refId, { body, target, commentRefId, note });
              toast('Published under their comment.');
              await reload();
              await draw();
            } catch (error) {
              toast(error.message, 'bad');
            }
          },
        });
        row.append(node);
        node.querySelector('.composer-input')?.focus();
      });
    }

    function commentRow(comment, reload) {
      const mine = comment.assignedTo?.refId === me.employeeRefId;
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
       * the threads and stories, because it is the same kind of claim on the
       * same person's day.
       */
      const menu = el('span.comment-menu', menuButton(handleActions(comment, {
        people: people.items,
        canAssign,
        canHandle,
        vocab: filterSet,
        after: async () => { await reload(); await draw(); },
      }), { drop: 'down' }));
      return el(`li${mine ? '.mine' : ''}`, { 'data-comment': comment.refId }, [
        el('div.comment-head', [
          el('span.gtile-av.sm', (comment.handle || '?').replace('@', '').slice(0, 2).toUpperCase()),
          el('strong', comment.handle),
          when(comment.at),
          comment.likeCount ? el('span', `${count(comment.likeCount)} likes`) : null,
          comment.mood && MOOD_TONE[comment.mood] ? badge(comment.mood, MOOD_TONE[comment.mood]) : null,
          comment.answered
            ? badge(comment.answeredBy ? `answered by ${comment.answeredBy}` : 'answered', 'good')
            : null,
          /* The "yours" badge lives with the other state chips below, and the
           * row's own tint is what makes it findable at a glance — saying it
           * here as well printed it twice on the same comment. */
          /*
           * THE MENU AT THE TOP RIGHT OF THE THING IT ACTS ON.
           *
           * It used to sit at the bottom of the comment, after the reading,
           * the chips, the reopen line and any replies — a bare "⋯" alone
           * on its own row, at a different distance from the handle on every
           * comment depending on how much we had written underneath. A
           * control whose position is a function of the content above it is
           * a control you hunt for. Top right is where every card, panel and
           * post in this product keeps it, and it is level with the handle,
           * which is the one line every comment has.
           */
          menu,
        ].filter(Boolean)),
        comment.withheld
          ? el('p.comment-body', el('span.hint', `Held back — ${comment.withheld}.`))
          : el('p.comment-body', comment.body),
        readingBlock(comment, { compactLine: true }),
        noteStrip(comment),
        el('div.gtile-state', handledChips(comment, me.employeeRefId)),
        reopenNote(comment),
        /*
         * WHAT WE SAID BACK, UNDER WHAT WE SAID IT TO.
         *
         * This row used to carry "Open the thread →", pointing at
         * `/app/inbox.html?c=…`. The inbox has held direct messages and
         * story mentions ONLY since comment threads were taken out of it,
         * so the list there would not contain the thread while the pane
         * beside it opened it regardless — a public reply read in the
         * private inbox, which is the one thing that separation exists to
         * prevent. The door was pointing back through the wall.
         *
         * A reply under a post is published where the comment is, so it is
         * read where the comment is. Nothing to open, nowhere to go.
         */
        /*
         * AND WHERE WE SAY IT WAS ANSWERED BUT HOLD NOTHING, SAY THAT.
         *
         * Three of the five answered comments in this account have no
         * thread behind them at all — answered in the Instagram app, which
         * is the gap the "comments left unanswered" caveat at the top of
         * this screen already warns about. Showing the "Answered" chip and
         * then nothing underneath reads as a reply that failed to load.
         */
        !comment.replies?.length && comment.answered
          ? el('p.creply-none', 'Answered, but not from here — so we do not hold '
              + 'what was said.')
          : null,
        comment.replies?.length
          ? el('div.creplies', comment.replies.map((reply) => el('div.creply', [
              el('div.creply-head', [
                el('span.creply-mark', 'Replied'),
                reply.by ? el('span.hint', reply.by) : null,
                el('span.hint', ['· ', time(reply.at)]),
              ].filter(Boolean)),
              reply.body ? el('p.creply-said', `“${reply.body}”`) : null,
              reply.note ? el('p.trail-note', [
                el('span.trail-only', 'Internal'), reply.note,
              ]) : null,
            ].filter(Boolean))))
          : null,
        /*
         * ONE ACT ON THE ROW, and it is the one somebody does forty times a
         * day. Everything rarer is in the menu at the top.
         */
        !comment.withheld && canReply
          ? el('div.comment-acts',
              button(comment.answered ? 'Reply again' : 'Reply', () => openReply(comment, reload), 'quiet'))
          : null,
      ].filter(Boolean));
    }

    function hero(value, unit, why) {
      return el('div.hero.flat', [
        el('span.hero-n', value),
        el('span.hero-k', unit),
        el('span.hero-why', why),
      ]);
    }
  },
);
