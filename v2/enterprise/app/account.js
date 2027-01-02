/**
 * Your account — the business's own Instagram, and its own posts.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE SHAPE OF THIS PAGE IS THE SHAPE OF WHAT THE API ACTUALLY GIVES US.
 *
 * Checked against the backend rather than guessed:
 *
 *   HAVE, DAILY     followers, following, post count, bio, website, picture.
 *   HAVE PER POST   likes, comments, permalink, caption, type, timestamp.
 *
 * Everything on this page is one of those. Reach, impressions, saves and
 * follower demographics are not here because we cannot measure them, and a
 * page that never prints a number it did not measure needs no disclaimer to
 * say so.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THERE USED TO BE A CARD HEADED "WHAT WE CANNOT SHOW YOU YET" AND REMOVING
 * IT IS THE POINT.
 *
 * It listed every blocked insights field with the Graph error code beside it
 * and named the permission we have not submitted for. The defence was
 * honesty. The flaw is that it is the WRONG AUDIENCE: our App Review backlog
 * is our work, on our timeline, and a customer reading it learns nothing they
 * can act on and one thing they did not need — that what they are paying for
 * is partly unbuilt. No product ships its own roadmap gaps to the people
 * using it.
 *
 * The honesty survives where it belongs: in what the page refuses to print.
 * Nothing here is estimated, modelled or inferred.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE TREND IS REAL NOW, and it starts the day the readings started.
 *
 * One follower reading per day, kept rather than overwritten. The chart does
 * not reach back before `history.since`, because a line drawn over days we
 * never measured is an invention — and this is the one number that gets
 * quoted in a meeting.
 *
 * WHAT THIS PAGE HAS THAT INSTAGRAM'S OWN DOES NOT is the last column: how
 * many people commented and never got an answer. Likes are a number anybody
 * can see in the app. What was said underneath, and what went unanswered, is
 * the half only we read.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { MOODS } from '/shared/mood.js';
import {
  el, mount, card, loading, badge, note, count, compact, time, label,
  meter, lineChart, fitChart, delta, dayLabel, explain, avatar,
} from '/shared/ui.js';


function siteLink(url) {
  if (!url) return null;
  let host;
  try { host = new URL(url).host.replace(/^www\./, ''); } catch { return null; }
  return el('a.btn-link', { href: url, target: '_blank', rel: 'noreferrer' }, `${host} \u2192`);
}

page(
  { portal: 'enterprise', title: 'Your account', subtitle: 'Your own Instagram, and what your posts actually attracted.' },
  async ({ host }) => {
    await loading(host, () => data.account.get(), (a) => {
      mount(host, [
        el('div.personhead', [
          /*
           * THE SAME MARK AS EVERY OTHER ACCOUNT IN THE PRODUCT.
           *
           * `.personhead` has had a 48px avatar slot since it was written,
           * and the Team person page fills it. This call site — the
           * business's OWN account — skipped it, so the one identity card
           * the customer sees most often was the only one with nothing on
           * the left of the handle. Initials, not a picture: Instagram's
           * profile image is not a field we hold, and the rest of the
           * product has never pretended otherwise — `profilePictureUrl` is
           * null in the shape and nothing fills it.
           *
           * Both arguments, exactly as the person page calls it: the
           * display name is what the initials come from, so "Brew & Bloom"
           * gives BB where the handle alone gives a lonely B.
           */
          avatar(a.handle, a.displayName),
          el('div.personhead-main', [
            el('h2', [a.handle, a.isPublished ? badge('published', 'good') : badge('not published', 'warn')]),
            el('p.hint', [a.biography, ' · ', label(a.platform)]),
          ]),
          /*
           * NO FOLLOWER COUNT HERE. It sat in this header AND in the first
           * tile immediately below it — the same figure, the same size,
           * eighty pixels apart, which reads for a moment as two different
           * measurements that happen to agree. The header says who the
           * account is; the tiles say how big it is.
           */

          /*
           * THE LINK IN THE BIO, WHICH WE HOLD AND HAD NEVER PRINTED.
           *
           * `ACCOUNT.website` has been in the shape since the first fixture
           * and appeared on no screen in the product — the one outward
           * thing an Instagram profile has, captured and then dropped. It
           * belongs on the account's own card and nowhere else, and it is
           * the right half of this box without repeating a number from the
           * tiles below: a place to go, not a figure to read.
           *
           * The host alone, because the protocol is noise and the path is
           * usually empty. A bad value in the field must not take the page
           * down with it, so an unparseable URL is simply not drawn — the
           * customer edits it on Instagram, not here.
           */
          siteLink(a.website),
        ].filter(Boolean)),

        el('div.grid.cols-3', [
          stat(compact(a.followerCount), 'followers'),
          stat(count(a.followsCount), 'accounts you follow'),
          stat(count(a.postCount), 'posts, all time'),
        ]),

        /*
         * THE TREND, PLOTTED AS GAIN RATHER THAN AS THE RUNNING TOTAL.
         *
         * The first version drew the raw follower count against a zero axis,
         * which is the house rule everywhere else — and it produced a flat
         * line across the top of the card. On a stock sitting at 487k, thirty
         * days of real movement is five per cent of the plot height, so the
         * one week that actually went wrong was invisible.
         *
         * The two usual escapes are both bad. Truncating the axis breaks the
         * rule and exaggerates every wobble into a cliff, which is the single
         * most criticised chart trick there is. Keeping it flat answers
         * nothing.
         *
         * So plot the question instead of the figure. Nobody opens this card
         * to learn they have 487k followers — that number is in a tile a
         * finger's width above. They open it to ask whether they are
         * growing and when they were not. GAIN SINCE THE READINGS STARTED is
         * that question, it starts at zero honestly, and the dip in the
         * second week is finally a dip.
         *
         * A single series, so no legend box would be needed — but lineChart
         * draws one and it earns its place here by printing the figure the
         * title promises.
         */
        card('Followers gained',
          `One reading a day since ${dayLabel(a.history.since)}. Nothing before that was kept, so nothing before that is drawn.`,
          a.history.series.length > 1
            ? el('div', [
                fitChart((width) => lineChart(
                  [{
                    label: 'Gained since then',
                    values: a.history.series.map((v) => v - a.history.series[0]),
                    tone: 'accent', fill: true, summary: 'last',
                  }],
                  { width, days: a.history.dates, unit: 'followers' },
                )),
                el('p.hint', { style: 'margin:14px 0 0' }, [
                  /* THE ONE FIGURE ON THESE SEVEN SCREENS THAT WAS NOT
                   * TABULAR, found by `type.probe.html` and not by eye. It
                   * sits in the same sentence as a `.delta`, which is
                   * tabular, so the two figures in one line were set in two
                   * different number styles.
                   *
                   * It was set inline, under a note saying "a `.tnum` helper
                   * in a shared sheet is not mine to add". `.tnum` was
                   * already in `base.css`, at the head of the FIGURES block,
                   * written for exactly this and styled for nobody — along
                   * with three other places that had each reached the same
                   * wrong conclusion. `tools/classes.mjs . --unused` is what
                   * finds a helper nobody knows about; a grep for the
                   * property finds the four that went without it. */
                  'Now ', el('strong.tnum', compact(a.history.series.at(-1))), ' followers, ',
                  delta(a.history.series.at(-1), a.history.series[0], { goodWhen: 'up' }),
                  ` across ${a.history.series.length} days.`,
                ]),
              ])
            /* Fewer than two readings is not an error and not a failure to
             * explain — it is a new account, two days in. */
            : note('info', 'Not enough days yet. A line needs two readings, and there is one so far.')),

        /* Where the first two columns come from is our business. The
         * subtitle names the columns. */
        card('Your posts',
          'Likes, comments, and what the comments were about.',
          el('ul.posts', a.posts.map(postRow))),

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
      el('div.postrow-mood',
        meter(MOODS.map((m) => ({ ...m, count: post.mood[m.key] ?? 0 })))),
    ]),
    el('div.postrow-n', [
      el('div', [el('strong', compact(post.likeCount)), el('span', 'likes')]),
      el('div', [el('strong', compact(post.commentCount)), el('span', 'comments')]),
      /* The column Instagram's own app does not have. */
      explain(el('div', [
        el('strong', { class: post.unanswered > 0 ? 'bad' : '' }, count(post.unanswered)),
        el('span', 'unanswered'),
      ]), 'People who commented on this post and never got a reply from you.'),
    ]),
  ]);
}
