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
  el, mount, card, table, badge, time, stamp, loading, button, toast, note, label, form, field, select, input,
} from '/shared/ui.js';
import { facts } from '/shared/shell.js';

page({ portal: 'staff', title: 'Businesses', subtitle: 'Every tenant on the platform.' }, async ({ host }) => {
  const selected = param('e');
  if (selected) await detail(selected); else await list();

  async function list() {
    await loading(host, () => data.platform.enterprises({}), (result) => {
      mount(host, card(null, null, table(
        [
          { head: 'Name', cell: (e) => e.name },
          { head: 'Slug', cell: (e) => el('span.mono', e.slug) },
          { head: 'Status', class: 'tight', cell: (e) => badge(e.status) },
          { head: 'People', class: 'num', cell: (e) => String(e.employeeCount) },
          { head: 'Channels', class: 'num', cell: (e) => String(e.channelCount) },
          { head: 'Joined', cell: (e) => time(e.createdAt) },
        ],
        result.items,
        { onRow: (e) => (location.href = `businesses.html?e=${e.refId}`) },
      )));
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
      const held = new Set(enterprise.features);
      const chosen = ai.chosen;
      /* The vendor's own spelling, not `label()` on the id — see the AI keys
       * screen, which printed "Openai" the same way. */
      const providerName = (id) => providers.find((p) => p.id === id)?.name || label(id);

      mount(host, [
        el('p', [el('a', { href: 'businesses.html', text: '← All businesses' })]),

        card(enterprise.name, null, [
          facts([
            ['Reference', el('span.mono', enterprise.refId)],
            ['Slug', el('span.mono', enterprise.slug)],
            ['Status', badge(enterprise.status)],
            ['People', String(enterprise.employeeCount)],
            ['Joined', stamp(enterprise.createdAt)],
          ]),
          el('div.row', { style: 'margin-top:12px' }, [
            button(
              enterprise.status === 'active' ? 'Suspend' : 'Reactivate',
              async () => {
                await data.platform.setEnterpriseStatus(refId, enterprise.status === 'active' ? 'suspended' : 'active');
                toast('Updated.');
                void detail(refId);
              },
              enterprise.status === 'active' ? 'danger' : undefined,
            ),
          ]),
        ]),

        card('What they have been sold', 'The commercial gate. A role still has to carry the permission code before anyone can use it.',
          table(
            [
              { head: 'Feature', cell: (f) => f.name },
              { head: 'What it is', cell: (f) => f.description },
              { head: 'State', cell: (f) => badge(held.has(f.key) ? 'enabled' : 'disabled') },
              {
                head: '',
                cell: (f) => button(held.has(f.key) ? 'Turn off' : 'Turn on', async () => {
                  await data.platform.setFeature(refId, f.key, !held.has(f.key));
                  toast('Updated.');
                  void detail(refId);
                }, held.has(f.key) ? 'danger' : 'quiet'),
              },
            ],
            catalogue,
          )),

        card('Which AI answers for them', 'Assigned from here. The business can also choose, within the keys we make available.', [
          chosen?.chosenKeyUnavailable
            ? note('bad', 'Their chosen key is not usable. They have been silently running on the platform default — the only symptom is our bill, not theirs.')
            : null,
          facts([
            ['Key', chosen ? `${chosen.credentialName}` : el('span', { text: 'Platform default', style: 'color:var(--ink-faint)' })],
            ['Provider', chosen ? providerName(chosen.provider) : '—'],
            ['Model', chosen?.effectiveModel ? el('span.mono', chosen.effectiveModel) : 'The key default'],
            chosen ? ['Last changed', `${stamp(chosen.updatedAt)} by ${chosen.updatedBy}`] : null,
          ]),
          form([
            field('Key', select('credentialRefId',
              [{ value: '', text: 'Platform default' },
               ...ai.options.map((o) => ({ value: o.refId, text: `${o.name} · ${providerName(o.provider)} · …${o.hint}${o.status === 'active' ? '' : ' (disabled)'}` }))],
              chosen?.credentialRefId || ''),
              'Staff see the key hint and its state; the business sees only a name and a provider.'),
            field('Model override', input('model', { value: chosen?.model || '' }), 'Blank uses the key default. A model name belongs to one provider — changing provider clears it.'),
            el('button', { type: 'submit', text: 'Assign' }),
          ], async (values) => {
            try {
              await data.platform.assignAiSettings(refId, {
                credentialRefId: values.credentialRefId || null,
                model: values.model || null,
              });
              toast('Assigned.');
              void detail(refId);
            } catch (err) { toast(err.message, 'bad'); }
          }),
        ]),
      ]);
    });
  }
});
