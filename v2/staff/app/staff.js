/**
 * Our own people.
 *
 * A staff role grants REACH — which businesses and which platform surfaces a
 * person can get to. It never grants a business's permission: reaching into a
 * tenant and being entitled to act there are two different gates, and the
 * second one is the tenant's roles, not ours.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { mount, card, table, badge, time, loading, el, note } from '/shared/ui.js';

page({ portal: 'staff', title: 'Staff', subtitle: 'Who works here, and what they can reach.' }, async ({ host }) => {
  await loading(host, async () => {
    const [people, roles] = await Promise.all([data.platform.staff(), data.platform.staffRoles()]);
    return { people, roles };
  }, ({ people, roles }) => {
    mount(host, [
      note('info', 'A staff role grants reach into a business. It does not grant that business’s permissions — those still come from the business’s own roles.'),
      card('People', null, table(
        [
          { head: 'Name', cell: (s) => s.name },
          { head: 'Email', cell: (s) => el('span.mono', s.email) },
          { head: 'Roles', cell: (s) => s.roles.join(', ') || '—' },
          { head: 'State', class: 'tight', cell: (s) => badge(s.status) },
          { head: 'Last active', cell: (s) => time(s.lastActiveAt) },
        ],
        people,
      )),
      card('Roles', null, table(
        [
          { head: 'Role', class: 'tight', cell: (r) => r.name },
          { head: 'Reach', cell: (r) => r.description },
        ],
        roles,
      )),
    ]);
  });
});
