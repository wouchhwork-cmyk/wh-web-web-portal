/**
 * The public site's chrome: the top bar and the footer.
 *
 * Extracted the moment there was a second public page. Three copies of a footer
 * is how a Privacy link ends up on two pages out of three, and the page that
 * misses it is always the one somebody actually needs it on.
 *
 * These are the pages a visitor sees BEFORE signing in. Everything behind the
 * sign-in uses `shell.js` instead, which is a different job: that one filters
 * its nav by permission, this one has nothing to filter.
 */

import { el, mount } from './ui.js';
import { makeSession } from './session.js';

export const SECTIONS = [
  { id: 'about', text: 'About' },
  { id: 'products', text: 'Products' },
  { id: 'contact', text: 'Contact' },
];

/**
 * `home` is where the in-page anchors live. On a legal page they have to point
 * back at the landing page rather than at a section this page does not have.
 */
export function siteTopBar({ home = '/' } = {}) {
  const current = makeSession('enterprise').get();

  return el('header.topbar', [
    el('div.wrap', [
      el('a.logo', { href: home }, [el('span.mark', 'W'), el('span', 'Wouchh')]),

      el('nav', SECTIONS.map((s) => el('a', { href: `${home}#${s.id}`, text: s.text }))),

      el('div.spacer'),

      /* Somebody already signed in should not be sold to. */
      el('div.account', current?.me
        ? [
            el('span', { text: current.me.enterprise?.name || 'Signed in', style: 'font-size:13px;color:var(--ink-faint)' }),
            el('a.btn.solid', { href: '/pages/overview.html', text: 'Go to your portal' }),
            el('a.btn.plain', { href: '/signin.html?signout=1', text: 'Sign out' }),
          ]
        : [
            el('a.btn.line', { href: '/signin.html', text: 'Log in' }),
            el('a.btn.solid', { href: '/signup.html', text: 'Sign up' }),
          ]),
    ]),
  ]);
}

const COLUMNS = [
  {
    heading: 'Product',
    links: [
      { href: '/#about', text: 'About' },
      { href: '/#products', text: 'Products' },
      { href: '/#how', text: 'How it works' },
      { href: '/#limits', text: 'What it will not do' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { href: '/careers.html', text: 'Careers' },
      { href: '/#contact', text: 'Contact' },
    ],
  },
  {
    heading: 'Account',
    links: [
      { href: '/signin.html', text: 'Log in' },
      { href: '/signup.html', text: 'Sign up' },
      { href: '/accept-invite.html', text: 'Accept an invitation' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { href: '/privacy.html', text: 'Privacy' },
      { href: '/terms.html', text: 'Terms & conditions' },
    ],
  },
];

export function siteFooter() {
  return el('footer.sitefoot', [
    el('div.wrap', [
      el('div.footgrid', [
        el('div.footbrand', [
          el('a.logo', { href: '/' }, [el('span.mark', 'W'), el('span', 'Wouchh')]),
          el('p', 'Everything being said about your business, in one place — read, understood and answered.'),
        ]),
        ...COLUMNS.map((column) =>
          el('div.footcol', [
            el('h4', column.heading),
            el('ul', column.links.map((link) => el('li', [el('a', { href: link.href, text: link.text })]))),
          ]),
        ),
      ]),

      el('div.footbar', [
        // Taken from the clock, so a stale year is not a thing anyone has to remember.
        el('span', `© ${new Date().getFullYear()} Wouchh`),
        el('div.spacer'),
        el('a', { href: '/privacy.html', text: 'Privacy' }),
        el('span.sep', '·'),
        el('a', { href: '/terms.html', text: 'Terms' }),
      ]),
    ]),
  ]);
}

/**
 * A page of prose with the site's chrome around it — Privacy and Terms today.
 * `sections` is [heading, ...paragraphs-or-nodes].
 */
export function renderLegalPage({ title, updated, intro, sections, notice }) {
  document.documentElement.dataset.portal = 'enterprise';
  document.title = `${title} · Wouchh`;

  mount(document.body, [
    siteTopBar(),
    el('article.legal', [
      el('div.wrap', [
        el('h1', title),
        el('p.updated', `Last updated ${updated}`),
        notice ? el('div.note.warn', { style: 'max-width:70ch' }, notice) : null,
        intro ? el('p.lead', intro) : null,
        ...sections.flatMap(([heading, ...body]) => [
          el('h2', heading),
          ...body.map((part) => (part instanceof Node ? part : el('p', part))),
        ]),
      ]),
    ]),
    siteFooter(),
  ]);
}
