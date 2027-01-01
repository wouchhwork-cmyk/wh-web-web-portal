/**
 * The account screens: who you are, and what you may do.
 *
 * TWO PAGES, NOT ONE WITH AN ANCHOR. They answer different questions and get
 * visited for different reasons — "is this the right account" takes a glance,
 * "why can I not do X" takes reading — and a jump link made the second a
 * scroll position inside the first, which no bookmark and no back button
 * respects.
 *
 * READ-ONLY, AND THAT IS THE HONEST SHAPE. Nothing here is yours to change:
 * your name and address belong to the identity, your permissions come from
 * the roles somebody gave you, and the business is the business. A form that
 * let you edit them would have to fail at the server for all three. What
 * these do instead is say who to ask.
 *
 * SHARED BY BOTH PORTALS, because "who am I" is the same question on each and
 * only the blanks differ.
 */

import { el, mount, card, badge, label, loading, note } from './ui.js';
import { page } from './page.js';
import { facts } from './shell.js';
import { data } from './data/index.js';

export function renderProfile(portal) {
  page({ portal, title: 'Profile', subtitle: 'The account you are signed in with.' },
    async ({ host, me }) => {
      const person = me?.person || {};
      const isStaff = me?.actorKind === 'staff';

      /*
       * YOUR ROLE, NOT YOUR ACTOR KIND.
       *
       * This row used to read "Signed in as: employee", which answers a
       * question nobody opens their own profile to ask. `actorKind` separates
       * a colleague from platform staff — a distinction that matters to the
       * code on every request and to the reader almost never, because
       * somebody in the enterprise portal already knows they are not us.
       *
       * The question they actually came with is "what am I here" — Owner,
       * Analyst, whatever somebody made them — and that was the one fact
       * about themselves the screen declined to state, while linking to a
       * second page to find it out.
       *
       * Staff keep the badge, because on that console "platform staff" IS
       * the answer and there are no roles to name.
       */
      await loading(host, async () => (isStaff ? [] : data.team.myRoles().catch(() => null)), (roles) => {
        /*
         * THE TWO CARDS SIT SIDE BY SIDE, because stacked they were two
         * 1,136px cards holding 290px and 470px of content — a screen that
         * is mostly the absence of itself. Neither card has anything that
         * wants width: the facts are a key/value grid, and the paragraphs
         * are capped at the prose measure wherever they sit.
         */
        mount(host, [
          el('div.grid.cols-2.cards', [
            card('You', null, facts([
              ['Name', person.name || '—'],
              ['Email', person.email || '—'],
              [portal === 'staff' ? 'Console' : 'Business', me?.enterprise?.name || (portal === 'staff' ? 'Platform' : '—')],
              isStaff
                /* Neutral, not amber. Being platform staff is what everybody on
                 * this console is, so it is a fact rather than a caution — and
                 * the console already carries a permanent purple banner saying
                 * so. A third, differently-coloured saying of the same thing is
                 * what teaches people to stop reading warnings. */
                ? ['Signed in as', badge('platform staff')]
                : [roles && roles.length === 1 ? 'Your role' : 'Your roles', roleCell(roles, me)],
              /*
               * Shown only when true. "Impersonated: no" on every screen trains
               * people to skip the line, and then the one time it says yes it
               * reads exactly like all the others.
               */
              me?.isImpersonated ? ['Impersonation', badge('active', 'bad')] : null,
            ])),

            /* The paragraphs go straight to the card rather than inside a div:
             * the prose measure is `.card > p`, and the wrapper put them one
             * level too deep to inherit it, so both ran the full 1,140px while
             * every other sentence on the screen was capped at 74 characters. */
            card(
              'Changing any of this',
              null,
              [
                el('p', portal === 'staff'
                  ? 'Your name and address belong to your identity, not to this console. Another platform admin changes them on the Staff screen.'
                  : 'Your name and address belong to your identity. An owner or anybody with team permissions changes them on the Team screen.'),
                /*
                 * THE SECOND SENTENCE HAD ONE PORTAL IN MIND AND WAS SENT TO
                 * BOTH.
                 *
                 * "See what you hold" promised a staff member a list of what
                 * they hold, and `renderPermissions` opens, for them, with
                 * "You hold none" — because that page is the catalogue a
                 * BUSINESS hands out and a platform admin holds none of it.
                 * That page already knows this and says so; the link that
                 * sent them there did not, so the product contradicted
                 * itself across one click.
                 *
                 * Staff get the same answer the Permissions page gives them,
                 * without the trip: their reach is a staff role, and the
                 * Staff screen is where staff roles are.
                 */
                portal === 'staff'
                  ? el('p', [
                      'What you are allowed to do here is set by your staff roles — ',
                      el('a', { href: '/app/staff.html', text: 'see who holds what' }),
                      '.',
                    ])
                  : el('p', [
                      'What you are allowed to do is set by your roles — ',
                      el('a', { href: '/app/permissions.html', text: 'see what you hold' }),
                      '.',
                    ]),
              ],
            ),
          ]),
        ]);
      });
    });
}

/**
 * The roles somebody holds, named, with what each is for.
 *
 * THREE STATES, AND THE THIRD IS NOT AN ERROR. A person can hold several
 * roles, exactly one, or none at all — and none is an ordinary thing on the
 * day somebody is invited and nobody has decided what they are yet. Printing
 * nothing there would read as a screen that failed to load; saying so, with
 * who to ask, is the whole value of the row.
 *
 * `null` is the fourth case and means the lookup itself failed. It falls back
 * to the names carried on `me`, which every session has, so a dead request
 * costs the descriptions rather than the answer.
 */
function roleCell(roles, me) {
  const fallback = (me?.enterprise?.roles ?? []).map((name) => ({ name, description: null, permissions: null }));
  const held = roles ?? fallback;

  if (!held.length) {
    return el('span', [
      badge('no role yet', 'warn'),
      el('span.hint.under',
        'You can sign in, and that is all until somebody gives you a role. An owner does it on the Team screen.'),
    ]);
  }

  const counted = held.filter((r) => Array.isArray(r.permissions));
  /* Counted across the roles rather than added up, because two roles that
   * both grant `conversations.view` grant it once. Summing would report more
   * power than the person actually has. */
  const total = new Set(counted.flatMap((r) => r.permissions)).size;

  /* Each description is a sentence fragment written for a list ("Everything",
   * "Reads and replies"), so they are joined as a list and punctuated here
   * rather than run together — the first draft rendered "Everything 15
   * permissions between them." */
  const described = held.map((r) => r.description).filter(Boolean);
  const sentence = [
    described.length ? `${described.join('. ')}.` : '',
    counted.length
      ? `${total} ${total === 1 ? 'permission' : 'permissions'}${held.length > 1 ? ' between them' : ''}.`
      : '',
  ].filter(Boolean).join(' ');

  return el('span', [
    el('span.row.wrap', held.map((r) => badge(r.name, 'info'))),
    sentence ? el('span.hint.under', sentence) : null,
  ].filter(Boolean));
}

/**
 * The resource a permission acts on, named the way the product names it.
 *
 * THE HEADINGS WERE OUR SCHEMA, PRINTED AT THE CUSTOMER. They came from
 * `label(code.split('.')[0])`, so the groups read Conversations, Employees,
 * Connections, Customers and — worst of them — Enterprise, which is our word
 * for their company and appears nowhere else in their portal. Somebody
 * looking for what they may do with their Instagram accounts had to work out
 * that "Connections" is the screen called Connected accounts.
 *
 * Each name here is the name of a screen in the nav, so a group is findable
 * from the thing it governs. `label()` stays as the fallback: a permission
 * family nobody has named yet should still print readably rather than
 * vanish.
 */
const GROUP_NAMES = {
  conversations: 'Inbox',
  employees: 'Team',
  roles: 'Roles',
  connections: 'Connected accounts',
  customers: 'People',
  billing: 'Billing',
  enterprise: 'Business settings',
};

function groupName(resource) {
  return GROUP_NAMES[resource] || label(resource);
}

export function renderPermissions(portal) {
  page({ portal, title: 'Permissions', subtitle: 'What your roles let you do here.' },
    async ({ host, me }) => {
      await loading(host, () => data.team.permissions(), (catalogue) => {
        const held = new Set(me?.permissions || []);

        /*
         * WHAT YOU HOLD, AND NOTHING ELSE.
         *
         * The catalogue used to be listed in full with a No beside everything
         * missing. It read as a menu — a page of things this business might
         * be sold, printed in a portal where nobody can buy them. That call
         * stands: rows somebody cannot act on are not theirs to scroll past.
         *
         * THE GRANTING ROLE IS NOT NAMED HERE, and an earlier version of this
         * screen was wrong to name it. It put "via Owner" against all fifteen
         * rows and a line underneath reading "they come from Owner, the only
         * role you hold" — the same word fifteen times, carrying nothing,
         * against every row of the one account that reads this page most.
         * Repetition that constant stops being information and becomes
         * texture people learn to look past, which costs the rows it sits on
         * as well as itself.
         *
         * The question it was answering — "what am I here" — is a question
         * about the person, not about this list, and it is now answered on
         * the Profile screen where it belongs. This page answers the other
         * one: what can I do.
         *
         * The count of what exists is stated as a number rather than a list,
         * for the same reason the No rows went — it answers "is there more?"
         * honestly and still refuses to be a catalogue.
         */
        const mine = catalogue.filter((permission) => held.has(permission.code));

        /* Grouped by the noun they act on, not listed flat: a flat column of
         * sentences is a column nobody reads to the end. */
        const groups = new Map();
        for (const permission of mine) {
          const resource = permission.code.split('.')[0];
          if (!groups.has(resource)) groups.set(resource, []);
          groups.get(resource).push(permission);
        }

        const missing = catalogue.length - mine.length;

        mount(host, [
          el('p.page-sub', mine.length === 0
            ? 'You hold none. What you can reach in this console is decided by your staff roles instead.'
            : mine.length === catalogue.length
              ? `All ${catalogue.length} this product has.`
              : `${mine.length} of the ${catalogue.length} this product has.`),

          /*
           * THE ADVICE BELOW IS A BUSINESS'S ADVICE, AND STAFF ARE NOT IN IT.
           *
           * This page lists the permissions a BUSINESS hands out, and a
           * platform admin holds none of them — which the line above says, in
           * as many words. The note then told them that fifteen more exist,
           * that an owner could widen one of their roles, and to go and look
           * at the Team screen: a person who does not exist, a role they do
           * not hold, and a screen this console does not have. It
           * contradicted the sentence directly above it.
           *
           * Staff get the answer that is true for them, and it is on the
           * screen this console actually has.
           */
          portal === 'staff'
            ? note('info', ['These belong to a business, and are held by the people who work there. '
                + 'Your own reach is set by your staff roles — see ',
              el('a', { href: '/app/staff.html', text: 'Staff' }), '.'])
            : missing > 0
              ? note('info', `${missing} more ${missing === 1 ? 'exists' : 'exist'} that you do not hold. `
                  + 'An owner can see the full list on the Team screen and either widen one of your '
                  + 'roles or give you another — tell them what you were trying to do and they can '
                  + 'find the right one.')
              : null,

          /* No card when there is nothing to put in it: an empty bordered box
           * under a line saying "you hold none" reads as a list that failed
           * to load. */
          mine.length
            ? card(null, null, el('div.permgroups', [...groups].map(([resource, permissions]) =>
                el('div.permgroup', [
                  el('h3', groupName(resource)),
                  el('ul.permlist', permissions.map((permission) =>
                    el('li', permission.description))),
                ]))))
            : null,
        ].filter(Boolean));
      });
    });
}
