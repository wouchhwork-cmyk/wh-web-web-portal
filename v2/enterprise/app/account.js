/**
 * Your account — the business's own Instagram, and its own posts.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE SHAPE OF THIS PAGE IS THE SHAPE OF WHAT THE API ACTUALLY GIVES US.
 *
 * Checked against the backend rather than guessed, because a data product
 * earns its trust by naming the numbers it does NOT have:
 *
 *   HAVE, DAILY     followers, following, post count, bio, website, picture.
 *                   The profile refresh job already fetches every one.
 *   HAVE PER POST    likes, comments, permalink, caption, type, timestamp.
 *   CANNOT HAVE YET  reach, impressions, saves, profile views, story metrics,
 *                    follower demographics. The insights edge refuses with
 *                    #10 until `instagram_manage_insights` clears App Review.
 *
 * The missing half is printed on the page, out loud, with the reason. It
 * costs a paragraph and it buys the only thing that matters here: somebody
 * planning a campaign can tell which numbers were measured and which were
 * never available, instead of finding out afterwards.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE TREND IS A PROMISE THE BACKEND HAS NOT KEPT, AND SAYS SO RATHER THAN
 * DRAWING A LINE.
 *
 * The daily job fetches the follower count and then overwrites it. Channels
 * are not versioned, so yesterday's number is gone. We are collecting this
 * every day and destroying it every day, which is the one rule this project
 * is strictest about. One snapshot row per channel per day and the chart
 * below fills itself in; until then an empty state that explains itself beats
 * an invented line that does not.
 *
 * WHAT THIS PAGE HAS THAT INSTAGRAM'S OWN DOES NOT is the last column: how
 * many people commented and never got an answer. Likes are a number anybody
 * can see in the app. What was said underneath, and what went unanswered, is
 * the half only we read.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, loading, badge, note, count, compact, pct, time, label,
  meter, table,
} from '/shared/ui.js';

const MOODS = [
  { key: 'happy', label: 'Happy', tone: 'good' },
  { key: 'neutral', label: 'Neutral', tone: 'flat' },
  { key: 'unhappy', label: 'Unhappy', tone: 'bad' },
  { key: 'unclear', label: 'Could not tell', tone: 'unknown' },
];

page(
  { portal: 'enterprise', title: 'Your account', subtitle: 'Your own Instagram, and what your posts actually attracted.' },
  async ({ host }) => {
    await loading(host, () => data.account.get(), (a) => {
      mount(host, [
        el('div.personhead', [
          el('div.personhead-main', [
            el('h2', [a.handle, a.isPublished ? badge('published', 'good') : badge('not published', 'warn')]),
            el('p.hint', [a.biography, ' · ', label(a.platform)]),
          ]),
          el('div.personhead-reach', [
            el('strong', compact(a.followerCount)),
            el('span', 'followers'),
          ]),
        ]),

        el('div.grid.cols-3', [
          stat(compact(a.followerCount), 'followers'),
          stat(count(a.followsCount), 'accounts you follow'),
          stat(count(a.postCount), 'posts, all time'),
        ]),

        /* The absent trend, explained rather than faked. */
        card('Followers over time',
          'The one number everybody wants on this page, and the one we are currently throwing away.',
          a.history.available
            ? el('div', 'chart')
            : el('div', [
                note('warn', a.history.reason),
                el('p.hint', { style: 'margin:12px 0 0' },
                  'We could draw this from tomorrow. The daily job already fetches the number — it just '
                  + 'overwrites yesterday’s instead of keeping it, so there is no history to chart. '
                  + 'Nothing here is estimated in the meantime: an invented line is worse than an empty one.'),
              ])),

        card('Your posts',
          'Likes and comments are what the platform gives us. The last column is what we read underneath.',
          el('ul.posts', a.posts.map(postRow))),

        /* The named absences, as data rather than a paragraph somebody has to
         * remember to update. */
        card('What we cannot show you yet',
          `All of it needs one permission — ${a.blockedBy} — and that is an App Review submission, not a piece of work.`,
          el('div', [
            el('ul.blocked', a.blocked.map((b) => el('li', [el('strong', b.label), el('span', b.why)]))),
            el('p.hint', { style: 'margin:14px 0 0' }, a.blockedNote),
          ])),
      ]);
    });
  },
);

function stat(value, unit) {
  return el('div.stat', [el('div.n', value), el('div.k', unit)]);
}

function postRow(post) {
  const total = Object.values(post.mood).reduce((a, b) => a + b, 0) || 1;
  const unhappy = post.mood.unhappy / total;
  return el('li.postrow', [
    el('div', [
      el('p.postrow-cap', post.caption),
      el('div.postrow-meta', [
        el('span', label(post.mediaType)),
        el('span', time(post.publishedAt)),
        el('span', post.topTopic),
        post.momentRefId
          ? el('a.btn-link', { href: `/app/moment.html?m=${post.momentRefId}` }, 'It caused a moment →')
          : null,
      ].filter(Boolean)),
      el('div', { style: 'margin-top:10px;max-width:420px' },
        meter(MOODS.map((m) => ({ ...m, count: post.mood[m.key] ?? 0 })))),
    ]),
    el('div.postrow-n', [
      el('div', [el('strong', compact(post.likeCount)), el('span', 'likes')]),
      el('div', [el('strong', compact(post.commentCount)), el('span', 'comments')]),
      /* The column Instagram's own app does not have. */
      el('div', { title: 'People who commented and never got a reply from you.' }, [
        el('strong', { class: post.unanswered > 0 ? 'bad' : '' }, count(post.unanswered)),
        el('span', 'unanswered'),
      ]),
    ]),
  ]);
}
