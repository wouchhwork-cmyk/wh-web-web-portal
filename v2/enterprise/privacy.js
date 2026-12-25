/**
 * Privacy.
 *
 * WRITTEN FROM WHAT THE SYSTEM ACTUALLY DOES, not from a template. Every
 * category below corresponds to something the backend really stores: projected
 * conversations, the three profile facts the inbox shows, media descriptions
 * from an analysis provider, encrypted channel tokens. A privacy page that
 * describes a different product than the one running is worse than none, because
 * it is a promise nobody is keeping.
 *
 * IT IS NOT REVIEWED LEGAL COPY and says so at the top. A lawyer should take
 * this as an accurate description of the data flows and write the binding text
 * from it.
 */
import { el } from '/shared/ui.js';
import { renderLegalPage } from '/shared/site.js';
import { usingFixtures } from '/shared/data/index.js';

const list = (...items) => el('ul', items.map((text) => el('li', text)));

renderLegalPage({
  title: 'Privacy',
  updated: '5 December 2026',
  notice:
    'Draft. This page describes accurately what the product does with data, so that it can be ' +
    'reviewed and turned into binding text. It has not been through legal review and is not ' +
    'legal advice.',
  intro:
    'Wouchh reads the conversations your customers have with you on connected Meta channels so ' +
    'your team can answer them. This page says what is collected, why, who else sees it, and ' +
    'how long it is kept.',
  sections: [
    ['Who this covers',
      'Two groups of people appear in this product, and they are treated differently.',
      list(
        'Your team — the people you invite to the portal. We hold their name, contact address and what they are allowed to do.',
        'Your customers — people who comment on your posts or message you. They never sign in here; their information reaches us because they contacted you on a public platform.',
      ),
      'You are the controller of your customers’ information. We process it to provide the service to you.',
    ],

    ['What is collected from connected channels',
      'Only from channels you connect yourself, and only from the moment you connect them.',
      list(
        'The messages, comments and mentions themselves, with the time each was sent.',
        'The limited public profile the platform gives us: display name, avatar, whether the account is verified, whether it follows you, and follower count. The platform sometimes refuses these, and then we store nothing rather than a guess.',
        'Images, video and audio attached to a message, and a written description of each produced by an analysis provider.',
        'What we read: the subjects a conversation raised, how each one ended, and anything your team promised in a reply.',
      ),
      'We do not buy information about your customers, and we do not combine what we hold with information from anywhere else.',
    ],

    ['What is collected about your team',
      list(
        'Name and the email address or mobile number used to sign in.',
        'The permissions granted to them, and which business they belong to.',
        'Sign-in events, with the time, approximate origin and browser, so a session can be ended if something looks wrong.',
      ),
      'Passwords are stored only as a hash and can never be read back. Channel access tokens are encrypted and are never shown anywhere in the product.',
    ],

    ['Why it is used',
      list(
        'To show you your conversations and who they are from.',
        'To record what each conversation is about so it can be picked up later.',
        'To draft replies and answer routine questions, and to ask for a person when it should not answer.',
        'To keep the service working and secure — diagnosing faults, preventing abuse, and enforcing limits.',
      ),
      'It is not used to train general-purpose models, and it is not sold or rented to anybody.',
    ],

    ['Who else sees it',
      list(
        'Meta — the source of the conversations, and the destination when you reply.',
        'An AI provider, which receives conversation text and media descriptions in order to draft a reply or record what a conversation is about. A business may use its own provider account; otherwise ours is used.',
        'Our hosting and infrastructure providers, which store the data on our instructions.',
        'Our staff, where it is needed to run or support the service. That access is recorded.',
      ),
      'Nobody in this list is permitted to use your data for their own purposes.',
    ],

    ['How long it is kept',
      'Conversations and what was understood from them are kept while your account is open, because the value of the record is that it goes back. When a business closes its account, its data is deleted. Disconnecting a channel stops new data arriving; it does not by itself delete what is already there.',
    ],

    ['Your customers’ rights',
      'People whose information you hold may ask for a copy of it, ask for it to be corrected, or ask for it to be deleted. Because you are the controller, those requests come to you, and the portal gives you the means to answer them. If one reaches us directly, we pass it to you.',
    ],

    ['Security',
      list(
        'Passwords are hashed; channel tokens and AI provider keys are encrypted at rest and never displayed.',
        'Every request is checked against the business it belongs to, so one customer’s data cannot be reached from another’s session.',
        'Reading and replying are separate permissions, so access can be granted without granting your voice.',
      ),
    ],

    ['Changes',
      'If this page changes in a way that affects what is collected or who sees it, we will say so before the change takes effect rather than after.',
    ],

    ['Contact',
      el('p', ['Questions about this page go to the address on the ', el('a', { href: '/#contact', text: 'contact section' }), ' of the home page.']),
    ],
  ],
});

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
