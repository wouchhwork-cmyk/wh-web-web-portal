/**
 * The team, and what each role can do.
 *
 * ROLES ARE A LIST OF VERBS, NOT A LIST OF SCREENS. `conversations.view` and
 * `conversations.reply` are separate codes, which is what makes a read-only
 * colleague expressible — the whole point of gating by code rather than by
 * resource. The editor therefore shows every code with its own checkbox, and
 * never groups them into a "can use the inbox" switch.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * NOBODY HERE EVER KNOWS ANYBODY ELSE'S PASSWORD, AND THAT IS THE PRODUCT.
 *
 * This screen used to invite people by having the owner type a first
 * password and read it out. It generated a strong one, it forced a change at
 * first sign-in, and it was still wrong — not because the password was weak
 * but because of what knowing it costs:
 *
 *   A shared Instagram login is the problem this whole product exists to
 *   solve. An invite flow that hands one person another person's credential
 *   is that problem, rebuilt, on the screen that sells the cure.
 *
 *   Worse, it made ATTRIBUTION UNPROVABLE. "Every message has a name on it"
 *   is the Pass's load-bearing claim and the reason the activity log is
 *   worth reading. If an owner knew Jo's first password, "Jo sent this" is
 *   an assumption, and a log full of assumptions is decoration.
 *
 * The replacement needed nothing new: `accept-invite.html` already proves
 * the address and sets a password in the same step. So the invite sends a
 * code to the address and the invitee chooses their own. The link shown
 * afterwards carries the address only, for when mail is slow — it is a
 * convenience, not the credential.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE ROLE SELECT DEFAULTS TO THE NARROWEST ROLE, NOT THE FIRST ONE.
 *
 * It used to default to whatever came back first, which was Owner. Every
 * invitation sent by somebody who did not read the form carefully granted
 * everything. A default that is only safe when people pay attention is not a
 * safe default.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * WHICH ROLES SOMEBODY HOLDS IS CHANGED HERE, AND NOWHERE ELSE.
 *
 * It was on Workload, next to a button for moving somebody's threads around.
 * That put the one control over what a colleague may do behind a panel on a
 * measurement screen — reachable only by a reader who had already gone to
 * look at how hard that colleague was working, and invisible to anybody who
 * came looking for it where the roles are defined.
 *
 * It belongs beside the role catalogue, because the two questions are one
 * question asked from opposite ends: what does this role grant, and who
 * holds it. The Roles table below counts the people in each role; this
 * changes which role a person is counted in. Workload keeps a link here.
 */
import { page, param } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, table, badge, time, loading, button, form, field, input, select, toast, note,
  confirmDialog,
} from '/shared/ui.js';
import { unsaved } from '/shared/unsaved.js';

page({ portal: 'enterprise', title: 'Team', subtitle: 'Who can do what.' }, async ({ host, me }) => {
  const canManage = me.permissions.includes('employees.manage');
  const canManageRoles = me.permissions.includes('roles.manage');

  /* The invitation just sent, kept only until the next draw. */
  let sent = null;
  /* The invite form is hidden until asked for, so the People table runs
   * straight into Roles — which is the thing this screen is really about. */
  let inviting = false;
  /* Whose roles are open for editing, by refId. One at a time: two open
   * editors means two Save buttons and a guess about which one you pressed. */
  let editingRoles = null;

  /*
   * THE PERSON A LINK NAMED. "Gave a permission \u00b7 Jo Mara" in the activity
   * log used to open the Team screen and stop; on a team of four that is a
   * small toll and on a team of forty it is the same work the log was meant
   * to save. Marked, never opened for editing \u2014 a read-only record must not
   * drop somebody into a form that can change what it recorded.
   */
  const wanted = param('e');
  let brought = false;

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
          sent
            ? note('good', [
                `Invitation sent to ${sent.employee.email}. They get a code at that address and choose `
                + 'their own password — nobody here ever sees it. It stops working ',
                time(sent.expiresAt), '.',
                el('div', { style: 'margin-top:8px' }, [
                  el('span.hint', 'If the mail is slow, this link takes them to the same place: '),
                  el('a.mono', { href: sent.acceptUrl, text: sent.acceptUrl }),
                ]),
              ])
            : null,
          table(
            [
              /* THE WORD, NOT ONLY THE TINT. A highlighted row with nothing
               * said on it is a row somebody reads as a state they have not
               * been told about \u2014 the same mark a comment section puts on
               * the comment you opened, said the same way. */
              { head: 'Name',
                cell: (e) => (e.refId === wanted
                  ? el('span', [el('span.igc-flag', { style: 'display:block' }, 'the one you opened'), e.name])
                  : e.name) },
              { head: 'Email', cell: (e) => el('span.mono', e.email) },
              { head: 'Roles', cell: (e) => (e.roles.length ? e.roles.join(', ') : el('span', { text: 'none', style: 'color:var(--ink-faint)' })) },
              { head: 'State', cell: (e) => badge(e.status) },
              { head: 'Last active', cell: (e) => time(e.lastActiveAt) },
              /*
               * An invitation that was never taken up is WITHDRAWN, not
               * disabled: there is no account to disable yet, and "Disable"
               * against a pending invite reads as though one exists.
               */
              { head: '', cell: (e) => rowActions(e) },
            ],
            people.items,
            { empty: 'Nobody here yet.' },
          ),
          /* The invite button belongs UNDER THE LIST IT ADDS TO, the way
           * "New role" sits under the roles. On its own below both cards it
           * was a control with no owner — a button floating on the page
           * background, which is the one place in the product nothing else
           * sits. */
          canManage && !inviting
            ? button('Invite someone', () => { inviting = true; void draw(); })
            : null,
        ].filter(Boolean)),

        editingRoles
          ? roleEditor(people.items.find((e) => e.refId === editingRoles), roles)
          : null,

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
          /* Quiet, not solid. Two black buttons on one screen is two
           * first choices; inviting a person is the thing people come to
           * this screen to do, and a new role is the thing they do once. */
          canManageRoles ? button('New role', () => editRole(null, permissions, roles), 'quiet') : null,
        ]),

        canManage && inviting
          ? card('Invite someone', 'They get a code at their address and choose their own password.',
              inviteForm(roles))
          : null,
      ].filter(Boolean));

      if (wanted) {
        const index = people.items.findIndex((e) => e.refId === wanted);
        const row = index < 0 ? null : host.querySelectorAll('tbody tr')[index];
        if (row) {
          row.classList.add('spot');
          if (!brought) { brought = true; setTimeout(() => row.scrollIntoView({ block: 'center' }), 0); }
        }
      }
    });
  }

  /**
   * One row's actions.
   *
   * ROLES AND STATE ARE SEPARATE BUTTONS because they are separate powers,
   * gated separately, and a team lead who may do one often may not do the
   * other. A single "Edit" covering both would be a button that sometimes
   * opens half of itself.
   */
  function rowActions(e) {
    const kids = [
      canManageRoles
        ? button(editingRoles === e.refId ? 'Close' : 'Roles', () => {
            editingRoles = editingRoles === e.refId ? null : e.refId;
            void draw();
          }, 'quiet')
        : null,
      stateAction(e),
    ].filter(Boolean);
    return kids.length ? el('div.row', { style: 'gap:6px;flex-wrap:nowrap' }, kids) : '—';
  }

  /**
   * Revoke, disable or enable.
   *
   * Three states, three different verbs, because collapsing them lies. A
   * pending invitation has no account behind it, so it is withdrawn rather
   * than disabled; and you cannot act on yourself, which is what stops an
   * owner locking themselves out of their own business.
   */
  function stateAction(e) {
    if (!canManage || e.refId === me.employeeRefId) return null;

    if (e.status === 'invited') {
      return button('Revoke invite', async () => {
        const ok = await confirmDialog({
          title: `Revoke the invitation to ${e.email}?`,
          body: ['The code stops working straight away. You can invite them again whenever you like.'],
          confirmText: 'Revoke it',
          cancelText: 'Leave it',
        });
        if (!ok) return;
        try {
          await data.team.revokeInvite(e.refId);
          toast('Withdrawn.');
          void draw();
        } catch (err) { toast(err.message, 'bad'); }
      }, 'quiet');
    }

    return button(e.status === 'disabled' ? 'Enable' : 'Disable', async () => {
      await data.team.setStatus(e.refId, e.status === 'disabled' ? 'active' : 'disabled');
      toast('Updated.');
      void draw();
    }, 'quiet');
  }

  /**
   * Invite by code, to their address.
   *
   * NO PASSWORD FIELD, and its absence is the feature — see the note at the
   * top of this file. What is left is the smallest set of facts somebody can
   * answer about a colleague: who they are, where to reach them, and what
   * they are allowed to do.
   */
  function inviteForm(roles) {
    /*
     * ORDERED NARROWEST FIRST, so the default grants least.
     *
     * Permission count is the only ordering that stays correct when somebody
     * adds a role of their own — sorting by name, or trusting the order the
     * API returned, is how "Owner" ended up preselected on every invitation.
     */
    const byLeastPower = [...roles].sort((a, b) => a.permissions.length - b.permissions.length);
    const narrowest = byLeastPower[0];

    const node = form([
      field('Name', input('name'), 'Optional. Their email stands in until they set one.'),
      field('Email', input('email', { type: 'email', required: true, autocomplete: 'off' }),
        'The code goes here, and only here.'),
      field('Role',
        select('roleRefId', byLeastPower.map((r) => ({
          value: r.refId,
          text: `${r.name} — ${r.permissions.length} ${r.permissions.length === 1 ? 'permission' : 'permissions'}`,
        })), narrowest?.refId),
        'Start with the narrowest that lets them do the job. You can widen it later; '
        + 'everything they do is recorded against their own name either way.'),
      el('div.row', [
        el('button', { type: 'submit', text: 'Send the invitation' }),
        button('Cancel', async () => {
          const ok = await guard.confirmDiscard({
            title: 'Throw this invitation away?',
            body: ['It has not been sent. Nothing reaches them either way.'],
            confirmText: 'Throw it away',
          });
          if (!ok) return;
          inviting = false;
          await draw();
        }, 'quiet'),
      ]),
    ], async (values) => {
      try {
        sent = await data.team.invite(values);
        guard.release();
        inviting = false;
        toast('Invitation sent.');
        void draw();
      } catch (err) { toast(err.message, 'bad'); }
    });

    /* A typed-out colleague and a chosen role, thrown away by Cancel or by
     * a click on the sidebar, with nothing asked. Both go through the same
     * comparison now; an untouched form still cancels in one press. */
    const guard = unsaved(node, { what: 'this invitation' });
    return node;
  }

  /**
   * Which roles one person holds.
   *
   * THE ROLES ARE NAMED WITH WHAT THEY GRANT, not just named. "Agent" tells
   * a reader nothing they did not already assume; "Agent — reply and close,
   * no billing, 6 permissions" is the sentence they came to this screen to
   * find out. The full list is one row down in the Roles table, so this says
   * enough to choose and no more.
   *
   * SELF-EDITING IS ALLOWED, unlike disabling yourself. Handing the business
   * to somebody else and stepping back is a real thing an owner does, and the
   * last-owner rule in the data layer is the backstop that makes it safe to
   * permit — it refuses the one move nobody could undo from here.
   */
  function roleEditor(person, roles) {
    if (!person) return null;
    const chosen = new Set(person.roles || []);

    const boxes = roles.map((r) => {
      const box = el('input', { type: 'checkbox', checked: chosen.has(r.name) });
      box.onchange = () => (box.checked ? chosen.add(r.name) : chosen.delete(r.name));
      const grants = `${r.permissions.length} ${r.permissions.length === 1 ? 'permission' : 'permissions'}`;
      return el('label', { style: 'display:flex;gap:8px;align-items:flex-start;font-weight:400;margin-bottom:8px' }, [
        box,
        el('span', [
          el('span', { text: r.name, style: 'font-weight:500' }),
          el('div', {
            text: r.description ? `${r.description} — ${grants}` : grants,
            style: 'color:var(--ink-faint);font-size:12px',
          }),
        ]),
      ]);
    });

    return card(`What ${person.name} may do`,
      'Holding no role at all is allowed: they can sign in and see nothing. Somebody has to keep '
      + 'the Owner role — the last one cannot give it up, because only we could put it back.',
      [
        el('div.field', boxes),
        el('div.row', [
          button('Save', async () => {
            const wanted = [...chosen];
            try {
              await data.team.setRoles(person.refId, wanted);
              editingRoles = null;
              toast(wanted.length
                ? `${person.name}: ${wanted.join(', ')}.`
                : `${person.name} now holds no role.`);
              void draw();
            } catch (error) {
              toast(error.message || 'That did not save.', 'bad');
            }
          }),
          button('Cancel', () => { editingRoles = null; void draw(); }, 'quiet'),
        ]),
      ]);
  }

  function editRole(role, permissions, roles) {
    const chosen = new Set(role?.permissions || []);
    const boxes = permissions.map((p) => {
      const box = el('input', { type: 'checkbox', checked: chosen.has(p.code) });
      box.onchange = () => (box.checked ? chosen.add(p.code) : chosen.delete(p.code));
      return el('label', { style: 'display:flex;gap:8px;align-items:flex-start;font-weight:400;margin-bottom:6px' }, [
        box,
        el('span', [el('span.mono', p.code), el('div', { text: p.description, style: 'color:var(--ink-faint);font-size:12px' })]),
      ]);
    });

    mount(host, card(role ? `Edit ${role.name}` : 'New role', null, [
      role?.isSystem ? note('warn', 'A built-in role cannot be changed.') : null,
      roleForm(),
    ]));

    /*
     * THE TICK BOXES ARE THE WORK HERE, and they are not named controls —
     * each one writes into `chosen` and nothing else. A guard reading only
     * `[name]` fields would have called a form with seventeen freshly
     * ticked permissions clean, so the set goes in as `extra`, sorted so
     * that ticking a box and unticking it again is not a change.
     */
    function roleForm() {
      const node = form([
        field('Name', input('name', { value: role?.name || '', required: true })),
        field('Description', input('description', { value: role?.description || '' })),
        el('div.field', [el('label', 'Permissions'), ...boxes]),
        el('div.row', [
          el('button', { type: 'submit', text: 'Save' }),
          button('Cancel', async () => {
            const ok = await guard.confirmDiscard({
              title: role ? `Leave ${role.name} as it was?` : 'Throw this role away?',
              body: [role
                ? 'Your changes to this role have not been saved. Leaving now loses them.'
                : 'This role has not been saved. Leaving now loses it.'],
              confirmText: role ? 'Discard them' : 'Throw it away',
            });
            if (!ok) return;
            await draw();
          }, 'quiet'),
        ]),
      ], async (values) => {
        try {
          await data.team.saveRole({ refId: role?.refId, ...values, permissions: [...chosen] });
          guard.release();
          toast('Saved.');
          void draw();
        } catch (err) { toast(err.message, 'bad'); }
      });
      const guard = unsaved(node, {
        extra: () => [...chosen].sort().join(','),
        what: 'this role',
      });
      return node;
    }
  }
});
