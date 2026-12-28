/**
 * What Meta is letting us do right now.
 *
 * The number that matters is headroom, not usage: a bucket at 90% is the
 * warning, and finding out by having sends refused is finding out too late.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { mount, card, table, badge, loading, count, pct, time, el, note, label, showingLine } from '/shared/ui.js';
import { worstFirst } from './console.js';

/* The point at which a bucket stops being comfortable and starts being news,
 * and the point at which it stops being roomy. Named, because the note above
 * the table and the colour of each row have to agree about where the line is,
 * and three separate literals is how they come to disagree. */
const TIGHT_SHARE = 0.85;
const ROOMY_SHARE = 0.6;

page({ portal: 'staff', title: 'Rate limits', subtitle: 'Headroom against the platform.' }, async ({ host }) => {
  await loading(host, () => data.platform.rateLimits(), (rows) => {
    const headroom = (r) => (r.limit - r.used) / r.limit;

    /*
     * WORST FIRST.
     *
     * This file opens by saying the number that matters is headroom and that
     * finding out late is the failure mode — and then printed the buckets in
     * whatever order the fixture held them, so the one at 10% sat underneath
     * the one at 82%. A list whose whole purpose is "which of these is about
     * to bite" has exactly one correct order, and it is not insertion. The
     * rule is now shared with Model health and the businesses index, in
     * `worstFirst`.
     */
    const ordered = worstFirst(rows, (r) => 1 - headroom(r));
    const tight = rows.filter((r) => r.used / r.limit >= TIGHT_SHARE);

    /*
     * THE WARNING NAMES THE BUCKET.
     *
     * It said "One bucket is above 85%" over a table that had to be read to
     * find out which one — on the screen whose entire job is to say which
     * one. A count is the right shape once there are several; below that it
     * is a sentence refusing to finish.
     */
    const named = tight.map((r) => `${label(r.platform)} ${r.bucket}`);
    const warning = named.length === 1
      ? `${named[0]} is at ${pct(tight[0].used / tight[0].limit)} of its ceiling. Sends start being refused there.`
      : `${count(named.length)} buckets are above ${pct(TIGHT_SHARE)} — ${named.join(', ')}. `
        + 'Sends start being refused at the ceiling.';

    mount(host, [
      tight.length ? note('warn', warning) : null,

      /*
       * NO SECTION HEADING, because the masthead already said "Rate limits"
       * and a panel whose header holds nothing but a right-aligned count
       * reads as a label that lost its heading. The count lives in the
       * showing line under the table, which is where this product says it
       * everywhere else.
       */
      card(null, null, [
        table(
          [
            { head: 'Platform', class: 'tight', cell: (r) => badge(r.platform) },
            { head: 'Bucket', cell: (r) => el('span.mono', r.bucket) },
            { head: 'Used', class: 'num', cell: (r) => count(r.used) },
            { head: 'Limit', class: 'num', cell: (r) => count(r.limit) },
            /*
             * A PROPORTION DRAWN AS A PROPORTION.
             *
             * "98 (10%)" in a pill is a part-to-whole fact rendered as two
             * numbers, which makes comparing rows an arithmetic exercise
             * rather than a glance — the one thing this page exists to make
             * quick. The bar carries the shape; the count beside it carries
             * the exact figure; the colour is the third signal and never the
             * only one.
             *
             * MEASURED, AND THE NUMBER IS WHY THE FIGURE STAYS BESIDE IT.
             * The fill against its own track, rendered:
             *
             *            light          dark
             *   good     3.63           4.38
             *   warn     2.28  <- fails 6.86
             *   bad      3.43           2.79  <- fails
             *
             * WCAG 1.4.11 asks 3:1 of a non-text mark against what is next
             * to it, and `--track` cannot give that to all three tones at
             * once: searched across the neutral axis, the only light-mode
             * track that clears 3:1 from warn (#c98510, which sits in the
             * middle of the lightness range) is about #fbfdff — 1.02 from
             * the card, which is not a track, it is nothing. So the bar is
             * explicitly the THIRD signal here: the exact count and the
             * percentage are printed beside it and repeated in the bar's
             * own `aria-label`, and neither needs the colour read. Do not
             * "fix" this by repainting the fills; the fix, if the token
             * owner wants one, is to separate fill from track with a 1px
             * line in the card colour, which puts every fill against the
             * card (3.07–9.46, all passing) instead of against the track.
             */
            { head: 'Headroom', class: 'tight', cell: (r) => {
              const left = r.limit - r.used;
              const share = left / r.limit;
              const tone = share < 1 - TIGHT_SHARE ? 'bad' : share < 1 - ROOMY_SHARE ? 'warn' : 'good';
              return el('div.gauge', [
                el('span.gauge-bar', { role: 'img', 'aria-label': `${pct(share)} left` },
                  el(`span.${tone}`, { style: `width:${Math.max(share * 100, 2)}%` })),
                el('span.gauge-say', [el('strong', count(left)), ` left · ${pct(share)}`]),
              ]);
            } },
            /* Relative, because "in 22m" is the fact somebody is deciding on.
             * The exact time is still there, on hover, via `time()`. */
            { head: 'Resets', cell: (r) => time(r.resetsAt) },
          ],
          ordered,
          { empty: 'No buckets reported. That is not the same as no limits.' },
        ),
        ordered.length
          ? el('p.hint.listshowing', showingLine({
            shown: ordered.length,
            matched: ordered.length,
            total: ordered.length,
            unit: 'buckets',
            order: 'least headroom first',
          }))
          : null,
      ].filter(Boolean)),
    ].filter(Boolean));
  });
});
