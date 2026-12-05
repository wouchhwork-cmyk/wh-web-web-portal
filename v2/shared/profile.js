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
         * Grouped by the noun they act on, not listed flat. Forty codes in one
         * column is a list nobody reads to the end; "conversations: four of
         * five" is a sentence somebody can check against what they expected.
         */
        const groups = new Map();
        for (const permission of catalogue) {
          const resource = permission.code.split('.')[0];
          if (!groups.has(resource)) groups.set(resource, []);
          groups.get(resource).push(permission);
        }

        mount(host, [
          el('p.page-sub', held.size === 0
            ? 'You hold none of these. What you can reach in this console is decided by your staff roles instead.'
            : `You hold ${held.size} of ${catalogue.length}. They come from the roles you have been given — ask an owner to change them.`),

          /*
           * The whole catalogue, not only what you hold. "Why can I not do X"
           * is the question this page exists for, and a list of what you CAN
           * do never answers it — the missing row is the answer.
           */
          /*
           * THE DESCRIPTION AND A YES, AND NOTHING ELSE ON THE ROW.
           *
           * `conversations.moderate` is the name the API uses and the name an
           * owner needs when they are editing a role; it is not an answer to
           * "may I delete a comment". Printing both put a column of jargon
           * between the question and its answer, on the one screen somebody
           * opens precisely because they do not know the vocabulary.
           *
           * The code still exists on the Team screen, where roles are built
           * and the exact string is the point.
           */
          ...[...groups].map(([resource, permissions]) =>
            card(
              label(resource),
              `${permissions.filter((p) => held.has(p.code)).length} of ${permissions.length}`,
              el('ul.permlist', permissions.map((permission) =>
                el(`li${held.has(permission.code) ? '.has' : ''}`, [
                  /* A word beside the tick, not a tick alone: a column read
                   * by shape or hue alone is a column some people cannot
                   * read, and "✓" and "✗" are one stray pixel apart. */
                  el('span.permmark', [
                    el('span.permtick', { 'aria-hidden': 'true' }, held.has(permission.code) ? '✓' : '✕'),
                    held.has(permission.code) ? 'Yes' : 'No',
                  ]),
                  el('span.permwhat', permission.description),
                ]))),
            )),
        ]);
      });
    });
}
