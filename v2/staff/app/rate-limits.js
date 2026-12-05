/**
 * What Meta is letting us do right now.
 *
 * The number that matters is headroom, not usage: a bucket at 90% is the
 * warning, and finding out by having sends refused is finding out too late.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { mount, card, table, badge, loading, count, stamp, el, note } from '/shared/ui.js';

page({ portal: 'staff', title: 'Rate limits', subtitle: 'Headroom against the platform.' }, async ({ host }) => {
  await loading(host, () => data.platform.rateLimits(), (rows) => {
    const tight = rows.filter((r) => r.used / r.limit >= 0.85);
    mount(host, [
      tight.length ? note('warn', `${tight.length} bucket(s) above 85%. Sends start being refused at the ceiling.`) : null,
      card(null, null, table(
        [
          { head: 'Platform', cell: (r) => badge(r.platform) },
          { head: 'Bucket', cell: (r) => el('span.mono', r.bucket) },
          { head: 'Used', class: 'num', cell: (r) => count(r.used) },
          { head: 'Limit', class: 'num', cell: (r) => count(r.limit) },
          { head: 'Headroom', class: 'num', cell: (r) => {
              const left = r.limit - r.used;
              const pct = Math.round((left / r.limit) * 100);
              return badge(`${count(left)} (${pct}%)`, pct < 15 ? 'bad' : pct < 40 ? 'warn' : 'good');
            } },
          { head: 'Resets', cell: (r) => stamp(r.resetsAt) },
        ],
        rows,
      )),
    ]);
  });
});
