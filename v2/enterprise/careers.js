/**
 * Careers.
 *
 * NO LISTINGS, DELIBERATELY. There are no open roles written down anywhere, so
 * a grid of invented ones would be a page of things that are not true — and
 * the first person to apply for one would find out the hard way. This asks
 * what somebody wants to do instead, which is the question we could actually
 * act on today.
 *
 * `role` is required here and nowhere else: without it an application is a
 * name and an email with nothing to route it by.
 */

import { el, input, field } from '/shared/ui.js';
import { renderFormPage, writeToUsInstead } from '/shared/site.js';
import { data, usingFixtures } from '/shared/data/index.js';

renderFormPage({
  title: 'Careers',
  lead: 'Small team, early product, a lot still to decide.',

  aside: writeToUsInstead('careers', 'Would you rather send it yourself? '),

  intro: [
    'We are not running a list of open roles. If you can see where you would '
    + 'fit, tell us — that is more useful to both of us than a job title we '
    + 'wrote before we met you.',
  ],

  fields: ({ values, problem }) => [
    field('Your name', input('name', { value: values.name || '', required: true, autofocus: true }), problem('name')),
    field('Email address', input('email', { type: 'email', value: values.email || '', required: true }), problem('email')),
    field('What you want to do', input('role', { value: values.role || '', required: true, placeholder: 'Backend, design, support…' }),
      problem('role')),
    field('A link', input('link', { type: 'url', value: values.link || '', placeholder: 'https://' }),
      problem('link') || 'Optional. Anything that shows your work.'),
    field('Anything else', el('textarea', { name: 'message', rows: 6, required: true, text: values.message || '' }),
      problem('message')),
  ],

  actionText: 'Send',
  onSubmit: (values) => data.enquiries.submit({ kind: 'careers', ...values }),

  success: ({ referenceId }) => [
    el('h2', { text: 'Thanks', style: 'margin-top:0' }),
    el('p', 'We read these properly, which takes a little longer than it should. You will hear back either way.'),
    el('p.ref', ['Your reference is ', el('strong', referenceId), '.']),
  ],
});

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
