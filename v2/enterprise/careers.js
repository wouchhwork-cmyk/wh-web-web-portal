/**
 * Careers.
 *
 * NO INVENTED ROLES AND NO INVENTED ADDRESS. A careers page that lists jobs
 * nobody is hiring for, or an email nobody reads, is worse than an empty one —
 * somebody spends an afternoon writing to it. The roles below are marked as
 * examples and the contact line is marked as needing a real address.
 */
import { el } from '/shared/ui.js';
import { renderLegalPage } from '/shared/site.js';
import { usingFixtures } from '/shared/data/index.js';

const role = (title, where, body) =>
  el('div.role', [el('h3', title), el('p', `${where} — ${body}`)]);

renderLegalPage({
  title: 'Careers',
  updated: '5 December 2026',
  notice:
    'Placeholder. The roles below are examples of the shape of this page, not open positions, ' +
    'and the contact line still needs a real address before this page goes anywhere public.',
  intro:
    'We are a small team building one thing carefully: a place where a business can see ' +
    'everything being said to it, and answer without losing the thread.',
  sections: [
    ['How we work',
      el('ul', [
        el('li', 'Small team, short path from a decision to the thing being live.'),
        el('li', 'We write down why, not just what. A change that nobody can explain later gets undone later.'),
        el('li', 'We would rather ship a smaller thing that holds than a larger one that needs watching.'),
      ]),
    ],

    ['Open roles',
      role('Backend engineer', 'Remote', 'Node, Postgres and the parts of distributed systems that bite: idempotency, leases, at-least-once delivery.'),
      role('Frontend engineer', 'Remote', 'Interfaces for people doing real work at speed — dense, fast, and honest about what the server will accept.'),
      role('Customer engineer', 'Remote', 'Sitting between the people using this and the people building it, and making sure the second group hears the first.'),
    ],

    ['Applying',
      el('p', [
        'Send what you have built and a short note about why this is interesting to you. ',
        el('strong', 'Address to be added before publication.'),
      ]),
      el('p', [
        'Not the right moment? The product is at ',
        el('a', { href: '/#products', text: 'Products' }),
        ' and we are usually hiring again before long.',
      ]),
    ],
  ],
});

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
