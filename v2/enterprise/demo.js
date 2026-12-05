/**
 * Book a demo.
 *
 * NO ADDRESS BESIDE IT, unlike Contact, Help and Careers. Those offer mail as
 * a way around the form because a question is a question however it arrives.
 * A demo is a slot in somebody's week: it needs the phone number and the
 * business name every time, and an email thread that has to ask for both is
 * slower for everybody than the four fields below.
 *
 * SAME DUPLICATE RULE AS ONBOARDING. A second booking from one address is two
 * people preparing the same walkthrough, or one person who is not sure the
 * first one landed. Neither wants a second slot, so a repeat returns the first
 * request's reference and the screen says we have them.
 */

import { el, input, field } from '/shared/ui.js';
import { renderFormPage } from '/shared/site.js';
import { dialPicker } from '/shared/dialpicker.js';
import { data, usingFixtures } from '/shared/data/index.js';

renderFormPage({
  title: 'Book a free demo',
  lead: 'A walkthrough of the product with somebody who built it.',

  intro: [
    'Half an hour, on your own inbox if you want it that way. Tell us how to '
    + 'reach you and what you would like to see.',
  ],

  fields: ({ values, problem }) => [
    field('Your name', input('name', { value: values.name || '', required: true, autofocus: true }), problem('name')),

    field('Email address', input('email', { type: 'email', value: values.email || '', required: true }),
      problem('email') || 'Where the invitation goes. One booking per address.'),

    field('Business', input('businessName', { value: values.businessName || '' }),
      problem('businessName') || 'Optional, and it lets us tailor what we show you.'),

    field('Phone number', el('div.row', [
      dialPicker({ value: values.countryCode || 'IN' }),
      input('number', { type: 'tel', value: values.number || '', required: true, placeholder: '9876543210' }),
    ]), problem('mobile') || 'Open the country list to search any country by name or code.'),

    field('Anything you want to see', el('textarea', { name: 'note', rows: 4, text: values.note || '' }),
      problem('note') || 'Optional.'),
  ],

  actionText: 'Book the demo',

  onSubmit: (values) => data.demos.request({
    name: values.name,
    email: values.email,
    businessName: values.businessName,
    mobile: { number: values.number, countryCode: values.countryCode },
    note: values.note,
  }),

  /*
   * Two tones, one screen. `alreadyKnown` is not a failure and is not styled
   * as one — the person did the right thing twice and only needs to stop
   * wondering whether it worked.
   */
  success: ({ referenceId, alreadyKnown }) => (alreadyKnown
    ? [
        el('h2', { text: 'We already have you', style: 'margin-top:0' }),
        el('p', 'Your demo request is in and somebody is already on it. There is nothing '
          + 'else for you to do — we will be in touch to find a time that suits you.'),
        el('p.ref', ['Your reference is ', el('strong', referenceId), '. Quote it if you write to us.']),
      ]
    : [
        el('h2', { text: 'Booked — nearly', style: 'margin-top:0' }),
        el('p', 'Thanks. We will come back to you with a couple of times to choose from, '
          + 'at the address you gave us.'),
        el('p.ref', ['Your reference is ', el('strong', referenceId), '. Quote it if you write to us.']),
      ]),
});

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
