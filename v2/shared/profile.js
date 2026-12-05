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

import { el, mount, card, badge, label, loading } from './ui.js';
import { page } from './page.js';
import { facts } from './shell.js';
import { data } from './data/index.js';

export function renderProfile(portal) {
  page({ portal, title: 'Profile', subtitle: 'The account you are signed in with.' },
    async ({ host, me }) => {
      const person = me?.person || {};

      mount(host, [
        card('You', null, facts([
          ['Name', person.name || '—'],
          ['Email', person.email || '—'],
          [portal === 'staff' ? 'Console' : 'Business', me?.enterprise?.name || (portal === 'staff' ? 'Platform' : '—')],
          ['Signed in as', badge(me?.actorKind === 'staff' ? 'platform staff' : 'employee',
            me?.actorKind === 'staff' ? 'warn' : 'info')],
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
         * be sold, printed in a portal where nobody can buy them. The rows
         * somebody cannot act on are not theirs to see; "why can I not do X"
         * is answered by the colleague who owns the roles, and the screen
         * says so in a line.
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

        mount(host, [
          el('p.page-sub', mine.length === 0
            ? 'You hold none. What you can reach in this console is decided by your staff roles instead.'
            : `${mine.length} in all. They come from the roles you have been given — ask an owner to change them.`),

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
                    el('span.permtick', { 'aria-hidden': 'true' }, '✓'),
                    'Yes',
                  ]),
                  el('span.permwhat', permission.description),
                ]))),
            )),
        ]);
      });
    });
}
