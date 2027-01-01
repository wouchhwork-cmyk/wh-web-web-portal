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
  confirmDialog, blockWhen,
} from '/shared/ui.js';
import { unsaved } from '/shared/unsaved.js';

/*
 * ──────────────────────────────────────────────────────────────────────────
 * WHAT A BLOCKED CONTROL ON THIS SCREEN SAYS, written once each.
 *
 * Three different blockers, three different sentences, and each one names
 * the move rather than the fault — "ask an owner for it" is something a
 * person can go and do; "you do not have permission" is a description of
 * their own account handed back to them.
 *
 * The permission names are the ones the Permissions screen prints, so the
 * sentence can be repeated to an owner verbatim and the owner can find the
 * tick box without translating anything.
 */
const NEEDS_TEAM = 'Inviting colleagues and turning their access on or off needs '
  + 'the team permission. Ask an owner to add it to one of your roles.';
const NEEDS_ROLES = 'Creating and changing roles needs the roles permission. '
  + 'Ask an owner to add it to one of your roles.';
/*
 * NOT A PERMISSION — A RULE, and the difference is the whole reason this
 * sentence exists. Somebody with every permission in the product still
 * cannot do this, so "ask for the permission" would be false and the
 * absence of the button on one row of four was simply unexplained.
 */
const NOT_YOURSELF = 'Ask another owner to do this. Nobody can turn off their own '
  + 'access, which is what stops the last owner locking everybody out.';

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
  /* The unsaved-work guard belonging to that editor, if one is open — see
   * `leaveRoles`. It lives out here because the controls that can close the
   * editor are in the table ABOVE it, not inside it. */
  let openRoles = null;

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
      /* The old editor's node is about to leave the document, and a guard
       * over a node nobody can see reports clean anyway — but holding the
       * reference would let a later Cancel ask about a form that no longer
       * exists. `roleEditor` puts the new one back as it builds. */
      openRoles = null;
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
              { head: 'State', class: 'tight', cell: (e) => badge(e.status) },
              { head: 'Last active', cell: (e) => time(e.lastActiveAt) },
              /*
               * An invitation that was never taken up is WITHDRAWN, not
               * disabled: there is no account to disable yet, and "Disable"
               * against a pending invite reads as though one exists.
               *
               * NO COLUMN AT ALL when the reader can do nothing to any row.
               * It used to be an unlabelled column of em dashes, four rows
               * deep, which reads as data that failed to arrive rather than
               * as an action nobody here may take. The note under the table
               * says which of the two it is.
               */
              /*
               * `tight` SO THE COLUMN TAKES ITS CONTENT AND NOTHING MORE.
               * The rule is `td.tight` in display.css, whose comment names
               * this exact bug — and it had thirteen call sites in the staff
               * console and none in this half of the product, so every
               * unlabelled action column here was taking an equal share of
               * the table and squeezing the columns people actually read.
               */
              canManage || canManageRoles ? { head: '', class: 'tight', cell: (e) => rowActions(e) } : null,
            ].filter(Boolean),
            people.items,
            { empty: 'Nobody here yet.' },
          ),
          canManage || canManageRoles ? null : note('info', NEEDS_TEAM),
          /* The invite button belongs UNDER THE LIST IT ADDS TO, the way
           * "New role" sits under the roles. On its own below both cards it
           * was a control with no owner — a button floating on the page
           * background, which is the one place in the product nothing else
           * sits.
           *
           * SHOWN EVEN WHEN IT CANNOT BE PRESSED, blocked rather than
           * absent (I0.11). Somebody who cannot invite still needs to learn
           * that inviting is a thing this product does and what to ask for
           * — which is exactly what a missing button cannot tell them. */
          inviting ? null : blockWhen(
            button('Invite someone', () => { inviting = true; void draw(); }),
            canManage ? null : NEEDS_TEAM,
          ),
        ].filter(Boolean)),

        editingRoles
          ? roleEditor(people.items.find((e) => e.refId === editingRoles), roles)
          : null,

        card('Roles', 'A role is a set of permission codes. Nothing else grants anything.', [
          table(
            [
              { head: 'Role', cell: (r) => r.name },
              { head: 'Description', cell: (r) => r.description || '—' },
              /* A two-digit count does not need a fifth of the table to be
                 right-aligned in. `num` keeps the digits stacked; `tight`
                 stops the column growing with the window. */
              { head: 'People', class: 'num tight', cell: (r) => String(r.employeeCount) },
              { head: 'Permissions', class: 'num tight', cell: (r) => String(r.permissions.length) },
              /*
               * A built-in role has no Edit to block: there is nothing to
               * ask an owner for, because nobody can change it. The badge
               * IS the answer, so it stays.
               *
               * AND THIS COLUMN KEEPS ITS BLOCKED BUTTONS WHERE THE PEOPLE
               * TABLE DROPS THE COLUMN, which is a difference on purpose.
               * The People table's last column is nothing but actions, so
               * with none to offer there is no column. This one also holds
               * the "built in" badge, which every reader needs whatever
               * they may do — the column exists either way, so the honest
               * thing is to fill it consistently rather than leave Owner's
               * badge sitting over two empty cells.
               */
              { head: '', class: 'tight', cell: (r) => (r.isSystem
                ? badge('built in')
                : named(blockWhen(
                    button('Edit role', () => editRole(r, permissions, roles), 'quiet'),
                    canManageRoles ? null : NEEDS_ROLES,
                  ), `Edit role ${r.name}`)) },
            ],
            roles,
          ),
          /* Quiet, not solid. Two black buttons on one screen is two
           * first choices; inviting a person is the thing people come to
           * this screen to do, and a new role is the thing they do once. */
          blockWhen(
            button('New role', () => editRole(null, permissions, roles), 'quiet'),
            canManageRoles ? null : NEEDS_ROLES,
          ),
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
      /* "Roles" was a noun with no verb on it, so the row offered a word
       * that could equally have meant "show me them" or "change them".
       * Both of our sources on row controls say the same thing — a label is
       * a verb and its noun — and the cost here is one word. */
      canManageRoles
        ? named(button(editingRoles === e.refId ? 'Close' : 'Change roles', async () => {
            /* Both directions go past the guard: closing the open editor
             * and swapping it for somebody else's both throw away whatever
             * is ticked in it. */
            if (!(await leaveRoles())) return;
            editingRoles = editingRoles === e.refId ? null : e.refId;
            await draw();
          }, 'quiet'), editingRoles === e.refId ? `Close ${e.name}` : `Change roles for ${e.name}`)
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
   *
   * ────────────────────────────────────────────────────────────────────────
   * YOUR OWN ROW USED TO BE THE ONE WITH SOMETHING MISSING FROM IT.
   *
   * Three rows carried Disable and the fourth — yours — carried nothing, and
   * nothing is not an answer. The reader is left with a gap where a control
   * is on every other line and no way to find out whether that is a bug, a
   * permission, or a rule; the most natural reading is that the screen
   * failed to draw it.
   *
   * It is in fact a rule, and a good one, so the row says so: the button is
   * there, de-emphasised but focusable and hoverable, and pressing it
   * explains that nobody turns off their own access and who to ask instead.
   * `blockWhen` rather than `disabled` for the ordinary reason (I0.11) and
   * for one specific to a table — a disabled control in a row is skipped by
   * the keyboard entirely, so a keyboard operator walking the row never
   * discovers there was anything there to explain.
   * ────────────────────────────────────────────────────────────────────────
   */
  function stateAction(e) {
    /* No permission at all: the column itself is gone and the card carries
     * one sentence instead of one blocked button per row. */
    if (!canManage) return null;

    if (e.status === 'invited') {
      return named(button('Revoke invite', async () => {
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
      }, 'quiet'), `Revoke invite to ${e.email}`);
    }

    /*
     * ────────────────────────────────────────────────────────────────────
     * AND THE HEAVIER OF THE TWO WAS THE ONE WITHOUT A QUESTION.
     *
     * Revoking an invitation — a code that has not been used, for somebody
     * who has never signed in — asked first. Disabling a colleague, which
     * takes a working person's access away mid-shift, was one press and a
     * toast reading "Updated." The two were the wrong way round.
     *
     * ONLY THE OFF DIRECTION ASKS. Enable gives access back and is the
     * undo for this very button; putting a dialog in front of it would
     * teach people to clear dialogs, which is how the one that matters
     * gets cleared too.
     *
     * The body says the thing the screen cannot show: their queue does not
     * move. `team.workload` counts open conversations by who they are
     * assigned to and does not ask whether that person can still sign in,
     * so a disabled colleague's pile sits exactly where it was, waiting,
     * under a name that cannot answer it.
     *
     * And it is wrapped now, which the revoke beside it always was. A
     * failed call used to reject into nothing: no toast, no error, and the
     * row redrawing unchanged — which reads as "the button does not work".
     * ────────────────────────────────────────────────────────────────────
     */
    const off = e.status !== 'disabled';
    const verb = off ? 'Disable' : 'Enable';
    return named(blockWhen(button(verb, async () => {
      if (off) {
        const ok = await confirmDialog({
          title: `Disable ${e.name}?`,
          body: [
            'They keep their account and lose their way in. Nothing they have '
            + 'already done is touched — their name stays on every reply, note '
            + 'and handover in the trail.',
            'Anything assigned to them stays assigned. Move it on Workload if '
            + 'somebody else needs to pick it up.',
            'You can turn it back on from this row whenever you like.',
          ],
          confirmText: 'Disable them',
          cancelText: 'Leave it',
        });
        if (!ok) return;
      }
      try {
        await data.team.setStatus(e.refId, off ? 'disabled' : 'active');
        toast(off ? `${e.name} can no longer sign in.` : `${e.name} is back on.`);
        void draw();
      } catch (err) { toast(err.message, 'bad'); }
    }, 'quiet'), e.refId === me.employeeRefId ? NOT_YOURSELF : null), `${verb} ${e.name}`);
  }

  /**
   * The accessible name a row control needs and its own word cannot give it.
   *
   * "Disable" is unambiguous to somebody looking at the row it sits in and
   * useless to somebody hearing a list of four — four buttons called
   * Disable, in a product where the wrong one costs a colleague their
   * access. The visible word stays the first part of the spoken one, which
   * is what keeps voice control working: "click Disable" still matches.
   */
  function named(node, accessibleName) {
    node.setAttribute('aria-label', accessibleName);
    return node;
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
      return el('label.inline.top', [
        box,
        el('span', [
          el('span.tickname', { text: r.name }),
          el('span.hint.under', {
            text: r.description ? `${r.description} — ${grants}` : grants,
          }),
        ]),
      ]);
    });

    const save = button('Save', async () => {
      const wanted = [...chosen];
      try {
        await data.team.setRoles(person.refId, wanted);
        /* Released rather than left to lapse, the way the role form and the
         * invite form do it: what was on screen is stored now, so the
         * `beforeunload` listener goes at once instead of on the next
         * navigation it happens to see. */
        guard.release();
        openRoles = null;
        editingRoles = null;
        toast(wanted.length
          ? `${person.name}: ${wanted.join(', ')}.`
          : `${person.name} now holds no role.`);
        void draw();
      } catch (error) {
        toast(error.message || 'That did not save.', 'bad');
      }
    });

    const node = card(`What ${person.name} may do`,
      'Holding no role at all is allowed: they can sign in and see nothing. Somebody has to keep '
      + 'the Owner role — the last one cannot give it up, because only we could put it back.',
      [
        /*
         * `.stack`, NOT `.field`.
         *
         * These are not form labels; they are the things you are choosing
         * between. `.field > label` sets 13px, medium, `--ink-soft` — right
         * above a text box and wrong here, where it left "Owner", "Agent"
         * and "Analyst" weaker in the editor than the same three names read
         * in the Roles table directly below it. Every row was writing
         * `font-weight:400` by hand to claw part of it back.
         *
         * `.field` also stacks with a 6px gap, on top of which each row
         * carried `margin-bottom:8px` — two rhythms, 14px between rows and
         * 8px of nothing trailing the last one before Save. The twin editor
         * one function down already sheds both, and says so in a comment;
         * this one never got the change.
         */
        el('div.stack', boxes),
        el('div.row', [
          save,
          button('Cancel', async () => {
            if (!(await leaveRoles())) return;
            editingRoles = null;
            await draw();
          }, 'quiet'),
        ]),
      ]);

    /*
     * ────────────────────────────────────────────────────────────────────
     * THE ONE EDITOR ON THIS SCREEN THAT WAS NOT GUARDED, AND THE SAVE
     * THAT RECORDED A CHANGE NOBODY MADE.
     *
     * Its twin one function down — the role form — has had an `unsaved`
     * guard since the day the tick boxes went in, with the same `extra`
     * hook, because the ticks are not `[name]` controls and a guard reading
     * only named fields would call a freshly-reticked form clean. This one
     * never got it, so three ticks and a press of Cancel went silently, and
     * so did three ticks and a click on Inbox.
     *
     * And pressing Save on an untouched editor called `setRoles` with the
     * roles it already had, said "Alex Mehta: Owner." and put
     * "Changed what somebody may do · Alex Mehta" in the activity log. That
     * is a record of something that did not happen, on the screen that
     * decides what people may do — the same fault the business settings
     * Save was fixed for, with the same fix: `blockWhen`, so the button is
     * still focusable, still hoverable, and says what to do instead of
     * going grey and refusing to explain itself.
     *
     * THE GUARD IS ALSO REACHABLE FROM OUTSIDE THE EDITOR, which is why it
     * is parked in `openRoles`. Cancel is not the only way out: the row's
     * own button turns into Close, and Change roles on anybody else swaps
     * the editor for theirs. Two controls two inches apart, one asking and
     * one not, would be worse than neither asking.
     * ────────────────────────────────────────────────────────────────────
     */
    const guard = unsaved(node, {
      extra: () => [...chosen].sort().join(','),
      what: `what ${person.name} may do`,
    });
    openRoles = guard;
    guard.watch((dirty) => {
      blockWhen(save, dirty ? null : `Tick or untick a role for ${person.name}, and then save.`);
    });
    return node;
  }

  /**
   * Leave the open role editor, asking first if there is anything to lose.
   * Resolves false when the person decided to keep editing.
   */
  async function leaveRoles() {
    if (!openRoles) return true;
    const ok = await openRoles.confirmDiscard({
      title: 'Leave these roles as they were?',
      body: ['The boxes you ticked have not been saved. Leaving now loses them, and nothing changes for them.'],
      confirmText: 'Discard them',
    });
    if (ok) openRoles = null;
    return ok;
  }

  function editRole(role, permissions, roles) {
    const chosen = new Set(role?.permissions || []);
    const boxes = permissions.map((p) => {
      const box = el('input', { type: 'checkbox', checked: chosen.has(p.code) });
      box.onchange = () => (box.checked ? chosen.add(p.code) : chosen.delete(p.code));
      /* The bottom margin went with the grid below: the gap is the grid's
       * job now, and a margin on top of it is a second rhythm fighting the
       * first — which is what made the last row sit further from the Save
       * button than the rows sit from each other. */
      return el('label.inline.top', [
        box,
        el('span', [
          el('span.mono.tickname', p.code),
          el('span.hint.under', { text: p.description }),
        ]),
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
        /*
         * SEVENTEEN TICK BOXES IN ONE COLUMN, IN A CARD WITH ROOM FOR TWO.
         *
         * A field is capped at `--field-prose-w` because a field is one
         * answer, and this one was inheriting that cap: seventeen rows of a
         * code and a sentence, seven hundred pixels tall, inside a card over
         * a thousand pixels wide with nothing in the right half of it. The
         * reader scrolls past the Save button to find out what else a role
         * can grant.
         *
         * `.wide` is the existing, deliberate opt-out of the field cap, and
         * `.grid.cols-2` flows ROW-WISE — so the reading order, the DOM
         * order and the tab order are the same order, which a CSS `columns`
         * layout would have broken while looking identical. It collapses
         * back to one column at 860px on its own.
         */
        el('div.field.wide', [
          el('label', 'Permissions'),
          el('div.grid.cols-2', { style: 'gap: var(--space-5) var(--space-11)' }, boxes),
        ]),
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
