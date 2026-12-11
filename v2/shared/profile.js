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
        mount(host, [
          card('You', null, facts([
            ['Name', person.name || '—'],
            ['Email', person.email || '—'],
            [portal === 'staff' ? 'Console' : 'Business', me?.enterprise?.name || (portal === 'staff' ? 'Platform' : '—')],
            isStaff
              ? ['Signed in as', badge('platform staff', 'warn')]
              : [roles && roles.length === 1 ? 'Your role' : 'Your roles', roleCell(roles, me)],
            /*
             * Shown only when true. "Impersonated: no" on every screen trains
             * people to skip the line, and then the one time it says yes it
             * reads exactly like all the others.
             */
            me?.isImpersonated ? ['Impersonation', badge('active', 'bad')] : null,
          ])),

          card(
            'Changing any of this',
            null,
            el('div', [
              el('p', portal === 'staff'
                ? 'Your name and address belong to your identity, not to this console. Another platform admin changes them on the Staff screen.'
                : 'Your name and address belong to your identity. An owner or anybody with team permissions changes them on the Team screen.'),
              el('p', [
                'What you are allowed to do is set by your roles — ',
                el('a', { href: '/app/permissions.html', text: 'see what you hold' }),
                '.',
              ]),
            ]),
          ),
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
      el('span.hint', { style: 'display:block;margin-top:4px' },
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
    el('span', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, held.map((r) => badge(r.name, 'info'))),
    sentence ? el('span.hint', { style: 'display:block;margin-top:6px' }, sentence) : null,
  ].filter(Boolean));
}

export function renderPermissions(portal) {
  page({ portal, title: 'Permissions', subtitle: 'What your roles let you do here.' },
    async ({ host, me }) => {
      await loading(host, async () => {
        const [catalogue, roles] = await Promise.all([
          data.team.permissions(),
          /* Not everybody can read the Team screen, and this question is
           * about yourself. A failure here costs the attribution line and
           * nothing else, so it degrades rather than breaks the page. */
          data.team.myRoles().catch(() => []),
        ]);
        return { catalogue, roles };
      }, ({ catalogue, roles }) => {
        const held = new Set(me?.permissions || []);

        /*
         * WHAT YOU HOLD, AND NOTHING ELSE.
         *
         * The catalogue used to be listed in full with a No beside everything
         * missing. It read as a menu — a page of things this business might
         * be sold, printed in a portal where nobody can buy them. That call
         * stands: rows somebody cannot act on are not theirs to scroll past.
         *
         * WHAT WAS ACTUALLY BROKEN was the last line, "ask an owner to change
         * them", which nobody could follow. A person who cannot do something
         * does not know what the grant is called or which role carries it,
         * so the instruction ended the page without answering it. Naming the
         * role beside each row fixes that without reopening the menu: you
         * can now say "I hold Agent, and I need whatever role carries the
         * one you are describing."
         *
         * The count of what exists is stated as a number rather than a list,
         * for the same reason — it answers "is there more?" honestly and
         * still refuses to be a catalogue.
         */
        const mine = catalogue.filter((permission) => held.has(permission.code));

        /* code -> the roles of yours that carry it. An Owner sees one name
         * against everything; somebody with two roles sees which is doing
         * the work, which is the case where this earns its space. */
        const source = new Map();
        for (const role of roles) {
          for (const code of role.permissions || []) {
            if (!held.has(code)) continue;
            if (!source.has(code)) source.set(code, []);
            source.get(code).push(role.name);
          }
        }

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
            : `${mine.length} of the ${catalogue.length} this product has.`),

          /*
           * WHERE THEY CAME FROM, AND WHAT TO ASK FOR. Two sentences, and
           * the second only when there is actually something to ask about —
           * telling an Owner they are missing nothing is noise.
           */
          roles.length
            ? el('p.page-sub', [
                'They come from ',
                ...roles.map((r, i) => [
                  i ? (i === roles.length - 1 ? ' and ' : ', ') : '',
                  el('strong', r.name),
                ]).flat(),
                roles.length === 1 ? ', the only role you hold.' : ', the roles you hold.',
              ])
            : null,

          missing > 0
            ? note('info', `${missing} more ${missing === 1 ? 'exists' : 'exist'} that you do not hold. `
                + 'An owner can see the full list on the Team screen and either widen one of your '
                + 'roles or give you another — tell them what you were trying to do and they can '
                + 'find the right one.')
            : null,

          ...[...groups].map(([resource, permissions]) =>
            card(
              label(resource),
              null,
              el('ul.permlist', permissions.map((permission) =>
                el('li.has', [
                  /* A word beside the tick, not a tick alone: a column read
                   * by shape or hue alone is a column some people cannot
                   * read. */
                  el('span.permmark', [
                    el('span.permtick', { 'aria-hidden': 'true' }, '\u2713'),
                    'Yes',
                  ]),
                  el('span.permwhat', [
                    permission.description,
                    source.has(permission.code)
                      ? el('span.permvia', `via ${[...new Set(source.get(permission.code))].join(' and ')}`)
                      : null,
                  ].filter(Boolean)),
                ]))),
            )),
        ].filter(Boolean));
      });
    });
}
