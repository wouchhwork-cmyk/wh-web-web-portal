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

import { el, mount, form, field, note, landOn } from './ui.js';
import { followBrowserChrome } from './theme.js';
import { makeSession } from './session.js';
import { CONFIG } from './config.js';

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
  { href: '/blog.html', text: 'Writing' },
  { href: '/contact.html', text: 'Contact' },
];

/**
 * `home` is where the in-page anchors live. On a legal page they have to point
 * back at the landing page rather than at a section this page does not have.
 */
/**
 * THE FIRST THING IN THE TAB ORDER, AND INVISIBLE UNTIL IT IS NEEDED.
 *
 * Every public page repeats the same header and the same seven nav links.
 * Somebody on a keyboard or a screen reader walked all of them on every
 * page, on all fourteen, because there was no way past — WCAG 2.4.1 Bypass
 * Blocks, Level A, and the one failure on this site that costs a real
 * person real time on every single visit.
 *
 * `.sr-only` already reveals itself on `:focus-visible` (base.css), so this
 * is the link and nothing else. It is paired with the <main id="main"> each
 * page now wraps its content in: a skip link that lands nowhere is worse
 * than none, because it reports success and does nothing.
 */
export function skipLink() {
  return el('a.sr-only', { href: '#main', text: 'Skip to the main content' });
}

/**
 * A PUBLIC PAGE: skip link, bar, <main>, footer.
 *
 * Takes the array a page was already passing to `mount` — bar first,
 * footer last, content in between — and puts the content inside the
 * landmark the skip link points at. Doing it here rather than at fourteen
 * call sites is the difference between one shape to get right and fourteen
 * chances to leave one out, which is how all fourteen came to be missing it
 * in the first place.
 *
 * The bar stays outside <main> because it is not main content, and the
 * footer stays outside for the same reason — a <main> that swallows the
 * site chrome is a landmark that tells a screen reader nothing.
 */
export function sitePage(parts) {
  /* The public pages have no theme control — they follow the machine — but
     they are the ones somebody opens on a phone, so they are the ones whose
     address bar was staying white over a dark page. */
  followBrowserChrome();
  const flat = [].concat(parts).filter(Boolean);
  const bar = flat[0];
  const foot = flat.at(-1);
  const body = flat.slice(1, -1);
  return [skipLink(), bar, el('main', { id: 'main' }, body), foot];
}

export function siteTopBar({ home = '/' } = {}) {
  const current = makeSession('enterprise').get();

  return el('header.topbar', [
    el('div.wrap', [
      /* The mark is the wordmark's first letter drawn as a tile, so a screen
         reader that reads both announces the link as "WWouchh". It is a
         picture of the W that follows it, and pictures of text are hidden. */
      el('a.logo', { href: home }, [
        el('span.mark', { 'aria-hidden': 'true', text: 'W' }),
        el('span', 'Wouchh'),
      ]),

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
            el('a.btn.solid', { href: '/app/today.html', text: 'Go to your portal' }),
            el('a.btn.plain.signout', { href: '/signin.html?signout=1', text: 'Sign out' }),
          ]
        : [
            /*
             * Three actions, three weights, so the bar reads as a choice
             * rather than a row of equal buttons: Log in is for people who
             * already decided, the demo is for people who have not, and
             * Get onboarded is the one we are asking for.
             *
             * NOT "Sign up". There is no account to create from out here any
             * more — that door leads to a form that asks us to call them. A
             * button that promises an account and delivers a waiting list is
             * the kind of small lie a person notices.
             */
            el('a.btn.plain', { href: '/signin.html', text: 'Log in' }),
            el('a.btn.line.demo', { href: '/demo.html', text: 'Book a free demo' }),
            el('a.btn.solid', { href: '/signup.html', text: 'Get onboarded' }),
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
      { href: '/blog.html', text: 'Writing' },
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
      { href: '/signup.html', text: 'Get onboarded' },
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
          el('a.logo', { href: '/' }, [
            el('span.mark', { 'aria-hidden': 'true', text: 'W' }),
            el('span', 'Wouchh'),
          ]),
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
 * The "write to us instead" line above a form.
 *
 * THE ADDRESS IS PER KIND, and it has to be, because it is a way around the
 * form rather than a different thing from it: mail sent here should land in
 * the same queue the form would have filled. One shared address would quietly
 * undo the routing the kind exists to do.
 *
 * Returns null when a kind has no address rather than printing a broken one —
 * a form with no address beside it still works; a form beside an address that
 * bounces does not.
 */
export function writeToUsInstead(kind, lead) {
  const address = CONFIG.enquiryEmails?.[kind];
  if (!address) return null;
  return el('p.contact-direct', [
    lead,
    el('a', { href: `mailto:${address}`, text: address }),
  ]);
}

/**
 * A public page that asks for something: Contact and Careers today.
 *
 * ONE HELPER FOR BOTH because the parts that differ are the fields and the
 * words, and the parts that are easy to get wrong are the same every time —
 * the chrome, field-level 422s, the dead button under a double-click, and
 * ending somewhere that says the thing was received. Those are written once.
 *
 * `fields` is a function of the values being re-rendered, not a static list,
 * so a failed submission comes back filled in. Losing a paragraph somebody
 * typed because one field was wrong is the oldest reason people give up on a
 * form.
 */
export function renderFormPage({ title, lead, intro, aside, fields, actionText, onSubmit, success }) {
  document.documentElement.dataset.portal = 'enterprise';
  document.title = `${title} · Wouchh`;

  const host = el('div.formcard');

  /*
   * The words above the form are an INSTRUCTION — "tell us how to reach you".
   * Once the thing is sent they are no longer true, and leaving them standing
   * over a confirmation reads as though the form is still waiting. So they
   * live in one node that the success state removes, rather than three nodes
   * scattered through the column.
   *
   * The heading stays: it still says which page this is.
   */
  const lede = el('div.formlede', [
    lead ? el('p.lead', lead) : null,
    ...(intro || []).map((part) => (part instanceof Node ? part : el('p', part))),
    aside || null,
  ]);

  /*
   * TWO COLUMNS, BECAUSE A FORM PAGE IS NOT A PROSE PAGE.
   *
   * This rendered into `article.legal` and inherited that element's 820px
   * column — which is right for Terms, where the cap is reasoned out at
   * length a few hundred lines into site.css, and wrong here. Measured at
   * 1440px, Contact put a 560px form against 880px of empty white, with
   * every word on the page in its top-left sixth. Four pages were built
   * that way: contact, careers, demo and the public help page.
   *
   * `.legal` stays, because the typography is the thing worth sharing —
   * the heading sizes, the prose measure, the link colour. `.formpage`
   * only changes the shape: the ask on one side, the form on the other,
   * collapsing to one column when there is no room for two.
   *
   * The two halves are explicit nodes rather than grid placement on the
   * existing siblings. Placing `h1`, `.formlede` and `.formcard` by line
   * number would have worked until the success state removes the lede,
   * at which point the row it occupied closes and the form moves.
   */
  mount(document.body, sitePage([
    siteTopBar(),
    el('article.legal.formpage', [
      el('div.wrap', [
        el('div.formpage-ask', [
          el('h1', title),
          lede,
        ]),
        el('div.formpage-form', [host]),
      ]),
    ]),
    siteFooter(),
  ]));

  ask();

  function ask(error, values = {}) {
    const byField = new Map((error?.details || []).map((d) => [d.field, d.issue]));
    const problem = (name) => byField.get(name) || null;

    mount(host, [
      error ? note('bad', error.message || 'Some details need fixing.') : null,
      form(
        [
          ...fields({ values, problem }),
          el('div.row', { style: 'margin-top:12px' }, [
            el('button', { type: 'submit', text: actionText }),
          ]),
        ],
        submit,
      ),
    ]);
  }

  async function submit(values, formNode) {
    /*
     * `form()` in shared/ui.js ALREADY holds this button down for the length of
     * the call — see the note there. This used to disable it a second time and
     * bail out on finding it already disabled, which it always was by then,
     * because the shared helper disables it before calling this handler. So
     * every press of this form returned on that line: no request, no error, no
     * toast, and a second press did nothing either. Six forms were dead this
     * way — contact, demo, careers, the public help page, signup, and help
     * inside the portal. All that is wanted here is the word.
     */
    const action = formNode.querySelector('button[type=submit]');
    if (action) action.textContent = 'Sending…';

    try {
      const result = await onSubmit(values);
      lede.remove();
      mount(host, success(result));
      landOn(host);
    } catch (err) {
      ask(err, values);
    }
  }
}

/**
 * A page of prose with the site's chrome around it — Privacy and Terms today.
 * `sections` is [heading, ...paragraphs-or-nodes].
 */
export function renderLegalPage({ title, updated, intro, sections, notice }) {
  document.documentElement.dataset.portal = 'enterprise';
  document.title = `${title} · Wouchh`;

  mount(document.body, sitePage([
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
  ]));
}
