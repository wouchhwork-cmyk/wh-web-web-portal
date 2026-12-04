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

/**
 * Each of these is its own page now, not a jump to a strip of the home page.
 *
 * A nav item that scrolls rather than navigates has no URL to send anybody,
 * nothing to put in a search result, and nowhere for the content to grow — all
 * three of which are reasons these became pages.
 */
export const SECTIONS = [
  { href: '/about.html', text: 'About' },
  { href: '/products.html', text: 'Products' },
  { href: '/contact.html', text: 'Contact' },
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

      el('nav', SECTIONS.map((section) =>
        el('a', {
          href: section.href,
          text: section.text,
          // So the page you are on is marked, the same way the portal's nav does it.
          'aria-current': location.pathname === section.href ? 'page' : null,
        }))),

      el('div.spacer'),

      /* Somebody already signed in should not be sold to. */
      el('div.account', current?.me
        ? [
            el('span', { text: current.me.enterprise?.name || 'Signed in', style: 'font-size:13px;color:var(--ink-faint)' }),
            el('a.btn.solid', { href: '/pages/overview.html', text: 'Go to your portal' }),
            el('a.btn.plain', { href: '/signin.html?signout=1', text: 'Sign out' }),
          ]
        : [
            /*
             * Three actions, three weights, so the bar reads as a choice
             * rather than a row of equal buttons: Log in is for people who
             * already decided, the demo is for people who have not, and Sign
             * up is the one we are asking for.
             */
            el('a.btn.plain', { href: '/signin.html', text: 'Log in' }),
            el('a.btn.line.demo', { href: '/demo.html', text: 'Book a free demo' }),
            el('a.btn.solid', { href: '/signup.html', text: 'Sign up' }),
          ]),
    ]),
  ]);
}

const COLUMNS = [
  {
    heading: 'Product',
    links: [
      { href: '/about.html', text: 'About' },
      { href: '/products.html', text: 'Products' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { href: '/careers.html', text: 'Careers' },
      { href: '/contact.html', text: 'Contact' },
      { href: '/help.html', text: 'Help' },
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
          el('p', 'New age products for new age brands.'),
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
 * A page that exists but has not been written.
 *
 * DELIBERATELY SAYS SO. The alternative — a heading with nothing under it — is
 * indistinguishable from a page that failed to load, and somebody always
 * reports it as a bug. This says the words are coming and offers the way on.
 */
export function renderStubPage({ title, lead }) {
  document.documentElement.dataset.portal = 'enterprise';
  document.title = `${title} · Wouchh`;

  mount(document.body, [
    siteTopBar(),
    el('article.legal.stub', [
      el('div.wrap', [
        el('h1', title),
        lead ? el('p.lead', lead) : null,
        el('div.note.warn', { style: 'max-width:60ch' },
          'Not written yet. This page exists so the link works and so there is somewhere for the content to go.'),
        el('p', { style: 'margin-top:20px' }, [
          el('a.btn.line', { href: '/', text: '← Back to the home page' }),
        ]),
      ]),
    ]),
    siteFooter(),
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
