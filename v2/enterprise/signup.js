/**
 * Create a business and its owner.
 *
 * ONE TRANSACTION, NO SESSION. `/enterprises/signup` creates the enterprise,
 * the owner identity, the employment and the business's own copies of the role
 * templates — and then issues nothing. Signup always ends in a verification
 * challenge, so this screen must hand over to the code step rather than
 * pretending the person is in.
 *
 * TWO SUBJECTS, NOT ONE FLAT FORM. The request nests `business` and `owner`
 * because they are different things with different rules: the business needs a
 * contact address, the owner needs a way to be reached AND a password. A flat
 * form hides that an email typed once has to serve two purposes, which is
 * exactly the mistake people make here.
 */

import { el, mount, form, field, input, select, button, note, card } from '/shared/ui.js';
import { makeSession } from '/shared/session.js';
import { data } from '/shared/data/index.js';

const session = makeSession('enterprise');
const host = el('section.card');

mount(document.body, el('div.signin', { style: 'align-items:flex-start;padding-top:48px' }, [
  el('div', { style: 'width:100%;max-width:520px' }, [
    el('p', { style: 'margin:0 0 10px' }, [el('a', { href: 'index.html', text: '← Wouchh' })]),
    el('h1', 'Create a business'),
    el('p.sub', 'You will confirm your address before anything else happens.'),
    host,
  ]),
]));
if (data.kind === 'fixtures') document.body.append(el('div.fixture-flag', 'Dummy data'));

const countries = await data.auth.countries();
askForDetails();

function render(...nodes) {
  mount(host, nodes.flat().filter(Boolean));
}

function askForDetails(error, values = {}) {
  /*
   * Field-level errors, placed on the field. The API returns
   * `details: [{ field, issue }]` for a 422 precisely so a client can do this
   * instead of printing one sentence at the top and making the person hunt.
   */
  const byField = new Map((error?.details || []).map((d) => [d.field, d.issue]));
  const problem = (name) => byField.get(name) || null;

  render(
    error ? note('bad', error.message || 'Some details need fixing.') : null,

    form(
      [
        el('h2', { text: 'The business', style: 'font-size:14px;margin:0 0 10px' }),
        field('Name', input('businessName', { value: values.businessName || '', required: true, autofocus: true }), problem('business.name')),
        field('Contact email', input('businessEmail', { type: 'email', value: values.businessEmail || '', required: true }), problem('business.email') || 'Where we write to the business itself.'),
        field('Web address', input('slug', { value: values.slug || '', placeholder: 'brew-and-bloom' }),
          problem('business.slug') || 'Optional — lower-case letters, digits and single hyphens. Left blank, we make one from the name.'),
        field('Country', select('country', countries.map((c) => ({ value: c.code, text: c.name })), values.country || 'IN'),
          problem('business.country')),
        field('Website', input('websiteUrl', { type: 'url', value: values.websiteUrl || '', placeholder: 'https://' }), problem('business.websiteUrl')),

        el('h2', { text: 'You', style: 'font-size:14px;margin:22px 0 10px' }),
        el('div.row', [
          field('First name', input('firstName', { value: values.firstName || '', required: true })),
          field('Last name', input('lastName', { value: values.lastName || '' })),
        ]),
        field('Your email', input('ownerEmail', { type: 'email', value: values.ownerEmail || '' }),
          problem('owner.email') || 'Your own, which may differ from the business address. An email or a mobile is required.'),
        field('Your mobile', el('div.row', [
          input('countryCode', { placeholder: 'IN', maxlength: 2, value: values.countryCode || '', style: 'width:72px;text-transform:uppercase' }),
          input('mobileNumber', { type: 'tel', value: values.mobileNumber || '', placeholder: 'optional' }),
        ]), problem('owner.mobile') || 'A country is required unless the number starts with +.'),
        field('Password', input('password', { type: 'password', autocomplete: 'new-password', required: true }),
          problem('owner.password') || 'At least ten characters.'),

        el('div.row', { style: 'margin-top:8px' }, [
          el('button', { type: 'submit', text: 'Create the business' }),
          button('Cancel', () => (location.href = 'index.html'), 'quiet'),
        ]),
      ],
      submit,
    ),

    el('p', { style: 'margin-top:16px;font-size:13px' }, [
      'Already have an account? ', el('a', { href: 'signin.html', text: 'Sign in' }),
    ]),
  );
}

async function submit(values) {
  /*
   * Built to the nested shape the API takes, and with empty optionals DROPPED
   * rather than sent as ''. The request schema is `.strict()` with optional
   * fields, so an empty string is not "absent" — it is a value that fails
   * validation, which is a confusing 422 for a field the person left alone.
   */
  const body = {
    business: prune({
      name: values.businessName,
      slug: values.slug || undefined,
      email: values.businessEmail,
      websiteUrl: values.websiteUrl || undefined,
      country: values.country,
    }),
    owner: prune({
      firstName: values.firstName,
      lastName: values.lastName || undefined,
      email: values.ownerEmail || undefined,
      mobile: values.mobileNumber
        ? prune({ number: values.mobileNumber, countryCode: values.countryCode?.toUpperCase() || undefined })
        : undefined,
      password: values.password,
    }),
  };

  try {
    confirmAddress(await data.auth.signup(body));
  } catch (err) {
    askForDetails(err, values);
  }
}

/** Signup ends here, never signed in. */
function confirmAddress(result, error) {
  render(
    el('h2', 'Confirm your address'),
    el('p.sub', `We sent a code to ${result.maskedDestination}. The business exists; nobody can use it until this is done.`),
    error ? note('bad', error.message) : null,
    form(
      [
        field('Code', input('code', { inputmode: 'numeric', maxlength: 8, autocomplete: 'one-time-code', autofocus: true })),
        el('button', { type: 'submit', text: 'Confirm' }),
      ],
      async ({ code }) => {
        try {
          const outcome = await data.auth.verify({ verificationRefId: result.verificationRefId, code });
          if (outcome.outcome !== 'authenticated') {
            // The owner has exactly one business, so anything else is a surprise
            // worth showing rather than papering over.
            render(note('warn', `Confirmed, but the server asked for something else next: ${outcome.outcome}. Sign in to continue.`),
              el('p', [el('a', { href: 'signin.html', text: 'Sign in' })]));
            return;
          }
          session.set({ me: outcome.me, enterpriseRefId: outcome.enterprise?.enterpriseRefId ?? null, accessToken: outcome.accessToken });
          location.href = 'pages/overview.html';
        } catch (err) {
          confirmAddress(result, err);
        }
      },
    ),
  );
}

function prune(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== ''));
}
