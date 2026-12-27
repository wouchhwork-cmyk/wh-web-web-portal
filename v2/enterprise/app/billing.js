/**
 * Billing — what this business has, and what it costs.
 *
 * THE PRODUCTS ARE AT THE TOP BECAUSE THEY ARE THE ANSWER. Somebody opening
 * billing is asking one of two questions: what am I paying for, and what
 * leaves my account next. The products answer the first in their own names —
 * "The Eye", not "inbox, assistant, understanding, media_analysis". Nobody
 * bought four feature flags.
 *
 * THE PRODUCT LIST HERE IS WHAT IS BILLED, NOT A CATALOGUE. The coming-soon
 * tiles that used to sit on the dashboard are marketing; on a billing page
 * they would read as something already being charged for. What is not sold
 * yet belongs on the public products page, where it cannot be mistaken for a
 * line on an invoice.
 *
 * NOTHING ON THIS SCREEN TAKES A PAYMENT, and the card is four digits and a
 * brand. The rest never reaches this service, let alone a browser.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, badge, stamp, loading, button, toast, note, form, field, input } from '/shared/ui.js';
import { unsaved } from '/shared/unsaved.js';
import { facts } from '/shared/shell.js';

page({ portal: 'enterprise', title: 'Billing', subtitle: 'What you have with us, and what it costs.' },
  async ({ host, me }) => {
    const canManage = me.permissions.includes('billing.manage');
    /* Which card is in edit mode, kept outside the draw so a save or a cancel
     * can redraw the page without the form springing back open. */
    let editing = false;

    await draw();

    async function draw() {
    await loading(host, async () => ({ summary: await data.billing.summary() }), ({ summary }) => {
      const money = (amount) => new Intl.NumberFormat(undefined, {
        style: 'currency', currency: summary.currency, maximumFractionDigits: 2,
      }).format(amount);

      const inactive = summary.lines.filter((line) => !line.active);

      mount(host, [
        /* A line being charged for a product that is not switched on is the
         * one thing on this page worth interrupting somebody about. */
        inactive.length
          ? note('warn', `${inactive.map((l) => l.name).join(', ')} ${inactive.length === 1 ? 'is' : 'are'} on your bill but not fully switched on. Send it through Help and we will sort it out.`)
          : null,

        card(
          'Your products',
          'What you are being charged for, and what it comes to.',
          el('div.prodlist', [
            ...summary.lines.map((line) =>
              el(`div.prodrow${line.active ? '.on' : ''}`, [
                el('div.prodrow-main', [
                  el('strong', line.name),
                  line.line ? el('p', line.line) : null,
                  line.since ? el('p', { text: `With you since ${day(line.since)}`, style: 'color:var(--ink-faint)' }) : null,
                ].filter(Boolean)),
                el('div.prodprice', [
                  /* A free product prints "Free", not £0.00. The second
                   * reads like a billing bug somebody will ring up about;
                   * the first is a promise on an invoice they can hold us
                   * to next year. */
                  el('strong', line.total === 0 ? 'Free' : money(line.total)),
                  /* The rate, and only when there is one to state. A free
                   * line carried the unit "free, always" under the word
                   * "Free", beside a badge reading "Included, always" —
                   * the same fact three times in one row, in three
                   * wordings, across the three columns that were supposed
                   * to be telling you three different things. */
                  line.total === 0 ? null : el('span', line.unit),
                ].filter(Boolean)),
                el('div.prodstate', badge(...(line.active
                  ? (line.total === 0 ? ['Included, always', 'good'] : ['Active', 'good'])
                  : ['Not switched on', 'warn']))),
              ])),

            /* Named separately so a zero-cost inclusion is never mistaken for
             * a product somebody is paying for. */
            ...summary.extras.map((extra) =>
              el('div.prodrow.on', [
                el('div.prodrow-main', [
                  el('strong', extra.label),
                  extra.detail ? el('p', extra.detail) : null,
                ].filter(Boolean)),
                el('div.prodprice', [
                  el('strong', extra.amount === 0 ? 'Included' : money(extra.amount)),
                  extra.amount === 0 ? null : el('span', 'per month'),
                ].filter(Boolean)),
                el('div.prodstate'),
              ])),

            el('div.prodrow.total', [
              el('div.prodrow-main', [el('strong', `Total, ${summary.cycle}`)]),
              el('div.prodprice', [el('strong', money(summary.total)), el('span', 'excluding tax')]),
              el('div.prodstate'),
            ]),
          ]),
        ),

        contactCard(summary.contact),

        /*
         * NOT AN EMPTY TABLE, AND NOT A ROADMAP EITHER.
         *
         * A column of headings with nothing under them reads as "you have no
         * invoices", which is false and alarming on a billing page. The first
         * fix was a "Coming soon" badge, which is the same mistake the
         * account page made with its list of unbuilt insights: our build
         * order is not news the customer can use, and telling them a part of
         * what they pay for is unfinished buys nothing.
         *
         * What they actually need is how to get an invoice today, and who
         * reads it if one looks wrong. That is a complete answer, so it is
         * the whole card.
         */
        /* The paragraph is passed straight to the card rather than wrapped in
         * a div: `.card > p` is what carries the prose measure, and the
         * wrapper put this one a level too deep to inherit it, so it ran the
         * full width of the card while every other paragraph on the page was
         * capped. */
        card('Invoices', null, el('p', { style: 'margin:0' }, [
          'For a copy of any invoice, ask ',
          el('a', { href: '/app/help.html' }, 'Help'),
          ' \u2014 or if something on one looks wrong, send the invoice number the same way. '
          + 'A person reads every one of those.',
        ])),
      ]);
    });
    }

    /**
     * Where the invoice goes, read or written in the same place.
     *
     * EDITED IN PLACE RATHER THAN ON A SETTINGS SCREEN SOMEWHERE ELSE. This
     * is the one piece of billing a business can actually change, and it is
     * changed for a reason that arrives suddenly — they moved, the finance
     * person left, the VAT number came through. Making them hunt for it is
     * how an invoice goes to somebody's old address for a year.
     */
    function contactCard(contact) {
      if (!editing) {
        return card('Where the invoice goes', null, [
          facts([
            ['Business', contact.company],
            ['Name', contact.name],
            ['Email', el('span.mono', contact.email)],
            ['Address', el('div', contact.address.map((line) => el('div', line)))],
            ['Tax number', contact.taxId ? el('span.mono', contact.taxId) : '—'],
          ]),
          canManage
            ? button('Change these details', () => { editing = true; void draw(); }, 'quiet')
            : el('p.hint', { style: 'margin:0' }, 'Only somebody with billing permission can change these.'),
        ]);
      }

      /*
       * FIVE FIELDS INCLUDING A PRINTED ADDRESS, and Cancel used to throw
       * the lot away on one press — as did a click on anything in the
       * sidebar. Re-typing an address is exactly the kind of small, boring
       * loss nobody reports and everybody remembers.
       */
      const node = form([
          field('Business name', input('company', { value: contact.company, required: true, maxlength: 120 })),
          field('Contact name', input('name', { value: contact.name, required: true, maxlength: 120 })),
          field('Email', input('email', { type: 'email', value: contact.email, required: true }),
            'Where the invoice is sent. It does not have to be the address you sign in with.'),
          field('Address', el('textarea', { name: 'address', rows: 5, required: true, text: contact.address.join('\n') }),
            'One line each, as it should print.'),
          field('Tax number', input('taxId', { value: contact.taxId || '', maxlength: 40 }),
            'VAT or equivalent. Leave it empty if you have none.'),
          el('div.row', [
            el('button', { type: 'submit', text: 'Save' }),
            button('Cancel', async () => {
              const ok = await guard.confirmDiscard({
                title: 'Leave the invoice details as they were?',
                body: ['Your changes have not been saved. Leaving now loses them.'],
                confirmText: 'Discard them',
              });
              if (!ok) return;
              editing = false;
              await draw();
            }, 'quiet'),
          ]),
        ], async (values) => {
          try {
            await data.billing.updateContact(values);
            guard.release();
            editing = false;
            toast('Saved.');
            void draw();
          } catch (error) {
            toast(error.message || 'That did not save.', 'bad');
          }
        });

      const guard = unsaved(node, { what: 'the invoice details' });

      return card('Where the invoice goes',
        'Changes show on the next invoice, not the ones already issued.', [node]);
    }
  });

/* Dates here are days, not moments: `stamp` on a date-only string would
 * invent a midnight and then shift it by the reader's timezone, which is how
 * an invoice dated the 1st is read as the 31st in New York. */
function day(value) {
  if (!value) return '—';
  const [year, month, date] = String(value).slice(0, 10).split('-').map(Number);
  if (!year || !month || !date) return stamp(value);
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
}
