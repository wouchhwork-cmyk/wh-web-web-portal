import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, fig, figures, table, badge, time, loading, note } from '/shared/ui.js';

page({ portal: 'staff', title: 'Overview', subtitle: 'The platform, at a glance.', notices: true }, async ({ host }) => {
  await loading(host, async () => {
    const [overview, enterprises, health] = await Promise.all([
      data.platform.overview(), data.platform.enterprises({}), data.platform.modelHealth(),
    ]);
    return { overview, enterprises, health };
  }, ({ overview, enterprises, health }) => {
    const failing = health.filter((h) => h.failures > 0);
    mount(host, [
      /*
       * THE SAME METRIC STRIP THE BUSINESS PORTAL USES.
       *
       * These were six loose `stat()`s in a 3-column grid: no container, no
       * rank, six numbers of identical weight floating on the page. Across
       * the hall the same six facts would have been one divided card with a
       * lead column — and the two portals are read by the same people on the
       * same day, so a figure should not change shape depending on which
       * door somebody came in through.
       *
       * The lead is the business count because every other number here is a
       * rate over that denominator. The last one carries a tone when it is
       * not zero: a failed model call is an assistant that stayed quiet, and
       * that is the only number on this screen somebody has to act on.
       */
      figures([
        fig({ n: overview.enterprises.total, k: 'businesses', href: '/app/businesses.html' }),
        fig({ n: overview.conversationsToday, k: 'conversations today' }),
        fig({ n: overview.repliesToday, k: 'replies today' }),
        fig({ n: overview.assistantDrafts, k: 'assistant drafts' }),
        fig({
          n: overview.enterprises.suspended,
          k: 'suspended',
          href: '/app/businesses.html',
          tone: overview.enterprises.suspended ? 'warn' : null,
        }),
        fig({
          n: overview.failedCalls,
          k: 'failed model calls',
          href: '/app/model-health.html',
          tone: overview.failedCalls ? 'bad' : null,
        }),
      ]),
      failing.length
        ? note('warn', `${failing.map((h) => `${h.provider}/${h.model}`).join(', ')} has failed recently. A failed call means an assistant stayed quiet.`)
        : null,
      card('Businesses', null, table(
        [
          { head: 'Name', cell: (e) => e.name },
          { head: 'Status', cell: (e) => badge(e.status) },
          { head: 'People', class: 'num', cell: (e) => String(e.employeeCount) },
          { head: 'Channels', class: 'num', cell: (e) => String(e.channelCount) },
          { head: 'Features', class: 'num', cell: (e) => String(e.features.length) },
          { head: 'Joined', cell: (e) => time(e.createdAt) },
        ],
        enterprises.items,
        { onRow: (e) => (location.href = `businesses.html?e=${e.refId}`) },
      )),
    ]);
  });
});
