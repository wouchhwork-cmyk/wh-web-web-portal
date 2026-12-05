/**
 * The platform default: what answers for a business that has chosen nothing,
 * and what every business falls back to when its own key stops working.
 *
 * This row is the real source of the model and the key — not an env var. A
 * change here moves every unconfigured business at once, which is why the page
 * says so rather than presenting itself as an ordinary form.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, loading, note, stamp, label } from '/shared/ui.js';
import { facts } from '/shared/shell.js';

page({ portal: 'staff', title: 'Assistant defaults', subtitle: 'The platform-wide model and key.' }, async ({ host }) => {
  await loading(host, () => data.platform.chatSettings(), (chat) => {
    mount(host, [
      note('warn', 'Every business without its own key uses this, and every business whose key fails falls back to it. A change here is a change for all of them.'),
      card('Current', null, facts([
        ['Provider', label(chat.provider)],
        ['Model', el('span.mono', chat.model)],
        ['Key', el('span.mono', `…${chat.keyHint}`)],
        ['Temperature', String(chat.temperature)],
        ['Max output tokens', String(chat.maxOutputTokens)],
        ['Last changed', stamp(chat.updatedAt)],
      ])),
      card(null, null, note('warn', 'Editing is not wired in the prototype — this screen exists to prove the read, which is the half that matters for the fallback story.')),
    ]);
  });
});
