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
  await loading(host, async () => {
    const [chat, providers] = await Promise.all([
      data.platform.chatSettings(), data.platform.aiProviders(),
    ]);
    return { chat, providers };
  }, ({ chat, providers }) => {
    /* The vendor's own spelling. This screen had no way to reach the provider
     * list at all and title-cased the id instead, so the platform default was
     * labelled "Openai" whenever it was one. */
    const providerName = (id) => providers.find((p) => p.id === id)?.name || label(id);

    mount(host, [
      note('warn', 'Every business without its own key uses this, and every business whose key fails falls back to it. A change here is a change for all of them.'),
      card('Current', null, facts([
        ['Provider', providerName(chat.provider)],
        ['Model', el('span.mono', chat.model)],
        ['Key', el('span.mono', `…${chat.keyHint}`)],
        ['Temperature', String(chat.temperature)],
        ['Max output tokens', String(chat.maxOutputTokens)],
        ['Last changed', stamp(chat.updatedAt)],
      ])),
      /*
       * NOT WRAPPED IN A CARD. It was `card(null, null, note(…))` — a bordered
       * white box whose entire contents were a second bordered box, so the
       * screen ended on a frame around a frame.
       *
       * And not amber either. The warning above it is a real one: changing
       * this moves every business at once. This says where the change is
       * made, which is not a hazard and should not wear the same colour as
       * one — two ambers on a six-row page taught the eye to discount both.
       *
       * IT ALSO USED TO SAY "not wired in the prototype", which is a sentence
       * about us, on a screen somebody is reading to find out about the
       * platform. Nothing in this product tells the person in front of it how
       * far the build has got; a read-only screen says what it reads and who
       * changes it, and that is true whether or not the form exists yet.
       */
      note('info', 'This is read here and changed by the platform team on deploy. Nothing on this screen writes to it.'),
    ]);
  });
});
