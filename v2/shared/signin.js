/**
 * Sign in, shared by both doors and entered from different domains.
 *
 * MODELLED ON THE CONTRACT, NOT ON THE HAPPY PATH. `/auth/login` takes an email
 * OR a mobile number plus a password, and answers with one of three outcomes as
 * a discriminated union:
 *
 *   authenticated                  — in, with a scoped token
 *   verification_required          — prove the address first
 *   enterprise_selection_required  — employed by several; choose one
 *
 * The first draft of this screen assumed email-then-code, which is neither the
 * request the API takes nor two of the three answers it gives. Each outcome is
 * handled as its own step here, and the screen branches on `outcome` rather
 * than sniffing which fields came back.
 *
 * SHARED BETWEEN TWO SEPARATE DEPLOYMENTS because the steps belong to the API,
 * not to either portal. The portals differ in where they send you afterwards
 * and in what else their door offers — only the business's door offers a way
 * to create an account.
 */

import { el, mount, form, field, input, select, button, note, label } from './ui.js';
import { followBrowserChrome } from './theme.js';
import { dialPicker } from './dialpicker.js';
import { data } from './data/index.js';

export function renderSignIn({ portal, session, title, subtitle, home, footer }) {
  followBrowserChrome();
  document.documentElement.dataset.portal = portal;
  document.title = `Sign in · ${title}`;

  const url = new URL(location.href);
  if (url.searchParams.has('signout')) {
    session.clear();
    void data.auth.logout();
    history.replaceState(null, '', location.pathname);
  }

  const host = el('section.card');
  mount(document.body, el('main.signin', { id: 'main' },
    [el('div', [el('h1', title), el('p.sub', subtitle), host])]));

  askForCredentials();

  function render(...nodes) {
    mount(host, nodes.flat().filter(Boolean));
  }

  /** The API answers the same way for an unknown address and a wrong password. */
  const fail = (err) => note('bad', err?.message || 'That did not work.');

  function askForCredentials(error) {
    let using = 'email';

    const emailField = field('Email', input('email', { type: 'email', autocomplete: 'username', autofocus: true }));
    const mobileField = field(
      'Mobile',
      el('div.row', [
        dialPicker({ value: 'IN' }),
        input('number', { type: 'tel', placeholder: '98765 43210', autocomplete: 'tel' }),
      ]),
      /*
       * A number without a country is meaningless, and assuming one silently
       * creates a second account for the same person. The API refuses it, and
       * the picker makes it unskippable — it is always on a real country, so
       * the old free-text box that could be left blank, or filled with two
       * letters that are not a country, is gone.
       */
      'Open the country list to search any country by name or code.',
    );
    mobileField.hidden = true;

    const chooser = select('using', [
      { value: 'email', text: 'Email' },
      { value: 'mobile', text: 'Mobile' },
    ]);
    chooser.onchange = () => {
      using = chooser.value;
      emailField.hidden = using !== 'email';
      mobileField.hidden = using !== 'mobile';
    };

    render(
      el('h2', 'Sign in'),
      error ? fail(error) : null,
      form(
        [
          field('Sign in with', chooser),
          emailField,
          mobileField,
          field('Password', input('password', { type: 'password', autocomplete: 'current-password', required: true })),
          el('button', { type: 'submit', text: 'Sign in' }),
        ],
        async (values) => {
          // Exactly one of the two, never both — the API refuses the pair.
          const credential =
            using === 'email'
              ? { email: values.email }
              : { mobile: { number: values.number, countryCode: values.countryCode } };
          try {
            handle(await data.auth.login({ ...credential, password: values.password }), values.email);
          } catch (err) {
            askForCredentials(err);
          }
        },
      ),
      footer ? el('div', { style: 'margin-top:18px;border-top:1px solid var(--line);padding-top:14px' }, footer) : null,
    );
  }

  /** One place that reads `outcome`, so no step has to guess what it received. */
  function handle(result, email) {
    if (result.outcome === 'authenticated') return finish(result);
    if (result.outcome === 'verification_required') return askForCode(result, email);
    if (result.outcome === 'enterprise_selection_required') return pickEnterprise(result);
    render(fail(new Error(`The server answered with an outcome this screen does not know: ${result.outcome}`)));
  }

  function finish(result) {
    session.set({
      me: result.me,
      enterpriseRefId: result.enterprise?.enterpriseRefId ?? null,
      accessToken: result.accessToken,
    });
    location.href = home;
  }

  function askForCode(challenge, email, error) {
    render(
      el('h2', 'Check your messages'),
      el('p.sub', `A code went to ${challenge.maskedDestination} by ${label(challenge.deliveryChannel)}.`),
      error ? fail(error) : null,
      form(
        [
          field('Code', input('code', { inputmode: 'numeric', maxlength: 8, autocomplete: 'one-time-code', autofocus: true })),
          el('button', { type: 'submit', text: 'Continue' }),
        ],
        async ({ code }) => {
          try {
            handle(await data.auth.verify({ verificationRefId: challenge.verificationRefId, code }), email);
          } catch (err) {
            askForCode(challenge, email, err);
          }
        },
      ),
      el('div.row', { style: 'margin-top:12px' }, [
        button('Send another code', async () => {
          await data.auth.resend({ email, purpose: 'first_login' });
          askForCode(challenge, email, null);
        }, 'quiet'),
        button('Start again', () => askForCredentials(), 'quiet'),
      ]),
    );
  }

  /*
   * One business is still a choice the server makes. The selection token is
   * what gets exchanged for a SCOPED session; a client that skipped this and
   * went straight in would hold an unscoped token and 403 on every route.
   */
  function pickEnterprise(challenge, error) {
    render(
      el('h2', 'Choose a business'),
      el('p.sub', 'Your session is scoped to one at a time. You can switch later.'),
      error ? fail(error) : null,
      el(
        'div',
        challenge.enterprises.map((employment) =>
          el('div.field', [
            button(
              `${employment.name} · ${label(employment.employeeKind)}`,
              async () => {
                try {
                  handle(
                    await data.auth.selectEnterprise({
                      selectionToken: challenge.selectionToken,
                      enterpriseRefId: employment.enterpriseRefId,
                    }),
                  );
                } catch (err) {
                  pickEnterprise(challenge, err);
                }
              },
            ),
          ]),
        ),
      ),
      el('p', [button('Start again', () => askForCredentials(), 'quiet')]),
    );
  }
}
