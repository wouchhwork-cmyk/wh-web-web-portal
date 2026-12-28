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
import { el, mount, card, panel, count, loading, note, stamp, label } from '/shared/ui.js';
import { facts } from '/shared/shell.js';
import { measured } from './console.js';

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
      /*
       * A PANEL HEADING, NOT A CARD HEADING. "Current" is the name of this
       * section of the page, not the name of an object sitting on it, and
       * at 15px inside the box it was the same size as the labels in the
       * list underneath. The facts keep the card; the heading comes out of
       * it and the count of what can be changed here — nothing — rides with
       * it, which is the fact the page is most often opened to check.
       */
      panel('Current', {
        note: 'read-only',
        /*
         * THE SENTENCE MOVED UP INTO THE SECTION IT IS ABOUT.
         *
         * It was a `note('info')` after the facts — a third slab on a page
         * of six rows, and the comment below already records what two of
         * them did to each other. It says where this is changed, which is
         * not a hazard and is not news; it is what this section IS. So it
         * is the section's own line now, with "read-only" beside the
         * heading saying the same thing in two words for anybody who does
         * not read it.
         */
        hint: 'Read here and changed by the platform team on deploy. Nothing on this screen writes to it.',
      }, measured(card(null, null, facts([
        ['Provider', providerName(chat.provider)],
        ['Model', el('span.mono', chat.model)],
        ['Key', el('span.mono', `…${chat.keyHint}`)],
        ['Temperature', String(chat.temperature)],
        ['Max output tokens', count(chat.maxOutputTokens)],
        ['Last changed', stamp(chat.updatedAt)],
      ])))),
      /*
       * WHAT THE SECOND NOTE USED TO SAY, AND WHERE IT WENT.
       *
       * It was `card(null, null, note(…))` — a bordered box whose entire
       * contents were a second bordered box — then a bare `note('info')`
       * after the facts, and now the section's own hint above them. Each
       * move was the same argument one step further: a sentence saying what
       * this section IS belongs to the section, not in a slab beside it.
       * Two slabs on a six-row page taught the eye to discount both; the
       * one left is the warning, which is a real one.
       *
       * IT ALSO USED TO SAY "not wired in the prototype", which is a
       * sentence about us, on a screen somebody is reading to find out
       * about the platform. Nothing in this product tells the person in
       * front of it how far the build has got; a read-only screen says what
       * it reads and who changes it, and that is true whether or not the
       * form exists yet.
       */
    ]);
  });
});
