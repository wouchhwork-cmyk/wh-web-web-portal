/**
 * Business settings.
 *
 * WHICH AI KEY ANSWERS FOR THIS BUSINESS IS NOT ON THIS SCREEN, AND THAT IS
 * THE POINT. It is ours to decide. A business bought the Eye; which provider
 * and which model satisfy that is an implementation we may change without
 * asking, and the moment a customer can see "gemini-2.5-flash" it becomes a
 * thing they have opinions about, compare on, and expect notice before we
 * change. The staff console sets it per business — that screen stays.
 *
 * The one case this cost us: a business whose chosen key had been disabled
 * could see that its assistant had quietly fallen back to the platform
 * default. Nobody outside this building needs to know that, and staff can
 * already see it on the business's own page.
 *
 * What is left is what a business can actually act on. The screen is thin on
 * purpose rather than padded with things it may look at but not touch.
 */
import { page } from '/shared/page.js';
import { el, mount, card, label } from '/shared/ui.js';
import { facts } from '/shared/shell.js';

page({ portal: 'enterprise', title: 'Settings', subtitle: 'How this business is set up.' }, async ({ host, me }) => {
  mount(host, [
    card('This business', null, facts([
      ['Name', me.enterprise.name],
      ['Reference', el('span.mono', me.enterprise.refId)],
      ['Status', label(me.enterprise.status)],
    ])),

    card(
      'Changing any of this',
      null,
      el('p', { style: 'margin:0' },
        'Your business name and status are set with us. Ask whoever onboarded you, '
        + 'or send it through Help and we will sort it out.'),
    ),
  ]);
});
