/**
 * What Meta is letting us do right now.
 *
 * The number that matters is headroom, not usage: a bucket at 90% is the
 * warning, and finding out by having sends refused is finding out too late.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { mount, card, table, badge, loading, count, time, el, note } from '/shared/ui.js';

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
     * to bite" has exactly one correct order, and it is not insertion.
     */
    const ordered = [...rows].sort((a, b) => headroom(a) - headroom(b));
    const tight = rows.filter((r) => r.used / r.limit >= TIGHT_SHARE);

    mount(host, [
      tight.length
        ? note('warn', `${tight.length === 1 ? 'One bucket is' : `${count(tight.length)} buckets are`} `
            + `above ${Math.round(TIGHT_SHARE * 100)}%. Sends start being refused at the ceiling.`)
        : null,
      card(null, null, table(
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
           */
          { head: 'Headroom', class: 'tight', cell: (r) => {
              const left = r.limit - r.used;
              const share = left / r.limit;
              const pct = Math.round(share * 100);
              const tone = share < 1 - TIGHT_SHARE ? 'bad' : share < 1 - ROOMY_SHARE ? 'warn' : 'good';
              return el('div.gauge', [
                el('span.gauge-bar', { role: 'img', 'aria-label': `${pct}% left` },
                  el(`span.${tone}`, { style: `width:${Math.max(share * 100, 2)}%` })),
                el('span.gauge-say', [el('strong', count(left)), ` left · ${pct}%`]),
              ]);
            } },
          /* Relative, because "in 22m" is the fact somebody is deciding on.
           * The exact time is still there, on hover, via `time()`. */
          { head: 'Resets', cell: (r) => time(r.resetsAt) },
        ],
        ordered,
      )),
    ]);
  });
});
