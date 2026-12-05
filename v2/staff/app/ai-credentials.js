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
  el, mount, card, table, badge, time, loading, button, form, field, input, select, toast, note, confirmDialog,
} from '/shared/ui.js';

page({ portal: 'staff', title: 'AI keys', subtitle: 'The provider credentials businesses can be assigned.' }, async ({ host }) => {
  await draw();

  async function draw(panel) {
    await loading(host, async () => {
      const [credentials, settings] = await Promise.all([
        data.platform.credentials(), data.platform.aiSettings('ent-0001-aaaa'),
      ]);
      return { credentials, providers: settings.providers };
    }, ({ credentials, providers }) => {
      mount(host, [
        note('warn', 'A key is write-only. Once saved it can be rotated or disabled, never read back.'),
        card('Keys', null, [
          table(
            [
              { head: 'Name', cell: (c) => c.name },
              { head: 'Provider', cell: (c) => badge(c.provider, 'info') },
              { head: 'Default model', cell: (c) => (c.model ? el('span.mono', c.model) : el('span', { text: 'provider default', style: 'color:var(--ink-faint)' })) },
              { head: 'Key', cell: (c) => el('span.mono', `…${c.hint}`) },
              { head: 'State', cell: (c) => badge(c.status) },
              /* Not decoration: it is the blast radius of disabling this row. */
              { head: 'Businesses', class: 'num', cell: (c) => String(c.inUseBy) },
              { head: 'Added', cell: (c) => time(c.createdAt) },
              {
                head: '',
                cell: (c) => el('div.row', [
                  button('Rotate', () => draw({ kind: 'rotate', credential: c }), 'quiet'),
                  button(c.status === 'active' ? 'Disable' : 'Enable', async () => {
                    if (c.status === 'active' && c.inUseBy > 0) {
                      const ok = await confirmDialog({
                        title: `Disable ${c.name}?`,
                        body: [
                          `${c.inUseBy} ${c.inUseBy === 1 ? 'business is' : 'businesses are'} answering on this key.`,
                          'They move to the platform default immediately, and nothing tells them — their assistant keeps replying on a key they did not choose.',
                        ],
                        confirmText: 'Disable it',
                        cancelText: 'Leave it active',
                      });
                      if (!ok) return;
                    }
                    await data.platform.updateCredential(c.refId, { status: c.status === 'active' ? 'disabled' : 'active' });
                    toast('Updated.');
                    void draw();
                  }, c.status === 'active' ? 'danger' : 'quiet'),
                ]),
              },
            ],
            credentials,
            { empty: 'No keys yet.' },
          ),
          button('Add a key', () => draw({ kind: 'create' })),
        ]),

        panel?.kind === 'create'
          ? card('Add a key', 'The secret is encrypted on arrival and never returned.', form([
              field('Name', input('name', { required: true }), 'How staff will recognise it. Must be unique.'),
              field('Provider', select('provider', providers.map((p) => ({ value: p.id, text: p.name })))),
              field('Default model', input('model'), 'Optional. A business can override it.'),
              field('API key', input('secret', { type: 'password', required: true, autocomplete: 'off' })),
              el('div.row', [el('button', { type: 'submit', text: 'Save' }), button('Cancel', () => draw(), 'quiet')]),
            ], async (values) => {
              try { await data.platform.createCredential(values); toast('Saved.'); void draw(); }
              catch (err) { toast(err.message, 'bad'); }
            }))
          : null,

        panel?.kind === 'rotate'
          ? card(`Rotate ${panel.credential.name}`,
              `In place, keeping the same reference. The ${panel.credential.inUseBy} business(es) using it keep working.`,
              form([
                field('New API key', input('secret', { type: 'password', required: true, autocomplete: 'off' })),
                el('div.row', [el('button', { type: 'submit', text: 'Rotate' }), button('Cancel', () => draw(), 'quiet')]),
              ], async (values) => {
                try { await data.platform.rotateCredential(panel.credential.refId, values); toast('Rotated.'); void draw(); }
                catch (err) { toast(err.message, 'bad'); }
              }))
          : null,
      ]);
    });
  }
});
