/**
 * One business, from our side: its status, what it has been sold, and which AI
 * key answers for it.
 *
 * FEATURES ARE THE COMMERCIAL GATE, roles are the structural one. Turning a
 * feature on here does not give anybody permission to use it — their role still
 * has to carry the code. Saying so on the screen stops the obvious support
 * mistake of enabling a feature and expecting a person to see it.
 */
import { page, param } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, panel, table, badge, time, stamp, count, loading, button, toast, note,
  label, form, field, select, input, confirmDialog, pageState, pager, showingLine,
} from '/shared/ui.js';
import { facts } from '/shared/shell.js';
import { CONFIG } from '/shared/config.js';
import { openableRows, worstFirst, keepingFocus, measured } from './console.js';

/*
 * THE SCREEN IS NAMED FOR WHAT IS ON IT.
 *
 * One file serves the index and one tenant, which is right — the nav entry
 * has to light up for both — but the masthead said "Businesses · Every tenant
 * on the platform" while you were looking at exactly one of them, and the
 * name of the business you had opened appeared only as a 15px card heading
 * halfway down the screen. `param()` is synchronous, so the screen knows
 * which of the two it is before the shell is drawn, even though it does not
 * yet know the name. "A business" is the house form for a detail screen whose
 * subject arrives later — the same answer person.html and moment.html reached.
 */
const one = param('e');

page({
  portal: 'staff',
  title: one ? 'A business' : 'Businesses',
  subtitle: one ? null : 'Every tenant on the platform.',
}, async ({ host, setTitle }) => {
  /* Outside the draw functions because it has to survive a redraw. */
  const view = { status: '' };
  const paging = pageState();

  if (one) await detail(one); else await list();

  async function list() {
    await loading(host, () => data.platform.enterprises({
      cursor: paging.cursor,
      status: view.status || null,
    }), (result) => {
      /*
       * ONE FILTER AXIS, AND IT IS A REAL ONE.
       *
       * `enterprises()` takes a status server-side, so this narrows the
       * query rather than hiding rows the page already holds — which is the
       * difference between a filter and a lie once the list runs past one
       * page. A search box is deliberately absent: there is no term
       * parameter behind it, and a box that searched only the twenty rows in
       * hand would report "nothing found" for a tenant sitting on page two.
       */
      const filter = select('status', [
        { value: '', text: 'All businesses' },
        { value: 'active', text: 'Active' },
        { value: 'suspended', text: 'Suspended' },
      ], view.status);
      filter.id = 'biz-status';
      filter.classList.add('sm');
      filter.addEventListener('change', () => {
        view.status = filter.value;
        paging.cursor = null;
        paging.back = [];
        void list();
      });

      const rows = worstFirst(
        result.items,
        (e) => (e.status === 'suspended' ? 1 : 0),
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      );

      mount(host, [
        el('div.field.narrow', [
          el('label', { for: 'biz-status', text: 'Show' }),
          filter,
        ]),
        card(null, null, [
          openableRows(table(
            [
              { head: 'Name', cell: (e) => e.name },
              { head: 'Slug', cell: (e) => el('span.mono', e.slug) },
              { head: 'Status', class: 'tight', cell: (e) => badge(e.status) },
              { head: 'People', class: 'num', cell: (e) => count(e.employeeCount) },
              { head: 'Channels', class: 'num', cell: (e) => count(e.channelCount) },
              { head: 'Joined', cell: (e) => time(e.createdAt) },
            ],
            rows,
            {
              empty: view.status
                ? `No ${view.status} businesses.`
                : 'No businesses on the platform yet.',
              onRow: (e) => (location.href = `businesses.html?e=${e.refId}`),
            },
          )),
          rows.length
            ? el('p.hint.listshowing', showingLine({
              shown: rows.length,
              start: result.pagination.start,
              matched: result.pagination.matched,
              total: result.pagination.matched,
              unit: 'businesses',
              order: 'anything suspended first',
              whole: 'on the platform',
              hiddenBy: 'the filter above',
            }))
            : null,
          pager(result.pagination, paging, () => list()),
        ].filter(Boolean)),
      ]);
    });
  }

  async function detail(refId) {
    await loading(host, async () => {
      const [enterprise, catalogue, ai, providers] = await Promise.all([
        data.platform.enterprise(refId), data.platform.featureCatalogue(),
        data.platform.aiSettings(refId), data.platform.aiProviders(),
      ]);
      return { enterprise, catalogue, ai, providers };
    }, ({ enterprise, catalogue, ai, providers }) => {
      /* The subject has arrived, so the page can stop calling itself
       * "A business". See the note on the status row below. */
      setTitle(enterprise.name);
      const held = new Set(enterprise.features);
      const chosen = ai.chosen;
      /* The vendor's own spelling, not `label()` on the id — see the AI keys
       * screen, which printed "Openai" the same way. */
      const providerName = (id) => providers.find((p) => p.id === id)?.name || label(id);
      const suspended = enterprise.status !== 'active';

      /* A SECOND PRESS OF THE SAME BUTTON. Every write on this screen ends in
       * a full redraw, so the control that was pressed is a new node by the
       * time the toast appears, and focus has fallen to <body>. The key on
       * the button is what puts it back — see `keepingFocus` in console.js. */
      const again = () => keepingFocus(host, () => detail(refId));

      /*
       * THE TOKEN IS SPENT BY NAVIGATING, and the navigation is to another
       * origin. That is the whole of the security model and not an accident
       * of the dev server: the two portals are two origins, so this console's
       * session is not a session over there and the browser will not hand it
       * across. Staff arrive through a door that can be refused, expired and
       * written down.
       *
       * `location.assign`, not a link with an href: the token does not exist
       * until the reason has been typed and accepted, so there is nothing to
       * put in an href at draw time — and a URL that is a live way into a
       * customer's account has no business sitting in the page's markup
       * waiting to be middle-clicked.
       */
      const reasonBox = input('reason', {
        type: 'text',
        required: true,
        minlength: '8',
        maxlength: '140',
        autocomplete: 'off',
        placeholder: 'Checking the failed Instagram reconnect in ticket 4471',
      });
      const reachForm = form([
        field('Why are you reaching in?', reasonBox,
          'One line. The business reads this in their activity log.'),
        el('div.row', [el('button', { type: 'submit', text: 'Reach into their portal' })]),
      ], async () => {
        const { token } = await data.platform.reachIn({
          enterpriseRefId: refId, reason: reasonBox.value,
        });
        window.location.assign(`${CONFIG.portals.enterprise}/reach.html?t=${encodeURIComponent(token)}`);
      });

      /** Turn a feature on or off, and offer the way back rather than ask first. */
      const setFeature = async (feature, on) => {
        await data.platform.setFeature(refId, feature.key, on);
        /*
         * AN UNDO, NOT A CONFIRMATION.
         *
         * Apple's rule puts a dialog in the uncommon AND irreversible
         * quadrant and this is neither half of it: the reversal is one
         * click, and the person doing it is working down a list of nine. A
         * dialog on each would be nine dismissals to set a tenant up, which
         * is how confirmations stop being read at all — a field experiment
         * measured adherence falling away over three weeks. What the act
         * does need is a way back, because the consequence lands on people
         * who did not choose it: a screen vanishing out of a portal somebody
         * is working in. A toast carrying an action never times out, which
         * is WCAG 2.2.1 and is already handled in `toast()`.
         */
        toast(
          on
            ? `${feature.name} is on for ${enterprise.name}.`
            : `${feature.name} is off for ${enterprise.name}. Their portal loses it now.`,
          on ? 'good' : 'warn',
          {
            action: {
              text: 'Undo',
              onclick: async () => {
                await data.platform.setFeature(refId, feature.key, !on);
                void again();
              },
            },
          },
        );
        void again();
      };

      /*
       * THE ONE ACT ON THIS CONSOLE THAT ASKS FIRST.
       *
       * Suspending is reversible — the button that reverses it takes this
       * one's place — but it is uncommon, and the consequence falls on
       * people who did not choose it: everybody at that business is locked
       * out of their own portal, mid-shift, with no notice from us. So the
       * dialog's job is not to ask "are you sure", it is to say how many
       * people it is about to happen to. Reactivating does not ask, because
       * nothing is lost by it.
       *
       * Both halves answer to the same focus key, so whichever one is on
       * screen after the redraw takes the focus back.
       */
      const statusButton = suspended
        ? button('Reactivate', async () => {
          await data.platform.setEnterpriseStatus(refId, 'active');
          toast(`${enterprise.name} is active again.`);
          void again();
        }, 'quiet')
        : button('Suspend', async () => {
          const people = enterprise.employeeCount;
          const ok = await confirmDialog({
            title: `Suspend ${enterprise.name}?`,
            body: [
              `${count(people)} ${people === 1 ? 'person loses' : 'people lose'} access to their portal `
              + 'the moment this is saved, and nothing tells them why.',
              'Conversations keep arriving. Nobody there can answer them.',
            ],
            confirmText: 'Suspend it',
            cancelText: 'Leave it active',
          });
          if (!ok) return;
          await data.platform.setEnterpriseStatus(refId, 'suspended');
          toast(`${enterprise.name} is suspended.`, 'warn');
          void again();
        }, 'quiet.danger');
      statusButton.dataset.focus = 'status';

      mount(host, [
        /* A LINK, SIZED LIKE A CONTROL. It was a bare <a> measuring 28x17,
         * which fails WCAG 2.5.8's 24px minimum; the "link inside a
         * sentence" exception does not cover a navigation control standing
         * on a line of its own. */
        el('p.backlink', el('a.actbtn.quiet.sm', { href: 'businesses.html' }, '\u2190 All businesses')),

        /*
         * THE NAME OF THE THING IS THE BIGGEST WORD ON THE SCREEN, AND IT
         * IS IN THE MASTHEAD NOW.
         *
         * It was a 15px card heading first, then a 17px panel heading under
         * a 24px masthead reading "A business". Both were working around the
         * same thing: `page()` is called before the fetch, so the heading on
         * a detail screen was whatever could be known without the subject.
         * `setTitle` fixes that properly — the heading, the browser history
         * and a bookmark all say which business — so the name goes where
         * a page's name goes and the row below it is what is left: the one
         * fact that changes what the page means, and the one control that
         * changes that fact.
         *
         * No heading on that row at all. The person page reached the same
         * shape: once the masthead carries the name, a second heading
         * repeating it 60px lower is the page saying it twice.
         */
        el('div.row.statusrow', [badge(enterprise.status), statusButton]),
        measured(card(null, null, facts([
          ['Reference', el('span.mono', enterprise.refId)],
          ['Slug', el('span.mono', enterprise.slug)],
          ['People', count(enterprise.employeeCount)],
          ['Channels', count(enterprise.channelCount)],
          ['Joined', stamp(enterprise.createdAt)],
        ]))),

        /*
         * ══════════════════════════════════════════════════════════════════
         *  THE FRONT DOOR INTO THEIR PORTAL.
         * ══════════════════════════════════════════════════════════════════
         *
         * It did not exist. `F.ME.staffInEnterprise` — the platform actor
         * inside a business's portal — has been in the fixtures the whole
         * time, `shell.js` has a line of chrome for it ("platform staff ·
         * reaching in"), `auth.switchEnterprise` has been implemented and
         * called by nothing, and `shared/reading.js` gates the staff-only
         * reading band on `actorKind === 'staff'`. Four pieces of a feature
         * with no way in, so the band that band exists for was visible to
         * nobody and its own probe had to forge a session to test it.
         *
         * WHY IT IS A FORM AND NOT A BUTTON WITH A DIALOG BEHIND IT. The
         * reason is not a confirmation step — it is the record. Everything
         * behind this door is somebody's customers writing to them, and
         * "Wouch support opened your account" with nothing after it is
         * indistinguishable, to the business reading their own log, from
         * somebody having a browse. Asking for the reason first, in the
         * open, on the screen, makes the reach-in a thing somebody has to
         * be willing to write down before they do it rather than a thing
         * they explain afterwards.
         *
         * THE WARNING IS IN THEIR TERMS, NOT OURS. Not "elevated access":
         * their conversations, their customers' messages. The person
         * pressing this should be reading what the business would read.
         */
        panel('Reach into their portal', {
          hint: 'Open their portal as Wouch staff, to see what they see.',
        }, card(null, null, [
          note('warn', `Everything in ${enterprise.name}'s portal is their customers writing `
            + 'to them — complaints, addresses, order numbers. You will see all of it.'),
          el('p.hint', [
            'They will see this in their own activity log: your name, the time, and what you '
            + 'write below. ',
            el('strong', 'Write it for them to read.'),
          ]),
          reachForm,
        ])),

        panel('What they have been sold', {
          hint: 'The commercial gate. A role still has to carry the permission code before anyone can use it.',
          note: `${count(held.size)} of ${count(catalogue.length)} on`,
        }, card(null, null, table(
          [
            /*
             * THE DESCRIPTION IS THE ROW'S SECOND LINE, NOT A SECOND COLUMN.
             *
             * It had a column of its own, which in a full-width table gave it
             * 740px to wrap nine words in and left six hundred pixels of
             * nothing between a feature and its state. Stacked, the sentence
             * sits under the name it belongs to, every row is the same two
             * lines tall, and the state and its control come back within a
             * glance of each other.
             */
            {
              head: 'Feature',
              cell: (f) => el('div.stack.tight', [
                el('span', f.name),
                el('span.hint', f.description),
              ]),
            },
            /*
             * NOT "ENABLED" AND "DISABLED".
             *
             * Both words are in `badge()`'s own tone table — "enabled" is a
             * good, "disabled" is a bad — so a tenant on the starter plan got
             * five red chips down this column saying nothing was wrong. Red
             * is for something failing; a feature nobody bought is not a
             * failure, and on a card headed "what they have been sold" the
             * honest words are the commercial ones. Only the held half
             * carries a tone now, and the word settles it either way.
             */
            {
              head: 'State',
              class: 'tight',
              cell: (f) => (held.has(f.key) ? badge('included', 'good') : badge('not included')),
            },
            {
              head: '',
              class: 'tight',
              cell: (f) => {
                const toggle = button(
                  held.has(f.key) ? 'Turn off' : 'Turn on',
                  () => setFeature(f, !held.has(f.key)),
                  'quiet',
                );
                /* The name this control is found again by after the redraw
                 * it causes. Keyed on the feature, not the label, because
                 * the label is the thing that changes. */
                toggle.dataset.focus = `feature:${f.key}`;
                return el('div.row', toggle);
              },
            },
          ],
          /* What they have is what somebody came to check; what they could
           * have is the second question. Same rule as every other list here. */
          worstFirst(catalogue, (f) => (held.has(f.key) ? 1 : 0)),
        ))),

        panel('Which AI answers for them', {
          hint: 'Assigned from here. The business can also choose, within the keys we make available.',
        }, card(null, null, [
          chosen?.chosenKeyUnavailable
            ? note('bad', 'Their chosen key is not usable. They have been silently running on the platform default — the only symptom is our bill, not theirs.')
            : null,
          facts([
            /* `.hint` rather than an inline `color:` — the class already
             * owns "this value is a default nobody chose", and a hand-set
             * colour in a screen file is one more place the ink tokens have
             * to be remembered. */
            ['Key', chosen ? `${chosen.credentialName}` : el('span.hint', 'Platform default')],
            ['Provider', chosen ? providerName(chosen.provider) : '\u2014'],
            ['Model', chosen?.effectiveModel ? el('span.mono', chosen.effectiveModel) : 'The key default'],
            chosen ? ['Last changed', `${stamp(chosen.updatedAt)} by ${chosen.updatedBy}`] : null,
          ]),
          form([
            field('Key', select('credentialRefId',
              [{ value: '', text: 'Platform default' },
                ...ai.options.map((o) => ({ value: o.refId, text: `${o.name} · ${providerName(o.provider)} · …${o.hint}${o.status === 'active' ? '' : ' (disabled)'}` }))],
              chosen?.credentialRefId || ''),
            /* A disabled key stays in the list because staff need to see
             * that it exists; what was missing was the sentence saying one
             * cannot be assigned, so the only way to find out was to press
             * Assign and read the error that came back. */
            'Staff see the key hint and its state; the business sees only a name and a provider. A disabled key cannot be assigned — enable it on AI keys first.'),
            field('Model override', input('model', { value: chosen?.model || '' }), 'Blank uses the key default. A model name belongs to one provider — changing provider clears it.'),
            el('button', { type: 'submit', text: 'Assign' }),
          ], async (values) => {
            try {
              await data.platform.assignAiSettings(refId, {
                credentialRefId: values.credentialRefId || null,
                model: values.model || null,
              });
              toast('Assigned.');
              void again();
            } catch (err) { toast(err.message, 'bad'); }
          }),
        ].filter(Boolean))),
      ]);
    });
  }
});
