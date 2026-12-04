/**
 * Accepting an invitation.
 *
 * HOW EVERYBODY EXCEPT AN OWNER GETS THEIR FIRST SESSION. The owner created the
 * account and never knew a password for it; this proves the address and sets
 * one IN THE SAME STEP, because a spent code with no password set would leave
 * an account nobody can ever enter.
 *
 * KEYED ON THE ADDRESS, not a verification reference. The invited person never
 * saw one — whoever invited them made that request, on another device. What
 * they have is their own address and the code that arrived at it, so that is
 * what this form asks for.
 */

import { el, mount, form, field, input, button, note } from '/shared/ui.js';
import { makeSession } from '/shared/session.js';
import { data } from '/shared/data/index.js';

const session = makeSession('enterprise');
const host = el('section.card');

mount(document.body, el('div.signin', [
  el('div', [
    el('p', { style: 'margin:0 0 10px' }, [el('a', { href: 'index.html', text: '← Wouchh' })]),
    el('h1', 'Accept your invitation'),
    el('p.sub', 'Confirm the address it was sent to, and choose a password.'),
    host,
  ]),
]));
if (data.kind === 'fixtures') document.body.append(el('div.fixture-flag', 'Dummy data'));

/*
 * An invitation link may carry the address, so the person does not have to
 * retype it. It is a convenience only — the code is what proves anything, and
 * the server re-checks the pair regardless of what the URL said.
 */
const invited = new URL(location.href).searchParams.get('email') || '';

ask();

function ask(error) {
  mount(host, [
    error ? note('bad', error.message || 'That did not work.') : null,
    form(
      [
        field('Email', input('email', { type: 'email', value: invited, required: true, autocomplete: 'username', autofocus: !invited })),
        field('Code', input('code', { inputmode: 'numeric', maxlength: 8, autocomplete: 'one-time-code', required: true, autofocus: Boolean(invited) })),
        field('Choose a password', input('password', { type: 'password', autocomplete: 'new-password', required: true }), 'At least ten characters.'),
        el('button', { type: 'submit', text: 'Accept and sign in' }),
      ],
      async ({ email, code, password }) => {
        try {
          const outcome = await data.auth.acceptInvite({ email, code, password });
          if (outcome.outcome !== 'authenticated') {
            ask(new Error(`The server asked for something else next: ${outcome.outcome}.`));
            return;
          }
          session.set({
            me: outcome.me,
            enterpriseRefId: outcome.enterprise?.enterpriseRefId ?? null,
            accessToken: outcome.accessToken,
          });
          location.href = 'pages/overview.html';
        } catch (err) {
          ask(err);
        }
      },
    ),
    el('div.row', { style: 'margin-top:12px' }, [
      button('Send another code', async () => {
        const email = host.querySelector('[name=email]')?.value;
        if (!email) { ask(new Error('Enter the address first.')); return; }
        await data.auth.resend({ email, purpose: 'employee_invite' });
        ask(null);
      }, 'quiet'),
    ]),
    el('p', { style: 'margin-top:14px;font-size:13px' }, [
      'Already set a password? ', el('a', { href: 'signin.html', text: 'Sign in' }),
    ]),
  ]);
}
