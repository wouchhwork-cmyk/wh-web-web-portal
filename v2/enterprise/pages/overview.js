import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, stat, table, badge, time, loading } from '/shared/ui.js';

page({ portal: 'enterprise', title: 'Overview', subtitle: 'What needs you today.' }, async ({ host, me }) => {
  await loading(host, async () => {
    const [inbox, features] = await Promise.all([data.inbox.list({}), data.enterprise.features()]);
    return { inbox, features };
  }, ({ inbox, features }) => {
    const rows = inbox.items;
    const needsHuman = rows.filter((c) => c.customer?.assistant?.needsHuman);
    const unassigned = rows.filter((c) => !c.assignedTo && c.status === 'open');

    mount(host, [
      el('div.grid.cols-3', [
        stat('Open threads', rows.filter((c) => c.status === 'open').length),
        stat('Waiting on a person', needsHuman.length),
        stat('Unassigned', unassigned.length),
      ]),
      /*
       * Handoffs first, and never cleared by this screen. A customer saying
       * "all sorted" closes their subject, not the colleague's — so this is
       * a reason to go and look, and a person decides it is done.
       */
      card(
        'Asked for a person',
        'Raised by the assistant. Only a colleague clears one.',
        table(
          [
            { head: 'Customer', cell: (c) => c.customer?.displayName || 'Unnamed' },
            { head: 'Why', cell: (c) => c.customer.assistant.needsHumanReason || '—' },
            { head: 'Since the ask', cell: (c) => c.customer.assistant.settledSince
                ? badge(`"${c.customer.assistant.settledSince.subject}" closed`, 'info')
                : '—' },
            { head: 'Last message', cell: (c) => time(c.lastMessageAt) },
          ],
          needsHuman,
          { empty: 'Nobody is waiting on a person.', onRow: (c) => (location.href = `inbox.html?c=${c.refId}`) },
        ),
      ),
      card(
        'Nobody has picked these up',
        null,
        table(
          [
            { head: 'Subject', cell: (c) => c.subject || '—' },
            { head: 'Customer', cell: (c) => c.customer?.displayName || 'Unnamed' },
            { head: 'Kind', cell: (c) => badge(c.conversationKind) },
            { head: 'Last message', cell: (c) => time(c.lastMessageAt) },
          ],
          unassigned,
          { empty: 'Everything is assigned.', onRow: (c) => (location.href = `inbox.html?c=${c.refId}`) },
        ),
      ),
      card(
        'What this business has',
        'Turned on by us. Ask and we will talk about it.',
        el('div', features.map((f) =>
          el('p', [badge(f.enabled ? 'enabled' : 'disabled'), ' ', el('strong', f.name), ' — ', f.description]))),
      ),
    ]);
  });
});
