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
import { CONFIG } from '/shared/config.js';
import {
  el, mount, card, table, badge, time, loading, button, form, field, input, select, toast, note,
} from '/shared/ui.js';

page({ portal: 'enterprise', title: 'Team', subtitle: 'Who can do what.' }, async ({ host, me }) => {
  const canManage = me.permissions.includes('employees.manage');
  const canManageRoles = me.permissions.includes('roles.manage');

  /*
   * The one invite just sent, kept only until the next draw.
   *
   * A generated password the inviter cannot read back is a generated password
   * nobody can hand over, and the form is cleared by the redraw that follows
   * a successful invite. So it is held here and shown once, in the open,
   * rather than hidden behind a dot mask the inviter would have to defeat.
   */
  let handover = null;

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
          handover ? note('good', `Invited ${handover.email}. Their first password is ${handover.password} — pass it on yourself; it is not emailed, and they are asked to change it when they first sign in.`) : null,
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
          canManage ? inviteForm(roles) : null,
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

  /**
   * Invite, with a first password set here.
   *
   * WORTH SAYING OUT LOUD: a password one person chooses for another is a
   * shared secret travelling by whatever channel they pick, and the inviter
   * knows it. The generator exists so that secret is at least not "Welcome1";
   * `mustChangePassword` is what stops it outliving the handover. A link that
   * lets the new colleague set their own is the stronger shape, and the one
   * to build when invite email is real.
   */
  function inviteForm(roles) {
    const password = input('password', {
      required: true,
      minlength: CONFIG.minPasswordLength,
      autocomplete: 'off',
      spellcheck: 'false',
      placeholder: `At least ${CONFIG.minPasswordLength} characters`,
    });

    const generate = button('Generate one', () => {
      password.value = makePassword();
      password.focus();
      password.select();
    }, 'quiet');

    return form([
      el('h2', { text: 'Invite someone', style: 'margin-top:20px;font-size:14px' }),
      field('Name', input('name')),
      field('Email', input('email', { type: 'email', required: true })),
      field('Role', select('roleRefId', roles.map((r) => ({ value: r.refId, text: r.name })))),
      passwordField(password, generate),
      el('button', { type: 'submit', text: 'Send invite' }),
    ], async (values) => {
      try {
        await data.team.invite(values);
        handover = { email: values.email, password: values.password };
        toast('Invited.');
        void draw();
      } catch (err) { toast(err.message, 'bad'); }
    });
  }

  /* The label has to point at the input, not at the row that holds it, or
   * clicking "First password" focuses nothing. So the field is built around
   * the input and the button moves in beside it afterwards. */
  function passwordField(password, generate) {
    const node = field(
      'First password',
      password,
      'Shown in the open on purpose — you have to be able to read it to pass it on. They change it when they first sign in.',
    );
    const row = el('div.row');
    password.replaceWith(row);
    row.append(password, generate);
    return node;
  }

  /*
   * Random from `crypto`, never `Math.random()`: a password generator seeded
   * by a predictable PRNG is a password generator that produces guessable
   * passwords, and this one is handed to a person as their first credential.
   *
   * The alphabet drops the characters that get read wrong down a phone — O/0,
   * l/1/I — because the whole point is that it survives being passed on.
   */
  function makePassword() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const bytes = new Uint32Array(16);
    crypto.getRandomValues(bytes);
    const chars = [...bytes].map((n) => alphabet[n % alphabet.length]);
    /* Grouped, for the same reason: four short runs are dictated correctly;
     * sixteen characters are not. */
    return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join('')).join('-');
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
