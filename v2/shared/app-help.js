/**
 * Help, inside the portal.
 *
 * NOT THE PUBLIC PAGE. `/help.html` is written for somebody who has not signed
 * in: it wears the marketing chrome, offers Log in and Get onboarded, and asks
 * who you are. Sending a signed-in person there drops them out of the product
 * into an advert, past a nav bar inviting them to create the account they
 * already have — and then makes them type three things we already know.
 *
 * SO IT ASKS ONE QUESTION AND SHOWS THEM NOTHING ABOUT THEMSELVES. Name,
 * address and business go with the request and are never on screen: a field
 * somebody cannot change is a field that only costs them the time to read it,
 * and three of them above a textarea turn one question into a form. The real
 * endpoint will take all three from the token, so anything shown here could
 * only ever be decoration that might disagree with what gets stored.
 *
 * KNOWING WHO THEY ARE BUYS SOMETHING BETTER: their history. Everything they
 * have sent before, with what came back, on the page where they are about
 * to send another one. That is what stops the third copy of a question
 * somebody already answered.
 *
 * SAME ROW AS THE PUBLIC FORM — `kind: 'help'`, one table, one staff queue.
 * Where it was typed is not a different kind of question.
 */

import { el, mount, card, form, field, note, badge, when, loading, landOn } from './ui.js';
import { page } from './page.js';
import { CONFIG } from './config.js';
import { data } from './data/index.js';

export function renderAppHelp(portal) {
  page({ portal, title: 'Help', subtitle: 'Something not working, or not behaving the way you expected?' },
    async ({ host, me }) => {
      const person = me?.person || {};
      const address = CONFIG.portalSupportEmail;

      /* Sent with the message, never rendered. */
      const identity = {
        name: person.name || '',
        email: person.email || '',
        businessName: me?.enterprise?.name || '',
      };

      /* `.helpcol` is this screen opting into the document measure — see the
         block of that name in shared/styles.css. It is a class rather than a
         rule on `.card` because a page that wants a narrow column should say
         so, not have every card on it narrowed from a stylesheet. */
      const form_ = el('div.helpcol');
      const history = el('div.helpcol');
      mount(host, [form_, history]);

      ask();
      void refreshHistory();

      function ask(draft = '', error) {
        const issue = new Map((error?.details || []).map((d) => [d.field, d.issue])).get('message');

        mount(form_, card(
          'Tell us what happened',
          'What you were doing, and what happened instead. If it involves a particular conversation or customer, say which — we can look it up.',
          el('div', [
            error ? note('bad', error.message || 'That did not go through.') : null,
            form(
              [
                /*
                 * `rows` DOES NOTHING HERE AND HAS NOT FOR A WHILE.
                 *
                 * Every textarea in the product is `field-sizing: content`,
                 * so the box starts at its `min-height` and grows with what
                 * is typed; `rows: 7` was asking for a seven-line box and
                 * silently getting a two-line one. An attribute that has no
                 * effect is worse than no attribute: it reads as the
                 * decision having been made.
                 *
                 * The decision IS worth making — "what you were doing, and
                 * what happened instead" is a paragraph, and a two-line box
                 * asks for a sentence — so it is made in the class, where
                 * `field-sizing` can see it.
                 */
                field('', el('textarea.tall', { name: 'message', required: true, text: draft }), issue),
                el('div.row', { style: 'margin-top:4px' }, [
                  el('button', { type: 'submit', text: 'Send' }),
                  address
                    ? el('span.hint', { style: 'font-size:var(--text-md)' }, [
                        'or email ', el('a', { href: `mailto:${address}`, text: address }),
                      ])
                    : null,
                ]),
              ],
              submit,
            ),
          ]),
        ));
      }

      function refreshHistory() {
        return loading(history, () => data.enquiries.mine({ email: identity.email, kind: 'help' }), (rows) => {
          if (rows.length === 0) {
            /* Nothing at all is better than an empty table with headings: it
             * says "you have not asked us anything" rather than "something
             * failed to load". */
            mount(history, []);
            return;
          }

          mount(history, card(
            rows.length === 1 ? 'Your other request' : 'Your previous requests',
            'Everything you have sent, and what came back.',
            el('ul.tickets', rows.map((ticket) =>
              el('li.ticket', [
                el('div.ticket-head', [
                  /* A word as well as a colour — a status read by hue alone
                   * is a status some people cannot read.
                   *
                   * LOWER CASE, because the product's badge vocabulary is:
                   * `tools/badges.mjs` collects all 67 of them into one set,
                   * and "Answered" here sat in it beside "answered" from the
                   * conversation cards — two spellings of one state, which
                   * is the exact bug that tool exists to find. "open" has
                   * the same entry in `chip-meanings.js` either way; the
                   * capital was the only difference. */
                  badge(ticket.status === 'answered' ? 'answered' : 'open',
                    ticket.status === 'answered' ? 'good' : 'warn'),
                  el('span.ticket-ref', ticket.referenceId),
                  el('span.ticket-when', when(ticket.receivedAt)),
                ]),
                el('div.ticket-said', [
                  el('strong', 'You asked'),
                  el('p', ticket.message),
                ]),
                ticket.answer
                  ? el('div.ticket-answer', [
                      el('strong', 'Wouchh said'),
                      el('p', ticket.answer),
                      el('span.ticket-when', when(ticket.answeredAt)),
                    ])
                  : el('p.ticket-waiting', 'No answer yet. Wouchh replies by email.'),
              ]))),
          ));
        });
      }

      async function submit(values, formNode) {
        /*
         * `form()` in shared/ui.js ALREADY holds this button down for the length of
         * the call — see the note there. This used to disable it a second time and
         * bail out on finding it already disabled, which it always was by then,
         * because the shared helper disables it before calling this handler. So
         * every press of this form returned on that line: no request, no error, no
         * toast, and a second press did nothing either. Six forms were dead this
         * way — contact, demo, careers, the public help page, signup, and help
         * inside the portal. All that is wanted here is the word.
         */
        const action = formNode.querySelector('button[type=submit]');
        if (action) action.textContent = 'Sending…';

        try {
          const { referenceId } = await data.enquiries.submit({
            kind: 'help',
            ...identity,
            message: values.message,
          });

          mount(form_, card('Sent', null, el('div', [
            el('p', 'Thanks for the detail — it is the part that makes these quick to answer. Wouchh replies by email.'),
            el('p', { style: 'color:var(--ink-soft)' }, ['Your reference is ', el('strong', referenceId), '.']),
            el('div.row', [
              el('button', { type: 'button', class: 'quiet', text: 'Send another', onclick: () => ask() }),
            ]),
          ])));
          landOn(form_);

          /* The new one joins the list immediately. A history that needs a
           * refresh to show what you just sent reads as though it did not
           * arrive — which is what makes people send it twice. */
          void refreshHistory();
        } catch (err) {
          ask(values.message, err);
        }
      }
    });
}
