/**
 * The team, and what each role can do.
 *
 * ROLES ARE A LIST OF VERBS, NOT A LIST OF SCREENS. `conversations.view` and
 * `conversations.reply` are separate codes, which is what makes a read-only
 * colleague expressible — the whole point of gating by code rather than by
 * resource. The editor therefore shows every code with its own checkbox, and
 * never groups them into a "can use the inbox" switch.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, table, badge, time, loading, button, form, field, input, select, toast, note,
} from '/shared/ui.js';

page({ portal: 'enterprise', title: 'Team', subtitle: 'Who can do what.' }, async ({ host, me }) => {
  const canManage = me.permissions.includes('employees.manage');
  const canManageRoles = me.permissions.includes('roles.manage');

  await draw();

  async function draw() {
    await loading(host, async () => {
      const [people, roles, permissions] = await Promise.all([
        data.team.employees({}), data.team.roles(), data.team.permissions(),
      ]);
      return { people, roles, permissions };
    }, ({ people, roles, permissions }) => {
      mount(host, [
        card('People', null, [
          table(
            [
              { head: 'Name', cell: (e) => e.name },
              { head: 'Email', cell: (e) => el('span.mono', e.email) },
              { head: 'Roles', cell: (e) => (e.roles.length ? e.roles.join(', ') : el('span', { text: 'none', style: 'color:var(--ink-faint)' })) },
              { head: 'State', cell: (e) => badge(e.status) },
              { head: 'Last active', cell: (e) => time(e.lastActiveAt) },
              {
                head: '',
                cell: (e) => (!canManage || e.refId === me.employeeRefId
                  ? '—'
                  : button(e.status === 'disabled' ? 'Enable' : 'Disable', async () => {
                      await data.team.setStatus(e.refId, e.status === 'disabled' ? 'active' : 'disabled');
                      toast('Updated.');
                      void draw();
                    }, 'quiet')),
              },
            ],
            people.items,
            { empty: 'Nobody here yet.' },
          ),
          canManage
            ? form([
                el('h2', { text: 'Invite someone', style: 'margin-top:20px;font-size:14px' }),
                field('Name', input('name')),
                field('Email', input('email', { type: 'email', required: true })),
                field('Role', select('roleRefId', roles.map((r) => ({ value: r.refId, text: r.name })))),
                el('button', { type: 'submit', text: 'Send invite' }),
              ], async (values) => {
                try { await data.team.invite(values); toast('Invited.'); void draw(); }
                catch (err) { toast(err.message, 'bad'); }
              })
            : null,
        ]),

        card('Roles', 'A role is a set of permission codes. Nothing else grants anything.', [
          table(
            [
              { head: 'Role', cell: (r) => r.name },
              { head: 'Description', cell: (r) => r.description || '—' },
              { head: 'People', class: 'num', cell: (r) => String(r.employeeCount) },
              { head: 'Permissions', class: 'num', cell: (r) => String(r.permissions.length) },
              { head: '', cell: (r) => (r.isSystem ? badge('built in') : (canManageRoles ? button('Edit', () => editRole(r, permissions, roles), 'quiet') : '—')) },
            ],
            roles,
          ),
          canManageRoles ? button('New role', () => editRole(null, permissions, roles)) : null,
        ]),
      ]);
    });
  }

  function editRole(role, permissions, roles) {
    const chosen = new Set(role?.permissions || []);
    const boxes = permissions.map((p) => {
      const box = el('input', { type: 'checkbox', style: 'width:auto', checked: chosen.has(p.code) });
      box.onchange = () => (box.checked ? chosen.add(p.code) : chosen.delete(p.code));
      return el('label', { style: 'display:flex;gap:8px;align-items:flex-start;font-weight:400;margin-bottom:6px' }, [
        box,
        el('span', [el('span.mono', p.code), el('div', { text: p.description, style: 'color:var(--ink-faint);font-size:12px' })]),
      ]);
    });

    mount(host, card(role ? `Edit ${role.name}` : 'New role', null, [
      role?.isSystem ? note('warn', 'A built-in role cannot be changed.') : null,
      form([
        field('Name', input('name', { value: role?.name || '', required: true })),
        field('Description', input('description', { value: role?.description || '' })),
        el('div.field', [el('label', 'Permissions'), ...boxes]),
        el('div.row', [
          el('button', { type: 'submit', text: 'Save' }),
          button('Cancel', draw, 'quiet'),
        ]),
      ], async (values) => {
        try {
          await data.team.saveRole({ refId: role?.refId, ...values, permissions: [...chosen] });
          toast('Saved.');
          void draw();
        } catch (err) { toast(err.message, 'bad'); }
      }),
    ]));
  }
});
