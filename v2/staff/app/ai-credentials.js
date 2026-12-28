/**
 * The platform's AI keys.
 *
 * A CONSOLE THAT CAN DISPLAY A KEY IS A CONSOLE THAT LEAKS ONE — through a
 * screenshot, a cache, a support call over somebody's shoulder. Nothing here
 * ever renders a secret: a key goes in once and comes back only as its last
 * four characters.
 *
 * ROTATION IS AN UPDATE IN PLACE, never delete-then-create. Businesses point at
 * a credential by id; replacing the row would move every one of them back to
 * the platform default the moment the old one went away, and nothing would say
 * so. `inUseBy` is the column that makes that consequence visible before the
 * click.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, panel, table, badge, label, time, count, loading, button, form,
  field, input, select, toast, note, confirmDialog,
} from '/shared/ui.js';
import { worstFirst, keepingFocus } from './console.js';

page({ portal: 'staff', title: 'AI keys', subtitle: 'The provider credentials businesses can be assigned.' }, async ({ host }) => {
  /* A press that redraws this screen destroys the button that was pressed.
   * `keepingFocus` finds it again by name; see console.js. */
  const again = (open) => keepingFocus(host, () => draw(open));

  await draw();

  async function draw(open) {
    await loading(host, async () => {
      const [credentials, providers] = await Promise.all([
        data.platform.credentials(), data.platform.aiProviders(),
      ]);
      return { credentials, providers };
    }, ({ credentials, providers }) => {
      /* The vendor's own spelling. `badge(c.provider)` title-cased the id and
       * printed "Openai" on every OpenAI row — the name is in the data and
       * was simply not being read. */
      const providerName = (id) => providers.find((p) => p.id === id)?.name || label(id);

      /*
       * THE DANGEROUS ROW FIRST, which here is a key that is switched off
       * and still has businesses pointing at it: every one of them is
       * silently answering on the platform default, and the only symptom is
       * our bill. Same rule as Rate limits and Model health.
       */
      const rows = worstFirst(
        credentials,
        (c) => (c.status !== 'active' && c.inUseBy > 0 ? 2 : c.status !== 'active' ? 1 : 0),
        (a, b) => b.inUseBy - a.inUseBy,
      );
      const stranded = rows.filter((c) => c.status !== 'active' && c.inUseBy > 0);

      const add = button('Add a key', () => void again({ kind: 'create' }), 'quiet.sm');
      add.dataset.focus = 'add';

      mount(host, [
        /*
         * ONE SLAB, NOT TWO, AND THE LIVE ONE FIRST.
         *
         * The write-only rule used to be a `note('info')` at the top of the
         * screen: a permanent purple bar carrying a sentence that is true
         * every day and urgent on none of them. It is an explanation of what
         * this section is, which is what a panel's hint is for — so it moved
         * there, and the one slab left above the table is the one that is
         * only there when something is actually wrong.
         */
        stranded.length
          ? note('bad', `${count(stranded.length)} ${stranded.length === 1 ? 'key is' : 'keys are'} `
            + 'switched off with businesses still assigned to them. Those businesses are answering '
            + 'on the platform default and nothing has told them so.')
          : null,

        panel('Keys', {
          hint: 'A key is write-only. Once saved it can be rotated or disabled, never read back.',
          note: `${count(rows.length)} ${rows.length === 1 ? 'key' : 'keys'}`,
          action: add,
        }, card(null, null, table(
          [
            { head: 'Name', cell: (c) => c.name },
            /*
             * THE PROVIDER IS NOT AN ACCENT.
             *
             * This was `badge(name, 'info')`, which paints the accent — on
             * this portal, purple — once per row. Three purple chips in a
             * column is the accent spent on a category, which is what I0.7
             * exists to stop and what makes the one accented thing that
             * matters on a screen stop reading as special. A provider name
             * is a plain fact; the neutral chip says it.
             */
            { head: 'Provider', class: 'tight', cell: (c) => badge(providerName(c.provider)) },
            { head: 'Default model', cell: (c) => (c.model ? el('span.mono', c.model) : el('span.hint', 'provider default')) },
            { head: 'Key', class: 'tight', cell: (c) => el('span.mono', `…${c.hint}`) },
            { head: 'State', class: 'tight', cell: (c) => badge(c.status) },
            /* Not decoration: it is the blast radius of disabling this row. */
            { head: 'Businesses', class: 'num', cell: (c) => count(c.inUseBy) },
            { head: 'Added', cell: (c) => time(c.createdAt) },
            {
              head: '',
              class: 'tight',
              cell: (c) => {
                const rotate = button('Rotate', () => void again({ kind: 'rotate', credential: c }), 'quiet');
                rotate.dataset.focus = `rotate:${c.refId}`;
                const flip = button(c.status === 'active' ? 'Disable' : 'Enable', async () => {
                  if (c.status === 'active' && c.inUseBy > 0) {
                    const ok = await confirmDialog({
                      title: `Disable ${c.name}?`,
                      body: [
                        `${count(c.inUseBy)} ${c.inUseBy === 1 ? 'business is' : 'businesses are'} answering on this key.`,
                        'They move to the platform default immediately, and nothing tells them — their assistant keeps replying on a key they did not choose.',
                      ],
                      confirmText: 'Disable it',
                      cancelText: 'Leave it active',
                    });
                    if (!ok) return;
                  }
                  await data.platform.updateCredential(c.refId, { status: c.status === 'active' ? 'disabled' : 'active' });
                  toast(c.status === 'active' ? `${c.name} is off.` : `${c.name} is on.`);
                  void again();
                }, c.status === 'active' ? 'quiet.danger' : 'quiet');
                flip.dataset.focus = `flip:${c.refId}`;
                return el('div.row', [rotate, flip]);
              },
            },
          ],
          rows,
          { empty: 'No keys yet. Add one before any business can be assigned a model.' },
        ))),

        open?.kind === 'create'
          ? card('Add a key', 'The secret is encrypted on arrival and never returned.', form([
            field('Name', input('name', { required: true }), 'How staff will recognise it. Must be unique.'),
            field('Provider', select('provider', providers.map((p) => ({ value: p.id, text: p.name })))),
            field('Default model', input('model'), 'Optional. A business can override it.'),
            field('API key', input('secret', { type: 'password', required: true, autocomplete: 'off' })),
            el('div.row', [el('button', { type: 'submit', text: 'Save' }), button('Cancel', () => void again(), 'quiet')]),
          ], async (values) => {
            try { await data.platform.createCredential(values); toast(`${values.name} is saved.`); void again(); }
            catch (err) { toast(err.message, 'bad'); }
          }))
          : null,

        open?.kind === 'rotate'
          ? card(`Rotate ${open.credential.name}`,
            'In place, keeping the same reference. '
            + (open.credential.inUseBy === 1
              ? 'The one business using it keeps working.'
              : `All ${count(open.credential.inUseBy)} businesses using it keep working.`),
            form([
              field('New API key', input('secret', { type: 'password', required: true, autocomplete: 'off' })),
              el('div.row', [el('button', { type: 'submit', text: 'Rotate' }), button('Cancel', () => void again(), 'quiet')]),
            ], async (values) => {
              try { await data.platform.rotateCredential(open.credential.refId, values); toast(`${open.credential.name} is rotated.`); void again(); }
              catch (err) { toast(err.message, 'bad'); }
            }))
          : null,
      ].filter(Boolean));

      /*
       * A FORM THAT OPENS AND DOES NOT TAKE THE FOCUS IS A FORM SOMEBODY
       * HAS TO GO AND FIND.
       *
       * Pressing "Add a key" or "Rotate" redraws the whole screen and mounts
       * a form at the bottom of it. Without this the focus is on <body>, the
       * new form is below the fold on a short window, and the only way into
       * it from a keyboard is to Tab through the entire table first. The
       * form's first control is where the person was going, so that is where
       * the focus goes — and it overrides `keepingFocus`'s restore on
       * purpose, because the trigger is no longer the right place to be.
       */
      if (open) {
        const first = host.querySelector('.card form input, .card form select');
        if (first) setTimeout(() => first.focus(), 0);
      }
    });
  }
});
