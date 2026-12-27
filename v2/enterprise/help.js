/**
 * Help.
 *
 * THE SAME FORM AS CONTACT, and that is the design rather than an accident.
 * The difference is who picks it up: a sales conversation and "the thing I am
 * already using is not working" are different queues even when the fields are
 * identical. So this submits `kind: 'help'` and nothing else differs — one
 * table, one enum, one staff screen with a filter on it.
 *
 * NO FAQ YET. An invented one is worse than none: it answers questions nobody
 * asked and teaches people the page is not worth reading. The real one gets
 * written from what arrives through here.
 */

import { el, input, field } from '/shared/ui.js';
import { renderFormPage, writeToUsInstead } from '/shared/site.js';
import { data, usingFixtures } from '/shared/data/index.js';

renderFormPage({
  title: 'Help',
  lead: 'Something not working, or not behaving the way you expected?',

  aside: writeToUsInstead('help', 'Would you rather email us? '),

  intro: [
    'Tell us what you were doing and what happened instead. If it involves a '
    + 'particular conversation or customer, say which — we can look it up.',
  ],

  fields: ({ values, problem }) => [
    field('Your name', input('name', { value: values.name || '', required: true, autofocus: true }), problem('name')),
    field('Email address', input('email', { type: 'email', value: values.email || '', required: true }),
      problem('email') || 'Use the address you signed in with, if you have one.'),
    field('Business', input('businessName', { value: values.businessName || '' }),
      problem('businessName') || 'Optional, and the fastest way for us to find your account.'),
    field('What happened', el('textarea', { name: 'message', rows: 6, required: true, text: values.message || '' }),
      problem('message')),
  ],

  actionText: 'Send',
  onSubmit: (values) => data.enquiries.submit({ kind: 'help', ...values }),

  success: ({ referenceId }) => [
    el('h2', { text: 'We have it', style: 'margin-top:0' }),
    el('p', 'Thanks for the detail — it is the part that makes these quick to answer. We will reply by email.'),
    el('p.ref', ['Your reference is ', el('strong', referenceId), '.']),
  ],
});

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
