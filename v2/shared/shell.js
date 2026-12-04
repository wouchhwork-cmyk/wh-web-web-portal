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

import { el, mount, badge } from './ui.js';
import { usingFixtures } from './data/index.js';

/**
 * need: a permission code, an array (any of), or null for "always".
 * feature: an entitlement key the business must hold, or null.
 */
export const ENTERPRISE_NAV = [
  { href: 'pages/overview.html', text: 'Overview', need: null, feature: null },
  { href: 'pages/inbox.html', text: 'Inbox', need: 'conversations.view', feature: 'inbox' },
  { href: 'pages/customers.html', text: 'Customers', need: 'customers.view', feature: null },
  { href: 'pages/posts.html', text: 'Posts', need: 'posts.view', feature: null },
  { href: 'pages/rewards.html', text: 'Rewards', need: 'rewards.view', feature: 'rewards' },
  { href: 'pages/connections.html', text: 'Channels', need: 'connections.view', feature: null },
  { href: 'pages/team.html', text: 'Team', need: ['employees.view', 'roles.view'], feature: null },
  { href: 'pages/ai-calls.html', text: 'Assistant activity', need: 'enterprise.view', feature: 'assistant' },
  { href: 'pages/settings.html', text: 'Settings', need: 'enterprise.view', feature: null },
];

export const STAFF_NAV = [
  { href: 'pages/overview.html', text: 'Overview' },
  { href: 'pages/businesses.html', text: 'Businesses' },
  { href: 'pages/ai-credentials.html', text: 'AI keys' },
  { href: 'pages/platform-ai.html', text: 'Assistant defaults' },
  { href: 'pages/model-health.html', text: 'Model health' },
  { href: 'pages/rate-limits.html', text: 'Rate limits' },
  { href: 'pages/staff.html', text: 'Staff' },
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
 * Renders the chrome and returns the element pages draw into.
 *
 * Links are ABSOLUTE, because each portal is served at the root of its own
 * origin — a separate domain in production and a separate port in development.
 * Relative paths would have to climb out of that root to reach `shared/`, which
 * the server correctly refuses.
 */
export function renderShell({ portal, me, title, subtitle, actions }) {
  document.documentElement.dataset.portal = portal;
  document.title = `${title} · ${portal === 'staff' ? 'Platform' : me?.enterprise?.name || 'Portal'}`;

  const items = (portal === 'staff' ? STAFF_NAV : ENTERPRISE_NAV).filter((i) => allowed(i, me));
  const here = location.pathname.split('/').pop();

  const nav = el(
    'nav',
    items.map((item) =>
      el('a', {
        href: `/${item.href}`,
        text: item.text,
        'aria-current': item.href.endsWith(here) ? 'page' : null,
      }),
    ),
  );

  const side = el('aside.side', [
    el('div.brand', [
      el('span', portal === 'staff' ? 'Wouchh' : me?.enterprise?.name || 'Wouchh'),
      el('small', portal === 'staff' ? 'platform' : 'portal'),
    ]),
    nav,
    el('div.foot', [
      el('div.who', me?.enterprise?.name || (portal === 'staff' ? 'Platform console' : 'Not signed in')),
      el('div.sub', whoLine(me)),
      el('a', { href: `${SIGN_IN[portal]}?signout=1`, text: 'Sign out' }),
    ]),
  ]);

  const host = el('div');
  const main = el('main.main', [
    /*
     * The staff banner. Staff reach every business's data; a person who
     * forgets which console they are in is the failure mode worth a permanent
     * bar rather than a dismissible one.
     */
    portal === 'staff'
      ? el('div.reach', 'Platform console — changes here affect every business.')
      : me?.actorKind === 'staff'
        ? el('div.reach', `You are in ${me?.enterprise?.name || 'a business'}'s portal as platform staff.`)
        : null,
    el('div.page-head', [
      el('h1', title),
      el('div.spacer'),
      ...[].concat(actions || []),
    ]),
    subtitle ? el('p.page-sub', subtitle) : null,
    host,
  ]);

  mount(document.body, el('div.app', [side, main]));
  if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
  return host;
}

function whoLine(me) {
  if (!me) return '';
  if (me.actorKind === 'staff' && me.enterprise) return 'platform staff · reaching in';
  if (me.actorKind === 'staff') return 'platform staff';
  return `${(me.permissions || []).length} permissions`;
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
  return current.me;
}

/** A small key/value block — used by nearly every detail screen. */
export function facts(pairs) {
  return el(
    'table',
    el(
      'tbody',
      pairs
        .filter(Boolean)
        .map(([key, value]) =>
          el('tr', [
            el('td', { text: key, style: 'color:var(--ink-faint);width:40%' }),
            el('td', value instanceof Node ? [value] : String(value ?? '—')),
          ]),
        ),
    ),
  );
}

export { badge };
