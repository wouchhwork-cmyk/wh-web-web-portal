/**
 * Ask to be onboarded.
 *
 * THIS IS NOT SIGNUP, AND THE DIFFERENCE IS THE POINT. The self-serve screen
 * that used to live here called `/enterprises/signup`, which creates the
 * business, the owner identity, the employment and the business's copies of
 * the role templates in one transaction, then hands over to a code challenge.
 * All of that still exists in the API and still works — it is the portal that
 * has stopped offering it, because onboarding is a conversation we want to
 * have before a tenant exists. That decision belongs on this screen alone, so
 * nothing else in the portal had to change for it, and putting the old form
 * back is this file and nothing else.
 *
 * FOUR FIELDS, AND NOT ONE MORE. Everything the old form asked for after this
 * point — country, web address, the owner's name, a password — is either ours
 * to decide during onboarding or theirs to choose once they are in. Asking now
 * collects answers nobody will read and gives a stranger a password field on
 * their first visit.
 *
 * SUBMITTING TWICE IS NOT AN ERROR. See `onboarding.request` in the data
 * source: a repeat returns the first request's reference and says so, and the
 * screen tells them we have them rather than thanking them again for a thing
 * we did not just record.
 */

import { el, mount, form, field, input, button, note, landOn } from '/shared/ui.js';
import { dialPicker } from '/shared/dialpicker.js';
import { data } from '/shared/data/index.js';

const host = el('section.card');

mount(document.body, el('main.signin', { id: 'main', style: 'align-items:flex-start;padding-top:48px' }, [
  el('div', { style: 'width:100%;max-width:520px' }, [
    el('p', { style: 'margin:0 0 10px' }, [el('a', { href: '/index.html', text: '← Wouchh' })]),
    el('h1', 'Get onboarded'),
    el('p.sub', 'Tell us where to find you. We set the rest up with you.'),
    host,
  ]),
]));

/*
 * The picker shows a dial code and submits an ISO code.
 *
 * A dial code is what somebody recognises their own number by; an ISO code is
 * what the server parses the national number against. Showing one and sending
 * the other is how both get what they need. The list is every country
 * libphonenumber knows — the same set the API validates against — so it is
 * searchable rather than a 245-item dropdown. See `shared/dialpicker.js`.
 */

askForDetails();

function render(...nodes) {
  mount(host, nodes.flat().filter(Boolean));
}

function askForDetails(error, values = {}) {
  /*
   * Field-level errors on the field they belong to. The API answers a 422 with
   * `details: [{ field, issue }]` precisely so a client can do this instead of
   * printing one sentence at the top and making the person hunt for the field
   * it meant.
   */
  const byField = new Map((error?.details || []).map((d) => [d.field, d.issue]));
  const problem = (name) => byField.get(name) || null;

  render(
    error ? note('bad', error.message || 'Some details need fixing.') : null,

    form(
      [
        field('Business name', input('businessName', { value: values.businessName || '', required: true, autofocus: true }),
          problem('businessName')),

        field('Email address', input('email', { type: 'email', value: values.email || '', required: true }),
          problem('email') || 'Where we reply. One request per address.'),

        field('Phone number', el('div.row', [
          dialPicker({ value: values.countryCode || 'IN' }),
          input('number', { type: 'tel', value: values.number || '', required: true, placeholder: '9876543210' }),
        ]), problem('mobile') || 'Open the country list to search any country by name or code. Digits only in the number.'),

        field('Website', input('websiteUrl', { type: 'url', value: values.websiteUrl || '', placeholder: 'https://' }),
          problem('websiteUrl') || 'Optional. It tells us what you sell before we call.'),

        el('div.row', { style: 'margin-top:8px' }, [
          el('button', { type: 'submit', text: 'Send my details' }),
          button('Cancel', () => (location.href = '/index.html'), 'quiet'),
        ]),
      ],
      submit,
    ),

    el('p', { style: 'margin-top:16px;font-size:13px' }, [
      'Already have an account? ', el('a', { href: '/signin.html', text: 'Sign in' }),
    ]),
  );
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
  const submitButton = formNode.querySelector('button[type=submit]');
  if (submitButton) submitButton.textContent = 'Sending…';

  /* Empty optionals are DROPPED, not sent as ''. Absent and invalid are not
   * the same answer, and '' is the second one. */
  const body = {
    businessName: values.businessName,
    email: values.email,
    mobile: { number: values.number, countryCode: values.countryCode },
    ...(values.websiteUrl ? { websiteUrl: values.websiteUrl } : {}),
  };

  try {
    done(await data.onboarding.request(body));
  } catch (err) {
    askForDetails(err, values);
  }
}

/**
 * Where every successful submission ends, in one of two tones.
 *
 * `alreadyKnown` is not a failure and is deliberately not styled as one. The
 * person did the right thing twice; the only thing they need is to stop
 * wondering whether we got it.
 */
function done({ referenceId, alreadyKnown }) {
  render(
    alreadyKnown
      ? [
          el('h2', 'We already have you'),
          el('p.sub', 'Your details are in, and you are near the top of the list. Our team will be in touch very soon — there is nothing else for you to do.'),
        ]
      : [
          el('h2', 'Thanks — you are on the list'),
          el('p.sub', 'Our team will get in touch with you very soon and get you onboarded. Keep an eye on the address you gave us.'),
        ],

    /* `.sub` and `button` are what this stylesheet dresses — `.btn.solid` and
     * friends belong to the public site's sheet, which this page does not load. */
    el('p.sub', { style: 'margin:14px 0 0' }, [
      'Your reference is ', el('strong', referenceId), '. Quote it if you write to us.',
    ]),

    el('div.row', { style: 'margin-top:18px' }, [
      button('Back to Wouchh', () => (location.href = '/index.html')),
      button('Contact us', () => (location.href = '/contact.html'), 'quiet'),
    ]),
  );
  landOn(host);
}
