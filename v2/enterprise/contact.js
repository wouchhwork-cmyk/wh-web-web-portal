/**
 * Contact.
 *
 * TWO WAYS ON PURPOSE. The address is for somebody who would rather use their
 * own mail client, keep a copy, or attach something; the form is for somebody
 * who is already here and wants it done in one go. Offering only the form
 * loses the first person, and offering only the address loses the second.
 *
 * The form is a `contact` enquiry — same row, same table and same staff screen
 * as Help and Careers, told apart by the kind. See `enquiries.submit`.
 */

import { el, input, field } from '/shared/ui.js';
import { renderFormPage } from '/shared/site.js';
import { CONFIG } from '/shared/config.js';
import { data, usingFixtures } from '/shared/data/index.js';

renderFormPage({
  title: 'Contact',
  lead: 'Tell us what you need. A person reads every one of these.',

  aside: el('p.contact-direct', [
    'Would rather write your own? ',
    el('a', { href: `mailto:${CONFIG.contactEmail}`, text: CONFIG.contactEmail }),
  ]),

  fields: ({ values, problem }) => [
    field('Your name', input('name', { value: values.name || '', required: true, autofocus: true }), problem('name')),
    field('Email address', input('email', { type: 'email', value: values.email || '', required: true }),
      problem('email') || 'Where we reply.'),
    field('Business', input('businessName', { value: values.businessName || '' }),
      problem('businessName') || 'Optional. It helps us know who we are talking to.'),
    field('Message', el('textarea', { name: 'message', rows: 6, required: true, text: values.message || '' }),
      problem('message')),
  ],

  actionText: 'Send',
  onSubmit: (values) => data.enquiries.submit({ kind: 'contact', ...values }),

  success: ({ referenceId }) => [
    el('h2', { text: 'Sent', style: 'margin-top:0' }),
    el('p', 'Thanks — we have it. Somebody will come back to you at the address you gave us.'),
    el('p.ref', ['Your reference is ', el('strong', referenceId), '.']),
  ],
});

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
