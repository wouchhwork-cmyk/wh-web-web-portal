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
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, count, compact, loading, badge, note, button, toast,
} from '/shared/ui.js';
import { mediaTile, authorHead, cardFoot, when } from '/shared/gallery.js';

const MOOD_TONE = { happy: 'good', unhappy: 'bad', neutral: null, unclear: null };

page(
  { portal: 'enterprise', title: 'Our posts', subtitle: 'What we published, and what came back.' },
  async ({ host }) => {
    const body = el('div');
    mount(host, body);

    await loading(body, () => data.interactions.ourPosts(), (result) => {
      const unanswered = result.items.reduce((sum, p) => sum + p.unansweredComments, 0);
      mount(body, [
        el('div.heroes', [
          hero(count(result.items.length), 'posts', 'Everything on the account we can read comments under.'),
          hero(count(unanswered), 'comments left unanswered',
            'Counted from what went out through here. A reply typed in the app is invisible to us, '
            + 'so this errs high rather than low.'),
        ]),

        card('Everything we published', 'Newest first. Open one to read what was said under it.',
          el('div.grid-gallery', result.items.map(postTile))),
      ]);
    });

    function postTile(post) {
      const open = () => void openPost(post.refId);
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
          button('Open', open, 'quiet'),
        ]),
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
    async function openPost(refId) {
      const backdrop = el('div.postback');
      const close = () => { backdrop.remove(); document.removeEventListener('keydown', onKey); };
      const onKey = (event) => { if (event.key === 'Escape') close(); };
      document.addEventListener('keydown', onKey);
      backdrop.onclick = (event) => { if (event.target === backdrop) close(); };

      const shell = el('div.postwrap', el('div', { style: 'padding:24px' }, 'Opening…'));
      backdrop.append(shell);
      document.body.append(backdrop);

      let result;
      try {
        result = await data.interactions.post(refId);
      } catch (error) {
        mount(shell, el('div', { style: 'padding:24px' },
          note('bad', error.message || 'That post could not be opened.')));
        return;
      }

      const { post, comments } = result;
      mount(shell, [
        el('div.postleft', [
          mediaTile(post),
          el('div.postmeta', [
            el('p', post.caption),
            cardFoot([
              when(post.publishedAt),
              el('span', `${compact(post.likeCount)} likes`),
              el('span', `${compact(post.commentCount)} comments`),
            ]),
            post.permalink
              ? el('a.btn-link', { href: post.permalink, target: '_blank', rel: 'noreferrer' },
                  'See it on Instagram →')
              : null,
            post.momentRefId
              ? el('a.btn-link', { href: `/app/moment.html?m=${post.momentRefId}`, style: 'display:block' },
                  'Why this one spiked →')
              : null,
          ].filter(Boolean)),
        ]),

        el('div.postright', [
          el('div.postright-head', [
            `${count(comments.length)} ${comments.length === 1 ? 'comment' : 'comments'} we hold`,
            el('button.x', { type: 'button', text: '✕', 'aria-label': 'Close', onclick: close }),
          ]),
          /*
           * "WE HOLD", not "there are". The platform reports 612 on this post
           * and we have five: the rest arrived before we were connected, and
           * claiming otherwise would make the one number on this screen
           * nobody can check also the one that is wrong.
           */
          comments.length
            ? el('ul.comments', comments.map(commentRow))
            : el('div', { style: 'padding:16px' },
                note('info', 'Nothing has come in under this one since we were connected.')),
        ]),
      ]);
    }

    function commentRow(comment) {
      return el('li', [
        el('div.comment-head', [
          el('strong', comment.handle),
          when(comment.at),
          comment.likeCount ? el('span', `${count(comment.likeCount)} likes`) : null,
          comment.mood && MOOD_TONE[comment.mood] ? badge(comment.mood, MOOD_TONE[comment.mood]) : null,
          comment.answered
            ? badge(comment.answeredBy ? `answered by ${comment.answeredBy}` : 'answered', 'good')
            : null,
        ].filter(Boolean)),
        comment.withheld
          ? el('p.comment-body', el('span.hint', `Held back — ${comment.withheld}.`))
          : el('p.comment-body', comment.body),
        !comment.answered && !comment.withheld
          ? el('div', { style: 'margin-top:6px' },
              button('Reply', () => toast('Not wired in the prototype.', 'warn'), 'quiet'))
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
