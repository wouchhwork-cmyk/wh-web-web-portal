/**
 * Business settings, including which AI key answers for this business.
 *
 * WHAT A BUSINESS MAY SEE OF THE KEYS: a name and a provider. Not the hint,
 * not the status of keys it has not chosen, not how many others use one. The
 * settings screen must not become a way to enumerate the platform's
 * credentials, which is why the read endpoint returns name and provider only.
 *
 * The one state worth building a screen around: a business whose chosen key
 * has since been disabled. The backend falls back to the platform key so the
 * assistant keeps working — correct, and completely invisible. This flag is
 * the only place anyone finds out.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, loading, form, field, select, input, toast, note, stamp, label, button,
} from '/shared/ui.js';
import { facts } from '/shared/shell.js';

page({ portal: 'enterprise', title: 'Settings', subtitle: 'How this business is set up.' }, async ({ host, me }) => {
  const canManage = me.permissions.includes('enterprise.manage');
  await draw();

  async function draw() {
    await loading(host, () => data.enterprise.aiSettings(me.enterprise.refId), (ai) => {
      const chosen = ai.chosen;
      const provider = ai.providers.find((p) => p.id === chosen?.provider);

      mount(host, [
        card('This business', null, facts([
          ['Name', me.enterprise.name],
          ['Reference', el('span.mono', me.enterprise.refId)],
          ['Status', label(me.enterprise.status)],
        ])),

        card('The AI it uses', 'Which key answers for you, and on which model.', [
          chosen?.chosenKeyUnavailable
            ? note('bad', 'The key chosen for this business is not usable. The assistant is running on the platform default until a working key is chosen.')
            : null,

          facts([
            ['Key', chosen ? chosen.credentialName : el('span', { text: 'Platform default', style: 'color:var(--ink-faint)' })],
            ['Provider', chosen ? label(chosen.provider) : '—'],
            ['Model', chosen?.effectiveModel ? el('span.mono', chosen.effectiveModel) : 'Whatever the key defaults to'],
            chosen ? ['Last changed', `${stamp(chosen.updatedAt)} by ${chosen.updatedBy}`] : null,
          ]),

          canManage
            ? form([
                el('h2', { text: 'Change it', style: 'margin-top:20px;font-size:14px' }),
                field(
                  'Key',
                  select('credentialRefId',
                    [{ value: '', text: 'Platform default' }, ...ai.options.map((o) => ({ value: o.refId, text: `${o.name} (${o.provider})` }))],
                    chosen?.credentialRefId || ''),
                  'Only keys we have made available to you appear here.',
                ),
                field(
                  'Model override',
                  input('model', { value: chosen?.model || '', placeholder: provider?.models?.[0] || 'leave blank for the key default' }),
                  /*
                   * A model name belongs to a provider. Carrying one across a
                   * provider change is how a business ends up asking OpenAI
                   * for a Gemini model; the backend never does it, and neither
                   * should the hint on this field.
                   */
                  provider ? `Models for ${label(provider.name)}: ${provider.models.join(', ')}` : 'Pick a key first.',
                ),
                el('div.row', [
                  el('button', { type: 'submit', text: 'Save' }),
                  chosen ? button('Use the platform default', async () => {
                    await data.enterprise.chooseAi(me.enterprise.refId, { credentialRefId: null });
                    toast('Back on the platform default.');
                    void draw();
                  }, 'quiet') : null,
                ].filter(Boolean)),
              ], async (values) => {
                try {
                  await data.enterprise.chooseAi(me.enterprise.refId, {
                    // '' is a real choice — the platform default — not an absent field.
                    credentialRefId: values.credentialRefId || null,
                    model: values.model || null,
                  });
                  toast('Saved.');
                  void draw();
                } catch (err) { toast(err.message, 'bad'); }
              })
            : note('warn', 'You can see this but not change it.'),
        ]),
      ]);
    });
  }
});
