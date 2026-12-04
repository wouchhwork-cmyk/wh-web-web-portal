import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, table, badge, time, loading, input, button } from '/shared/ui.js';

page({ portal: 'enterprise', title: 'Customers', subtitle: 'Everyone who has ever written to you.' }, async ({ host }) => {
  const search = input('q', { placeholder: 'Search by name…', style: 'max-width:260px' });
  search.oninput = () => { clearTimeout(search._t); search._t = setTimeout(draw, 250); };

  await draw();

  async function draw() {
    await loading(host, () => data.customers.list({ query: search.value }), (result) => {
      mount(host, card(null, null, [
        el('div.row', { style: 'margin-bottom:12px' }, [search]),
        table(
          [
            /*
             * An unnamed customer is a real state, not missing data: a comment
             * author we have never learned a name for. Saying "Unnamed" rather
             * than blank is the difference between the two.
             */
            { head: 'Name', cell: (c) => c.displayName || el('span', { text: 'Unnamed', style: 'color:var(--ink-faint)' }) },
            { head: 'Platform', cell: (c) => badge(c.platform) },
            { head: 'Threads', class: 'num', cell: (c) => String(c.conversationCount) },
            { head: 'Contacts', cell: (c) => (c.contacts.length
                ? el('span.mono', c.contacts.map((k) => k.value).join(', '))
                : '—') },
            { head: 'Assistant', cell: (c) => (c.needsHuman ? badge('needs human', 'warn') : '—') },
            { head: 'Last seen', cell: (c) => time(c.lastSeenAt) },
          ],
          result.items,
          { empty: 'No customers match.' },
        ),
        result.pagination.hasMore ? button('Load more', draw, 'quiet') : null,
      ]));
    });
  }
});
