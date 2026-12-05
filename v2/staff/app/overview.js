import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, stat, table, badge, time, loading, note } from '/shared/ui.js';

page({ portal: 'staff', title: 'Overview', subtitle: 'The platform, at a glance.', notices: true }, async ({ host }) => {
  await loading(host, async () => {
    const [overview, enterprises, health] = await Promise.all([
      data.platform.overview(), data.platform.enterprises({}), data.platform.modelHealth(),
    ]);
    return { overview, enterprises, health };
  }, ({ overview, enterprises, health }) => {
    const failing = health.filter((h) => h.failures > 0);
    mount(host, [
      el('div.grid.cols-3', [
        stat('Businesses', overview.enterprises.total),
        stat('Conversations today', overview.conversationsToday),
        stat('Replies today', overview.repliesToday),
        stat('Assistant drafts', overview.assistantDrafts),
        stat('Suspended', overview.enterprises.suspended),
        stat('Failed model calls', overview.failedCalls),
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
