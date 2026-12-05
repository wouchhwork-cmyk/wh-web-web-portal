/**
 * Terms & conditions.
 *
 * Same principle as the privacy page: these describe the product's ACTUAL
 * behaviour and its actual limits, so that the binding version can be written
 * from something true. The three clauses that matter most are the ones the
 * backend already enforces — the platform's reply window, the assistant being
 * a draft and not an authority, and a reward being an obligation of yours
 * rather than money we hold.
 */
import { el } from '/shared/ui.js';
import { renderLegalPage } from '/shared/site.js';
import { usingFixtures } from '/shared/data/index.js';

const list = (...items) => el('ul', items.map((text) => el('li', text)));

renderLegalPage({
  title: 'Terms & conditions',
  updated: '5 December 2026',
  notice:
    'Draft. An accurate description of how the service behaves and what it does not promise, ' +
    'written so it can be reviewed and turned into binding text. Not legal advice.',
  intro: 'These terms cover your use of Wouchh. By creating an account you agree to them.',
  sections: [
    ['Your account',
      list(
        'The person who creates a business is its owner and may invite colleagues and set what each may do.',
        'You are responsible for what the people you invite do with the access you gave them.',
        'Sign-in details are personal. Do not share them; invite a colleague instead, which is both safer and free.',
      ),
    ],

    ['Connecting a channel',
      'Connecting Instagram or Facebook means authorising us to read conversations on your behalf and, where you have permitted it, to reply. You may disconnect at any time, which stops new conversations arriving immediately.',
      'Your use of those platforms remains subject to their own rules. Where their rules and this service disagree, theirs win — we cannot grant you permissions Meta has not.',
    ],

    ['What the platform limits, we cannot lift',
      'Some limits are not ours to set, and the product shows them rather than hiding them.',
      list(
        'Direct messages can only be answered within a window the platform decides. When it closes, the portal says so instead of accepting a reply that would be refused.',
        'Comments can only be hidden or deleted on media you own. On someone else’s post, no such control exists.',
        'Counts and links the platform declines to give us are shown as unknown. We do not fill them in.',
      ),
    ],

    ['The reading',
      list(
        'It drafts and it answers routine questions. It is a tool, not a decision-maker, and it is not always right.',
        'Anything it sends on your behalf is sent as you. Review what it is permitted to send, and use the permission settings to decide who may let it.',
        'It asks for a person when it should not answer. Clearing that request is a human act — the product will not close it for you on the strength of a customer saying everything is fine.',
        'If a model provider is unavailable, nothing is recorded for that message. A gap is honest; a guess is not.',
      ),
    ],

    ['Your content',
      'Conversations, customer records and anything you write stay yours. We hold them to run the service for you and claim no ownership. You can ask for an export, and closing your account deletes them.',
    ],

    ['Rewards',
      'If you run a reward program, the benefit promised is an obligation between you and your customer. We record it and tell you what is outstanding. We never hold, move or settle money, and a recorded reward is not a balance kept with us.',
    ],

    ['Acceptable use',
      list(
        'Do not use the service to send unlawful, abusive or deceptive messages.',
        'Do not use it to impersonate anybody, including another business.',
        'Do not attempt to reach data belonging to a business other than your own, or to bypass the permission system.',
        'Do not use automated means to extract data at a scale the product does not offer.',
      ),
      'We may suspend an account that does these things, and will say why.',
    ],

    ['Availability',
      'We aim to keep the service running and will give notice of planned interruptions where we can. We depend on Meta and on model providers, and an outage at either can stop part of the service through no act of ours.',
    ],

    ['Ending it',
      'You may close your account at any time. We may end an account for a serious or repeated breach of these terms, or where we are required to. In either case you may export your data first.',
    ],

    ['Changes',
      'If these terms change materially we will tell you before the change takes effect, and you may close your account if you do not accept it.',
    ],

    ['Contact',
      el('p', ['Questions go to the address on the ', el('a', { href: '/#contact', text: 'contact section' }), ' of the home page.']),
    ],
  ],
});

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
