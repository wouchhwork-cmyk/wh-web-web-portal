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
import { mount, card, panel, table, badge, time, count, loading, el, note } from '/shared/ui.js';

page({ portal: 'staff', title: 'Staff', subtitle: 'Who works here, and what they can reach.' }, async ({ host, me }) => {
  await loading(host, async () => {
    const [people, roles] = await Promise.all([data.platform.staff(), data.platform.staffRoles()]);
    return { people, roles };
  }, ({ people, roles }) => {
    mount(host, [
      note('info', 'A staff role grants reach into a business. It does not grant that business’s permissions — those still come from the business’s own roles.'),

      panel('People', {
        note: `${count(people.length)} ${people.length === 1 ? 'person' : 'people'}`,
      }, card(null, null, table(
        [
          /*
           * WHICH ROW IS YOU.
           *
           * Everybody reading this screen is on it, and on a list of our own
           * staff the first question somebody asks of it is "what do I have".
           * The marker is a word, not a highlight: a tinted row would be a
           * second meaning for the tint that selection already owns.
           */
          {
            head: 'Name',
            cell: (s) => (s.email === me?.person?.email
              ? el('span', [s.name, ' ', el('span.hint', '(you)')])
              : s.name),
          },
          { head: 'Email', cell: (s) => el('span.mono', s.email) },
          { head: 'Roles', cell: (s) => s.roles.join(', ') || '\u2014' },
          { head: 'State', class: 'tight', cell: (s) => badge(s.status) },
          { head: 'Last active', cell: (s) => time(s.lastActiveAt) },
        ],
        people,
        { empty: 'Nobody has an account on the platform console yet.' },
      ))),

      panel('Roles', {
        hint: 'What each role can reach. Changed in the codebase, not from here.',
        note: `${count(roles.length)} ${roles.length === 1 ? 'role' : 'roles'}`,
      }, card(null, null, table(
        [
          { head: 'Role', class: 'tight', cell: (r) => r.name },
          { head: 'Reach', cell: (r) => r.description },
        ],
        roles,
        { empty: 'No roles defined.' },
      ))),
    ]);
  });
});
