/**
 * The app chrome: sidebar, nav, who-you-are, and the page host.
 *
 * ONE SHELL, TWO PORTALS. The portal is a parameter, not a fork — the staff
 * console differs by its nav, its accent and a banner, and everything else is
 * the same code. That is the arrangement the deployment needs: two domains,
 * one body of code.
 *
 * NAV IS FILTERED BY PERMISSION, not decorated by it. A link the actor cannot
 * use is absent rather than disabled, because the two-gate model means a
 * missing permission is often a missing ENTITLEMENT — the business has not
 * bought that surface — and offering a greyed-out door to something not for
 * sale to them is worse than not mentioning it.
 *
 * This is presentation only. The server decides; the screen agrees with it.
 */

import { el, mount, badge, when, plural } from './ui.js';
import { icon } from './icons.js';
import { themeControl, followBrowserChrome } from './theme.js';
import { commandBar, commandTrigger } from './command.js';
import { drawer } from './drawer.js';
import { data, usingFixtures } from './data/index.js';
import { makeSession } from './session.js';
import { CONFIG } from './config.js';
import { fixtureChip, narrow } from './asrole.js';

/**
 * need: a permission code, an array (any of), or null for "always".
 * feature: an entitlement key the business must hold, or null.
 */
/*
 * WHAT THE EYE IS, AND NOTHING ELSE. Rewards and Assistant activity came out:
 * neither is part of the product a business buys today, and a nav entry for
 * something not on sale is a door to a room nobody paid for — either it 403s,
 * or worse, it works and sets an expectation we then have to take back.
 *
 * The API still has both. The fixtures still answer for both. It is the
 * PORTAL that stopped offering them, which is the same shape as the self-serve
 * signup: one list here decides, and putting either back is this line.
 */
/*
 * THE NAV IS THE PRODUCT'S ARGUMENT, IN ORDER.
 *
 * Today, Signals, Inbox, People is signal → cohort → thread → person: the
 * four altitudes somebody works at, top down. An inbox-first nav would say
 * the product is an inbox, and the whole pitch is that it is not — you are
 * meant to arrive at a thread having already been told why it matters.
 *
 * Everything below the team is housekeeping and sits below a rule.
 */
/**
 * The enterprise nav, in four groups.
 *
 * THE GROUPS ARE THE PRODUCT ARGUMENT, not tidying. Sixteen flat links is a
 * list somebody scans once and then navigates by muscle memory, which means
 * the screens at the bottom are never found. Four headings say what kind of
 * question each screen answers:
 *
 *   WORK          something is waiting for you. Changes hourly. Every row is
 *                 a door, and the person who lives here opens the tab six
 *                 times a day.
 *   INTERACTIONS  the raw material, as it arrived \u2014 everything said to us and
 *                 about us, in the shape it was said in \u2014 and the one tool
 *                 you answer it with.
 *   MEASURE       nothing here needs you today. Changes weekly, compares
 *                 periods, and exists to be shown to somebody else.
 *   YOUR TEAM     the three questions about people, which are one subject:
 *                 what each person is carrying, what they may do, and what
 *                 they did.
 *   SET UP        you touch it twice a year and need to find it instantly.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * TWO SCREENS WERE IN THE WRONG GROUP, AND THE GROUPS' OWN DEFINITIONS SAY SO.
 *
 * SAVED REPLIES WAS UNDER SET UP, which this comment defines as "you touch it
 * twice a year". It is touched several times a day, from inside a composer,
 * by the people who never open Set up at all. Nothing about it is
 * configuration: it is the words a team answers with, and it belongs beside
 * the four screens where those words get used. So Interactions is no longer
 * only the raw material; it is the raw material and the thing you answer it
 * with, which is what somebody standing in it is actually doing.
 *
 * TEAM AND WORKLOAD WERE IN DIFFERENT GROUPS and are one subject. Workload
 * sat under Measure and Team under Set up, so "Sam is carrying twenty-three
 * and I want to know what he is allowed to do" crossed a group boundary and
 * a page — and the Workload screen's own closing line is a link to Team.
 *
 * ACTIVITY LOG CAME WITH THEM, for the same test. It was under Set up and it
 * is not a setting: it is consulted when something has gone wrong, which is
 * not a twice-a-year rhythm. With the other two it completes a triad that
 * reads as one sentence — what each person is CARRYING, what they MAY DO,
 * what they DID. It is also the screen that sells the permissions, and it was
 * filed below Billing.
 *
 * INBOX MOVED OUT OF WORK AND INTO INTERACTIONS, which looks like a demotion
 * and is not. Work is the product's opinion about what matters — a briefing,
 * ranked signals, offers by value. Interactions is the evidence underneath
 * it, unranked and unjudged: every story, every mention, every comment, in
 * the order it happened. The inbox was always the second kind of screen, and
 * sitting it beside Today implied the two were alternatives when one is the
 * argument and the other is the source.
 *
 * Today and Dashboard being in different groups is the whole point: they are
 * not duplicates, they have different readers and different clocks. Putting a
 * weekly trend next to an urgent queue is how this category produces screens
 * that are too slow to act on and too urgent to measure.
 */
export const ENTERPRISE_NAV = [
  { href: 'app/today.html', text: 'Today', need: null, feature: null, group: 'Work', icon: 'wh-today' },
  { href: 'app/signals.html', text: 'Signals', need: 'conversations.view', feature: null, group: 'Work', icon: 'wh-signal' },
  { href: 'app/partnerships.html', text: 'Partnerships', need: 'conversations.view', feature: 'partnerships', group: 'Work', icon: 'wh-partnership' },
  /*
   * NO "PEOPLE" TAB, and the capability is not the reason to have one.
   *
   * We can build a browsable directory of everybody who has ever spoken to
   * the business — the data is all here — and this product does not offer
   * one. A list of people you can sort by follower count is a different
   * product with a different relationship to the people in it, and nothing
   * on it answers a question somebody actually has at nine in the morning.
   *
   * The PERSON page stays and is reached the way the question is actually
   * asked: from a handle on something they did. The one genuinely useful
   * number the list carried — how many people are behind all this, and how
   * many of them are waiting — is on Today, where it changes what you do.
   */

  { href: 'app/story-mentions.html', text: 'Story mentions', need: 'conversations.view', feature: 'inbox', group: 'Interactions', icon: 'wh-story' },
  { href: 'app/mentions.html', text: 'Mentions', need: 'conversations.view', feature: 'inbox', group: 'Interactions', icon: 'at-sign' },
  { href: 'app/posts.html', text: 'Our posts', need: 'conversations.view', feature: 'inbox', group: 'Interactions', icon: 'grid-3x3' },
  { href: 'app/inbox.html', text: 'Inbox', need: 'conversations.view', feature: 'inbox', group: 'Interactions', icon: 'inbox' },
  /*
   * AFTER THE FOUR SCREENS IT COLLECTS FROM, before the one it is most
   * likely to be confused with.
   *
   * NOT CALLED "SAVED". Saved replies is one line below this and is a
   * completely different thing \u2014 a library of text to send. Two items in one
   * group opening with the same word is the collision the naming rules here
   * exist to stop, so this is Starred and its control is a star. The word and
   * the mark agree, and neither collides with anything else in the product.
   */
  { href: 'app/starred.html', text: 'Starred', need: 'conversations.view', feature: 'inbox', group: 'Interactions', icon: 'star' },
  /* Last in the group, after the four screens it is used from. Somebody
   * looks for it beside the box they put it in, not under Settings. */
  { href: 'app/replies.html', text: 'Saved replies', need: 'replies.view', feature: 'saved_replies', group: 'Interactions', icon: 'message-square-text' },

  { href: 'app/dashboard.html', text: 'Dashboard', need: 'conversations.view', feature: null, group: 'Measure', icon: 'chart-column' },
  { href: 'app/account.html', text: 'Your account', need: 'connections.view', feature: null, group: 'Measure', icon: 'building-2' },

  /* CARRYING, MAY DO, DID \u2014 in that order, because that is the order the
   * questions arrive in: somebody is overloaded, so what are they allowed to
   * hand on, and what has already been done about it. */
  { href: 'app/workload.html', text: 'Workload', need: 'employees.view', feature: 'employees', group: 'Your team', icon: 'wh-workload' },
  { href: 'app/team.html', text: 'Team', need: ['employees.view', 'roles.view'], feature: null, group: 'Your team', icon: 'users' },
  { href: 'app/audit.html', text: 'Activity log', need: 'enterprise.view', feature: null, group: 'Your team', icon: 'scroll-text' },

  { href: 'app/connections.html', text: 'Connected accounts', need: 'connections.view', feature: null, group: 'Set up', icon: 'plug' },
  { href: 'app/billing.html', text: 'Billing', need: 'billing.view', feature: null, group: 'Set up', icon: 'credit-card' },
  { href: 'app/settings.html', text: 'Settings', need: 'enterprise.view', feature: null, group: 'Set up', icon: 'settings' },
];

export const STAFF_NAV = [
  { href: 'app/overview.html', text: 'Overview', icon: 'activity' },
  { href: 'app/businesses.html', text: 'Businesses', icon: 'building' },
  { href: 'app/ai-credentials.html', text: 'AI keys', icon: 'key-round' },
  { href: 'app/platform-ai.html', text: 'Assistant defaults', icon: 'brain' },
  { href: 'app/model-health.html', text: 'Model health', icon: 'heart-pulse' },
  { href: 'app/rate-limits.html', text: 'Rate limits', icon: 'gauge' },
  { href: 'app/staff.html', text: 'Staff', icon: 'users' },
];

function allowed(item, me) {
  if (item.need) {
    const codes = [].concat(item.need);
    const held = new Set(me?.permissions || []);
    if (!codes.some((code) => held.has(code))) return false;
  }
  if (item.feature && me?.features && !me.features.includes(item.feature)) return false;
  return true;
}

/**
 * Where each portal's sign-in lives.
 *
 * The business's domain has a LANDING page at its root and signs in one level
 * in. Ours has no landing page at all — there is nothing to market to somebody
 * who should not have found it — so its root is the sign-in itself.
 */
const SIGN_IN = { enterprise: '/signin.html', staff: '/index.html' };

/**
 * Where the brand takes you: each portal's own first screen.
 *
 * The logo going home is the oldest convention on the web and the one people
 * reach for without deciding to — so it has to go somewhere, and the only
 * right answer is the screen they landed on when they signed in.
 */
const HOME = { enterprise: '/app/today.html', staff: '/app/overview.html' };

/**
 * Who you are, top right, with the things you do to yourself.
 *
 * SEPARATE FROM THE NAV ON PURPOSE. The sidebar is the product; this is the
 * account. Mixing "Sign out" into a list of screens is how somebody leaves by
 * accident, and keeping identity in the corner is where every person who has
 * used software before will look for it.
 *
 * It closes on focusout via `relatedTarget` rather than `document.activeElement`
 * — during a focusout the active element is usually `body`, so the obvious
 * test shuts the menu the instant you click an item inside it.
 */
function accountMenu({ portal, me }) {
  const person = me?.person || {};
  /*
   * The business's name is the fallback, not the word "Signed in". A session
   * stored before this field existed still renders something true, and "SI"
   * in the avatar with "Signed in" beside it looks like a bug rather than an
   * older session.
   */
  const name = person.name
    || (portal === 'staff' ? 'Platform staff' : me?.enterprise?.name || 'Your account');

  const panel = el('div.acct-panel', { hidden: true, role: 'menu' }, [
    el('div.acct-head', [
      el('strong', name),
      person.email ? el('span', person.email) : null,
      el('span', portal === 'staff'
        ? 'Platform console'
        : me?.enterprise?.name || 'No business'),
    ]),
    el('div.acct-items', [
      el('a', { href: '/app/profile.html', text: 'Profile', role: 'menuitem' }),
      el('a', { href: '/app/permissions.html', text: 'Permissions', role: 'menuitem' }),
      /*
       * The IN-PORTAL help page, not the public one. `/help.html` wears the
       * marketing chrome and invites a signed-in person to create the account
       * they already have. The staff console has neither page and needs
       * neither — the people in it are the help — so the item is absent there
       * rather than a dead link.
       */
      portal === 'enterprise'
        ? el('a', { href: '/app/help.html', text: 'Help', role: 'menuitem' })
        : null,
    ]),
    el('div.acct-items.last', [
      el('a.danger', { href: `${SIGN_IN[portal]}?signout=1`, text: 'Sign out', role: 'menuitem' }),
    ]),
  ]);

  const toggle = el('button.acct-toggle', {
    type: 'button',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false',
  }, [
    el('span.acct-avatar', { 'aria-hidden': 'true' }, initials(name)),
    el('span.acct-who', [
      el('span.acct-name', name),
      el('span.acct-role', whoLine(me)),
    ]),
    el('span.acct-caret', { 'aria-hidden': 'true' }, '▾'),
  ]);

  const root = el('div.acct', [toggle, panel]);

  const setOpen = (open) => {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.onmousedown = (event) => { event.preventDefault(); setOpen(panel.hidden); toggle.focus(); };
  toggle.onclick = (event) => event.preventDefault();
  toggle.onkeydown = (event) => {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      panel.querySelector('a')?.focus();
    }
    if (event.key === 'Escape') setOpen(false);
  };
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { setOpen(false); toggle.focus(); }
  });
  root.addEventListener('focusout', (event) => {
    if (!root.contains(event.relatedTarget)) setOpen(false);
  });

  return root;
}

function initials(name) {
  return String(name).trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || '?';
}

/**
 * The notice bar above every screen.
 *
 * COLLAPSIBLE AS A WHOLE, DISMISSIBLE ONE AT A TIME, and the difference
 * matters. Collapsing says "not now" and keeps the count in view; dismissing
 * says "dealt with" and takes the row away. A bar that only offered the second
 * forces a choice between reading it and losing it.
 *
 * NOT EVERYTHING CAN BE DISMISSED. A channel whose token has expired is not
 * news, it is a broken integration: swiping it away would hide the reason
 * nothing is arriving. Those rows have no dismiss control at all rather than
 * one that refuses — a button that does nothing is worse than no button.
 *
 * Dismissals live in sessionStorage, which is the honest scope for a
 * prototype: they survive navigation, and they are gone next time, so nothing
 * here can permanently hide a notice that the API will have to own properly.
 *
 * ON THE LANDING SCREEN ONLY — `page({ notices: true })`, which the dashboard
 * and the staff overview set and nothing else does. A bar repeated above
 * every screen is a bar that is in the way on nine of them and read on none:
 * you arrive, you take it in, and from then on it is furniture between you
 * and the thing you navigated to. Once is where it is read.
 */
function noticeBar(portal) {
  const bar = el('section.notices', { hidden: true, 'aria-label': 'Notifications' });
  const key = `v2.notices.${portal}.dismissed`;

  const dismissed = () => new Set(JSON.parse(sessionStorage.getItem(key) || '[]'));
  const dismiss = (refId) => {
    const set = dismissed();
    set.add(refId);
    sessionStorage.setItem(key, JSON.stringify([...set]));
  };

  let collapsed = sessionStorage.getItem(`v2.notices.${portal}.collapsed`) === '1';

  data.notifications.list(portal).then((all) => paint(all));

  function paint(all) {
    const live = all.filter((n) => !dismissed().has(n.refId));
    if (live.length === 0) { bar.hidden = true; return; }
    bar.hidden = false;

    const worst = live.some((n) => n.tone === 'bad') ? 'bad'
      : live.some((n) => n.tone === 'warn') ? 'warn' : 'info';

    /* `mount` rather than `replaceChildren`: the Show/Hide toggle below is
     * inside the thing being replaced, so pressing it destroyed it and the
     * keyboard fell to <body>. `mount` is where the floor under that lives. */
    mount(bar,
      el('div.notices-head', [
        el(`span.notices-pip.${worst}`, { 'aria-hidden': 'true' }),
        el('strong', live.length === 1 ? '1 notification' : `${live.length} notifications`),
        el('div.spacer'),
        el('button.notices-toggle', {
          type: 'button',
          'data-keep': 'notices-toggle',
          'aria-expanded': String(!collapsed),
          text: collapsed ? 'Show' : 'Hide',
          onclick: () => {
            collapsed = !collapsed;
            sessionStorage.setItem(`v2.notices.${portal}.collapsed`, collapsed ? '1' : '0');
            paint(all);
          },
        }),
      ]),

      collapsed ? null : el('ul.notices-list', live.map((n) =>
        el(`li.notice.${n.tone}`, [
          /* The tone in words, beside the colour that repeats it. */
          el(`span.notice-tag.${n.tone}`, n.toneLabel),
          el('div.notice-body', [
            el('strong', n.title),
            el('p', n.body),
            el('span.notice-when', when(n.at)),
          ]),
          n.action ? el('a.notice-go', { href: n.action.href, text: n.action.text }) : null,
          n.dismissible
            ? el('button.notice-x', {
                type: 'button',
                title: 'Dismiss',
                'aria-label': `Dismiss: ${n.title}`,
                text: '×',
                onclick: () => { dismiss(n.refId); paint(all); },
              })
            : null,
        ]))),
    );
  }

  return bar;
}

/**
 * Renders the chrome and returns the element pages draw into.
 *
 * Links are ABSOLUTE, because each portal is served at the root of its own
 * origin — a separate domain in production and a separate port in development.
 * Relative paths would have to climb out of that root to reach `shared/`, which
 * the server correctly refuses.
 */
/**
 * Renames a page once the thing it is about has arrived.
 *
 * A detail screen cannot know its own name before the fetch returns, and the
 * frame is drawn first so nothing jumps. The placeholder was then never
 * replaced, so the person page carried the heading "A person" above a card
 * reading @aisha.noor, and every one of them was called "A person" in the
 * browser's history and in a bookmark. The heading is the one place a page
 * says what it is; leaving it generic throws that away.
 */
export function setTitle(text, subtitle) {
  const h1 = document.querySelector('.masthead h1');
  if (h1) h1.textContent = text;
  const tail = document.title.split(' · ').slice(1).join(' · ');
  document.title = tail ? `${text} · ${tail}` : text;

  /*
   * AND THE LINE UNDER IT, which is the half this was missing.
   *
   * A detail screen that shares a file with its index inherits the index's
   * standfirst: the platform console renamed its heading to one business and
   * went on saying "Every tenant on the platform" underneath it. A heading
   * and a subtitle disagreeing about what you are looking at is worse than
   * either being generic, because one of them is now wrong.
   *
   * `undefined` leaves it alone — most callers only have a name — and an
   * empty string takes the line away, for a subject whose name says the
   * whole of it.
   */
  if (subtitle === undefined) return;
  const box = document.querySelector('.masthead-t');
  if (!box) return;
  const line = box.querySelector('.standfirst');
  if (!subtitle) { line?.remove(); return; }
  if (line) { line.textContent = subtitle; return; }
  box.append(el('p.standfirst', subtitle));
}

/**
 * The line above a screen's name: a date, a window, a count — the context the
 * name is read in. Takes a string or an array, and draws a dot between the
 * parts rather than typing one, so the separator sits on the optical centre
 * of the line instead of on the baseline where a middot renders.
 *
 * @param {string|Array<string>} parts
 */
function eyebrowLine(parts) {
  const items = [].concat(parts).filter(Boolean);
  const out = [];
  items.forEach((part, i) => {
    if (i) out.push(el('span.kicker-sep'));
    out.push(el('span', part));
  });
  return el('div.kicker', out);
}

export function renderShell({ portal, me, title, subtitle, eyebrow, actions, notices = false }) {
  followBrowserChrome();
  document.documentElement.dataset.portal = portal;
  document.title = `${title} · ${portal === 'staff' ? 'Platform' : me?.enterprise?.name || 'Portal'}`;

  const items = (portal === 'staff' ? STAFF_NAV : ENTERPRISE_NAV).filter((i) => allowed(i, me));
  /*
   * THE WHOLE PATH, NOT THE FILE NAME.
   *
   * This compared file names with `endsWith`, which held until two screens
   * were named so that one ending contained the other: on /app/mentions.html,
   * "app/story-mentions.html".endsWith("mentions.html") is true, so Story
   * mentions lit up as the current page alongside Mentions. Two highlighted
   * rows is a nav that cannot be trusted to say where you are, and it would
   * come back the moment anybody adds "our-posts.html" beside "posts.html".
   */
  const here = location.pathname;

  /* The rule marks where the work stops and the housekeeping starts. Drawn
   * only when something is above AND below it, so a cut-down permission set
   * never leaves a line floating at the top of the nav. */
  let lastGroup = null;
  const nav = el('nav', items.flatMap((item, i) => {
    /* A heading only where the group actually changes, and never as the very
     * first thing if a cut-down permission set left only one group — a lone
     * heading over a lone link is noise. */
    const heading = item.group && item.group !== lastGroup
      && items.some((other) => other.group !== item.group)
      ? el('span.nav-group', item.group)
      : null;
    lastGroup = item.group ?? lastGroup;
    return [
      heading,
      item.rule && i > 0 && i < items.length ? el('hr.nav-rule') : null,
      /*
       * THE ICON IS DECORATION, AND THE LABEL IS THE LINK.
       *
       * Both are inside the anchor so the whole row is one target, but the
       * icon carries `aria-hidden` (see `icon()`): a screen reader that
       * announces "inbox tray, Inbox" has read the same word twice. The
       * mark is here to be found by eye at speed on a list somebody opens
       * forty times a day — the word is still what settles it.
       */
      el('a.navlink', {
        href: `/${item.href}`,
        'aria-current': `/${item.href}` === here ? 'page' : null,
      }, [
        item.icon ? icon(item.icon, { size: 16, cls: 'navlink-i' }) : null,
        el('span.navlink-t', item.text),
      ].filter(Boolean)),
    ].filter(Boolean);
  }));

  const side = el('aside.side', [
    nav,
    /*
     * Where you are, and the two ways out. Help and Sign out are here as well
     * as in the account menu because they are the two things somebody looks
     * for in both places, and the cost of two doors to each is nothing next
     * to hunting for the only one.
     *
     * NO PERMISSION COUNT. "17 permissions" was a number nobody acts on in
     * the corner where people look for a way out; it lives on the Permissions
     * page, where it is next to the list it describes.
     */
    el('div.foot', [
      /*
       * THE PROTOTYPE MARKER IS IN THE COLUMN, NOT FLOATING OVER THE PAGE.
       *
       * It used to be appended to `document.body` as a fixed pill in the
       * bottom-right corner, which cost it both of its jobs. As furniture
       * it sat on top of whatever the page had scrolled under it and took
       * 9px off a real button's hit area; the fix for that was
       * `pointer-events: none`, which then silently made it unclickable
       * when it became the door to the view-as panel. In the foot it
       * overlaps nothing at any scroll position and takes a press like
       * every other control here. `asrole.js` has the full account.
       *
       * FIRST IN THE COLUMN because it is the loudest thing in it and the
       * one fact that changes how everything above it should be read.
       */
      usingFixtures ? fixtureChip() : null,
      /*
       * THE THEME CONTROL LIVES WITH THE OTHER PREFERENCES, NOT IN THE BAR.
       *
       * It is a thing somebody touches once, maybe twice, in the life of
       * their account. Putting it in the top bar would spend the most
       * valuable strip on the screen — the one that is on every page — on a
       * control nobody uses twice, next to the two facts that must never
       * move. Down here it is findable and out of the way.
       */
      themeControl(),
      el('div.who', me?.enterprise?.name || (portal === 'staff' ? 'Platform console' : 'Not signed in')),
      /*
       * In-portal, like the one in the account menu — a Help link inside the
       * product should not drop you out of it.
       *
       * EACH CARRIES A MARK IT ALMOST NEVER SHOWS. At full width the foot is
       * words only and the icons are `display: none`; on the 56px rail the
       * words are clipped away and the marks are all there is, because
       * "Sign out" in a 43px box is two lines of text in a column built for
       * one. The span is here at every width so the accessible name is the
       * same word at every width — see the rail band in shell.css.
       */
      portal === 'enterprise'
        ? el('a', { href: '/app/help.html' }, [
            icon('circle-help', { size: 16, cls: 'footlink-i' }),
            el('span.footlink-t', 'Help'),
          ])
        : null,
      el('a', { href: `${SIGN_IN[portal]}?signout=1` }, [
        icon('log-out', { size: 16, cls: 'footlink-i' }),
        el('span.footlink-t', 'Sign out'),
      ]),
    ]),
  ]);


  /*
   * THE TOP BAR IS BUILT AFTER THE SIDEBAR, and that order is load-bearing.
   *
   * It holds the button that opens the sidebar as a drawer, and `drawer()`
   * needs the sidebar element to attach to. Written the other way round,
   * `const side` is in its temporal dead zone when the bar reaches for it
   * and the whole screen renders as one line of red error text — which is
   * exactly how it read for a minute, and is the third time this file has
   * been bitten by a `const` used above its own declaration.
   */
  /*
   * The brand and the account live in ONE BAR ACROSS THE TOP, fixed on every
   * screen — not in the sidebar's head and the page's head respectively.
   *
   * Which business you are in and which person you are are the two facts that
   * must never scroll away: they are what makes a destructive click safe to
   * make. Splitting them put the first above the nav and the second beside
   * the page title, so neither was anywhere in particular and both moved as
   * the page grew.
   *
   * It also leaves the sidebar doing one job — where to go — and the page
   * head doing one job: what this screen is and what you can do on it.
   */
  /* Built before the bar, because the bar holds the button that opens it. */
  /*
   * ══════════════════════════════════════════════════════════════════════
   *  THE WORD, WHILE THE RAIL HAS NO ROOM FOR IT
   * ══════════════════════════════════════════════════════════════════════
   *
   * Between 861 and 1180 the side is 56px and every label is clipped away
   * (see the rail band in shell.css). The accessibility tree still has the
   * words; the person looking at it has twelve marks and no names.
   *
   * So the word is hung on the row as a `title` FOR THAT BAND ONLY, and
   * taken off again the moment the words are back on the screen. Not left
   * on at every width: a tooltip that repeats a word already printed beside
   * it is the same fault as an icon that announces its own name, and this
   * file rejects that one two hundred lines up.
   *
   * It listens rather than reading the width once, because the failing case
   * is somebody dragging a window narrower — the state that would otherwise
   * be decided at load and then be wrong for the rest of the session.
   */
  const railOnly = matchMedia('(min-width: 861px) and (max-width: 1180px)');
  const markRail = () => {
    /* The prototype chip is in here too: it is built from the same mark and
     * word as the two ways out, it loses the same word in the same band,
     * and when a role is being viewed as, the word is the only thing that
     * says which one. */
    for (const row of side.querySelectorAll('.navlink, .foot a, .fixture-flag')) {
      const word = row.querySelector('.navlink-t, .footlink-t')?.textContent?.trim();
      if (railOnly.matches && word) row.setAttribute('title', word);
      else row.removeAttribute('title');
    }
  };
  markRail();
  railOnly.addEventListener('change', markRail);

  const sideToggle = drawer(side);

  const topbar = el('header.appbar', [
    sideToggle,
    el('a.brand', { href: HOME[portal], title: 'Back to the first screen' }, [
      el('span', portal === 'staff' ? 'Wouchh' : me?.enterprise?.name || 'Wouchh'),
      el('small', portal === 'staff' ? 'platform' : 'portal'),
    ]),
    /*
     * The command bar's trigger sits in the MIDDLE of the bar, between two
     * spacers, so it stays centred as the business name on the left and the
     * account on the right change width. A trigger that drifts is a target
     * the hand has to look for.
     */
    el('div.spacer'),
    commandTrigger(commandBar({ portal, navItems: items })),
    el('div.spacer'),
    accountMenu({ portal, me }),
  ]);

  /*
   * THE HOST IS A STACK, AND IT SAYS SO.
   *
   * It was a bare `el('div')` — no class, no rule — so every screen's
   * vertical rhythm came from whatever margins its own pieces happened to
   * carry. Measured: on Today the three top blocks had 14 and 16px between
   * them, and then five cards sat EDGE TO EDGE, separated by nothing but
   * their own two borders. Five cards touching is one long white slab with
   * hairlines in it, which is the opposite of what a card is for.
   *
   * One gap, owned here, matching the one `.main` already uses between the
   * page head and this. See `.page-stack` in shell.css.
   */
  const host = el('div.page-stack');
  const main = el('main.main', [
    /*
     * The staff banner. Staff reach every business's data; a person who
     * forgets which console they are in is the failure mode worth a permanent
     * bar rather than a dismissible one.
     */
    /*
     * AND NOT WHEN THE BAND ABOVE IS ALREADY SAYING IT.
     *
     * This line predates the reach-in band and was the only thing telling a
     * staff actor whose portal they were in. With the band across the top it
     * is the same alarm ringing twice, and the quieter of the two is the one
     * that says less: no reason, no way out, and a full strip of the page
     * spent on a sentence already printed forty pixels higher.
     */
    portal === 'staff'
      ? el('div.reach', 'Platform console — changes here affect every business.')
      : null,
    /*
     * THE HEADING COMES FIRST, THEN THE NOTICES.
     *
     * The bar used to sit above the page head, and on the landing screen
     * three live notices are three full-width panels: "Today" and the line
     * that says what Today is were pushed four hundred pixels down, under
     * furniture. A person arriving could not see where they had arrived.
     * Named first, then told what needs doing — which is also the order the
     * notices themselves are written in.
     */
    /*
     * THE TITLE AND ITS LINE ARE ONE BLOCK, not two siblings of the page.
     *
     * They were two children of `.main`, which lays its children out with a
     * 20px gap — so the sentence explaining a screen floated a third of the
     * way to the first card and read as a stray note rather than as the
     * screen's own subtitle. The gap between a heading and its own
     * subheading is the smallest gap on the page, not the standard one.
     */
    /*
     * THE MASTHEAD, NOT A PAGE TITLE.
     *
     * An eyebrow, the screen's name in the display face, a sentence, and a
     * rule under the lot. The rule is the part that earns its place: it
     * gives the page a top edge, which is what lets everything below it
     * drop its own borders without the screen coming apart. See
     * css/editorial.css.
     */
    el('div.masthead', [
      el('div.masthead-t', [
        eyebrow ? eyebrowLine(eyebrow) : null,
        el('h1', title),
        subtitle ? el('p.standfirst', subtitle) : null,
      ].filter(Boolean)),
      el('div.spacer'),
      ...[].concat(actions || []),
    ]),
    notices ? noticeBar(portal) : null,
    host,
  ]);

  /*
   * ══════════════════════════════════════════════════════════════════════
   *  WHOSE PORTAL THIS IS, WHEN IT IS NOT YOURS.
   * ══════════════════════════════════════════════════════════════════════
   *
   * Platform staff can be inside a business's portal — see `reach.js` and
   * the door on the staff console's business page. Every screen then looks
   * exactly like the business's own, because it IS theirs, which is the
   * point of reaching in and also the danger of it: somebody three screens
   * deep in an inbox is reading a stranger's customers' messages in a
   * window that says nothing about it.
   *
   * The account menu already carried "platform staff · reaching in" in 11px
   * grey under a name. That is the right fact in the wrong place and at the
   * wrong size: it is under a control you have to look at on purpose, and
   * it does not say WHICH business or WHY.
   *
   * So: a band across the top, above everything, carrying the business's
   * name, the reason the person typed before the door opened, and the way
   * out. It is not dismissible. The only way to stop seeing it is to stop
   * reaching in, which is the behaviour we want.
   *
   * THE BUSINESS NEVER SEES IT. `reaching` is true only for an actor whose
   * kind is `staff`, and no employee session can have one. This is our
   * chrome about our own people, drawn on their screen and on nobody
   * else's — the other side of the rule that keeps our plumbing off the
   * customer's.
   */
  const reaching = me?.actorKind === 'staff' && me?.enterprise ? reachBand(me, portal) : null;
  mount(document.body, el(`div.app${reaching ? '.reaching' : ''}`,
    [reaching, topbar, el('div.app-body', [side, main])].filter(Boolean)));
  /*
   * HERE, AND ON THE ROLE SWITCHER, AND NOWHERE ELSE.
   *
   * This flag warns somebody that the figures in front of them are invented
   * — which matters enormously on a screen where they might act on one, and
   * not at all on a screen that has no figures. It used to be appended from
   * sixteen places: every marketing page, both sign-ins, the sign-up and the
   * invite. A visitor reading the pricing page is a customer, and "Dummy
   * data" in the corner of a page selling them the product tells them the
   * product is unfinished. Nobody is signed in at a sign-in screen, so there
   * is no data there to be dummy either.
   *
   * The rule it was breaking: no product puts its own plumbing on the
   * customer's screen. An operator looking at a workload chart is not that
   * customer; a stranger reading /about is.
   */
  /*
   * THE CHIP IS `fixtureChip()`, AND FOR A WHILE IT WAS NOT.
   *
   * This line used to hand-build `el('div.fixture-flag', 'Dummy data')`
   * while still importing the helper above, which cost two things that are
   * only visible when you go looking for them. The chip is the only way
   * into the view-as panel — a plain div has no role, no tab stop and no
   * click — so the whole of `asrole.js`, the control built to look at this
   * portal with fewer permissions, was unreachable from the interface. And
   * when a role IS being viewed as, the real chip says which one, which is
   * the thing that stops a portal showing you two-thirds of itself with no
   * sign of why. Both were gone, and nothing failed.
   *
   * It is built in the sidebar foot above, now, rather than appended to the
   * body here — see the note there.
   */
  return host;
}

/**
 * The strip platform staff see across the top of somebody else's portal.
 *
 * ONE LINE, THREE FACTS: whose, why, and out. The reason is the one that
 * does the work — a support person who has forgotten why they are in a
 * stranger's inbox is the case this exists for, and it is also the sentence
 * the business is reading in their own activity log at the same moment.
 */
function reachBand(me, portal) {
  const name = me.enterprise?.name ?? 'this business';
  const why = me.reach?.reason;
  const leave = el('button.reach-out', { type: 'button', text: 'Stop reaching in' });
  leave.onclick = async () => {
    /*
     * THE LOG LINE FIRST, THEN THE SESSION. Clearing first and navigating
     * away leaves the business's log saying support arrived and never
     * left — and the one occasion that matters is the occasion somebody
     * would rather it said nothing.
     */
    try { await data.auth.stopReaching(); } catch { /* leaving must not be blockable */ }
    makeSession(portal).clear();
    window.location.assign(`${CONFIG.portals.staff}/app/businesses.html`);
  };
  return el('div.reachband', [
    icon('eye', { size: 16, cls: 'reachband-i' }),
    /*
     * IN FOUR PIECES: TWO GO AT PHONE WIDTH AND A FOURTH ARRIVES.
     *
     * The sentence is 424px set. The band also carries an icon, a gap and
     * a 114px way out, so one line of it needs about 600px of window —
     * and below that the sentence could not shrink, so the button was
     * pushed off the screen. Written as one string there is nothing CSS
     * can take away; written in parts, the prose goes and the two facts
     * stay. See `.reachband-role` in css/shell.css.
     */
    el('span.reachband-t', [
      el('span.reachband-lead', 'You are inside '),
      el('strong.reachband-who', name),
      el('span.reachband-tail', ' as Wouch staff. They can see that you are here.'),
      el('span.reachband-role', '\u00b7 Wouch staff'),
    ]),
    why ? el('span.reachband-why', ['\u201c', why, '\u201d']) : null,
    el('div.spacer'),
    leave,
  ].filter(Boolean));
}

function whoLine(me) {
  if (!me) return '';
  if (me.actorKind === 'staff' && me.enterprise) return 'platform staff · reaching in';
  if (me.actorKind === 'staff') return 'platform staff';
  const held = (me.permissions || []).length;
  return `${held} ${plural(held, 'permission')}`;
}

/**
 * Sends an unauthenticated visitor back to this portal's own sign-in.
 *
 * Per portal, never a shared one: the whole point of two entry points is that
 * a business's staff and ours never meet at the same door.
 */
export function requireSignIn(session) {
  const current = session.get();
  if (!current?.me) {
    location.replace(`${SIGN_IN[session.portal]}?next=${encodeURIComponent(location.pathname)}`);
    return null;
  }
  /*
   * NARROWED HERE, ONCE, FOR EVERY SCREEN.
   *
   * `data.me()` already applied the "view as" narrowing, but most screens
   * never call it — they take `me` from the page context, which is this. So
   * the harness was narrowing one copy of the permission list while every
   * screen read the other, and a role with no write permissions was still
   * shown every button. The whole point of the harness is to find exactly
   * that fault, so it had to be the thing it could not see.
   *
   * STILL NOT A SECURITY BOUNDARY, and nothing here pretends otherwise: the
   * real API decides the same question again, server-side, on every request.
   * This only stops the screen from offering what the server would refuse.
   */
  return { ...current.me, permissions: narrow(current.me.permissions || []) };
}

/**
 * A small key/value block — used by nearly every detail screen.
 *
 * THE KEY COLUMN IS AS WIDE AS THE KEYS, NOT 40% OF THE CARD. It used to
 * carry `width:40%` inline, which in a 1,140px card is 456 pixels of nothing
 * between "Name" and the name. Every detail screen in both portals inherited
 * that gap — Settings, Billing, Profile, a business's page in the staff
 * console — and a key/value pair that far apart stops being a pair: the eye
 * has to travel the width of a paragraph to find out what it is reading, and
 * on the rows where the value is short it lands in whitespace first.
 *
 * AND IT IS A <dl>, AFTER SPENDING A WHILE AS A <table> THAT WAS STYLED AS
 * A GRID. The sheet said `.facts { display: grid; grid-template-columns:
 * minmax(120px, auto) minmax(0, 1fr) }`, which never once applied to what
 * this function built: the grid's only child was the `<tbody>`, so the two
 * columns it describes had nothing to put in them, and `.facts .facts-v`
 * named a class the function has never written.
 *
 * What people actually saw was neither design. With the grid inert, the
 * rows fell back on the sheet's own table furniture — `tbody td` gives
 * every cell a 40px height and a hairline underneath — so six facts about
 * a business rendered as a six-row data table, ruled off like a report.
 * A list of facts is not a table of data, and the rules said it was.
 *
 * A description list says the same thing with no furniture in it, and the
 * product already had one working this way: `.parfacts` on the partnership
 * panel is a `<dl>` over `grid-template-columns: auto 1fr`. This is that,
 * so there is one shape for a key/value block and not two. The keys share
 * a right edge and the values a left one because the column is `auto`, so
 * it comes out exactly as wide as the longest key — the thing `width: 1%`
 * was the table-layout idiom for.
 */
export function facts(pairs) {
  return el(
    'dl.facts',
    pairs
      .filter(Boolean)
      .flatMap(([key, value]) => [
        el('dt.facts-k', { text: key }),
        el('dd', value instanceof Node ? [value] : String(value ?? '—')),
      ]),
  );
}

export { badge };
