/**
 * "View as" — a prototype control for looking at the portal with fewer
 * permissions than you have.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHY THIS EXISTS AT ALL.
 *
 * Every screen in the enterprise portal was built, reviewed, screenshotted
 * and signed off as OWNER, who holds all fifteen permissions. That is the one
 * account for which the permission system is invisible: when everybody has
 * everything, no gate ever closes and no mistake in a gate can show itself.
 *
 * Three classes of fault survive that, and all three were sitting in this
 * portal when this file was written:
 *
 *   1. A WRITE GATED ON A READ. `conversations.view` was the check for
 *      moving a partnership, adding a watchlist term and writing an alert
 *      rule. An Analyst — "sees everything, touches nothing" — could do all
 *      three.
 *   2. A GATE THAT IS NOT THERE. `conversations.reply` and
 *      `conversations.moderate` were never checked anywhere in the interface.
 *      The reply box was gated on whether INSTAGRAM would accept the message,
 *      which is a different question from whether this PERSON may send it.
 *   3. A LINK TO A SCREEN YOU CANNOT OPEN. The inbox offers "their history →"
 *      to everybody, and the screen behind it needs `customers.view`.
 *
 * None of those is findable by reading the code, because each one reads
 * correctly in isolation. They are findable in about forty seconds by looking
 * at the screen as somebody else, which is what this does.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THIS IS NOT A SECURITY BOUNDARY AND MUST NEVER BE MISTAKEN FOR ONE.
 *
 * It narrows what the FIXTURES hand to the browser, so the screens render as
 * that person would see them. The real API decides the same question again on
 * every request, server-side, from the session — because a permission the
 * client is trusted to enforce is a permission anybody can grant themselves
 * with a dev console. The panel says this out loud, where somebody choosing a
 * role will read it.
 *
 * It only ever subtracts. You cannot grant yourself something your account
 * does not hold, which keeps the control honest about what it is for: seeing
 * less, never more.
 */

import { el } from './ui.js';
import { PERMISSIONS, ROLES } from './data/fixtures.js';

const KEY = 'wh.v2.viewas';

/* ── the store ─────────────────────────────────────────────────────────── */

/** The permissions currently being pretended at, or null for "all of mine". */
export function viewAs() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (!raw || !Array.isArray(raw.permissions)) return null;
    return raw;
  } catch {
    return null;
  }
}

export function setViewAs(value) {
  if (value) sessionStorage.setItem(KEY, JSON.stringify(value));
  else sessionStorage.removeItem(KEY);
}

/**
 * Narrow a real permission list to the pretended one.
 *
 * INTERSECTION, NOT REPLACEMENT. The override can only remove. If a stored
 * selection names something the account does not hold — a stale entry after
 * somebody's roles changed, or a hand-edited storage key — it is dropped
 * rather than honoured, so this can never be a way to gain anything.
 */
export function narrow(actual) {
  const active = viewAs();
  if (!active) return actual;
  const held = new Set(actual);
  return active.permissions.filter((code) => held.has(code));
}

/* ── the panel ─────────────────────────────────────────────────────────── */

const PRESETS = () => ROLES.map((r) => ({ name: r.name, permissions: r.permissions }));

/**
 * The chip in the corner, which doubles as the prototype's "this is not real
 * data" marker.
 *
 * It says which role is being viewed as, because a portal that is quietly
 * showing you two-thirds of itself with no sign of why is indistinguishable
 * from a portal that is broken — and somebody will hit that an hour after
 * they forget they left this on.
 */
export function fixtureChip() {
  const active = viewAs();
  const chip = el(`div.fixture-flag${active ? '.viewing' : ''}`, {
    role: 'button',
    tabindex: '0',
    title: 'Prototype controls — view the portal with fewer permissions',
  }, active ? `Dummy data · as ${active.name}` : 'Dummy data');

  const open = () => document.body.append(panel());
  chip.onclick = open;
  chip.onkeydown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); }
  };
  return chip;
}

function panel() {
  const active = viewAs();
  /* Starts from whatever is currently in force, so opening the panel to
   * check what you picked does not silently reset it. */
  const chosen = new Set(active ? active.permissions : PERMISSIONS.map((p) => p.code));
  let name = active ? active.name : 'Owner';

  const backdrop = el('div.viewas-back');
  const close = () => backdrop.remove();

  const boxes = new Map();
  const nameLine = el('strong', name);

  /* Grouped by the thing they act on, in the catalogue's own order. Fifteen
   * ungrouped checkboxes is a wall somebody scans past; five short groups is
   * a list somebody reads. */
  const groups = new Map();
  for (const permission of PERMISSIONS) {
    const area = permission.code.split('.')[0];
    if (!groups.has(area)) groups.set(area, []);
    groups.get(area).push(permission);
  }

  function retitle() {
    const match = PRESETS().find((preset) =>
      preset.permissions.length === chosen.size && preset.permissions.every((c) => chosen.has(c)));
    name = match ? match.name : `Custom · ${chosen.size}`;
    nameLine.textContent = name;
  }

  function applyPreset(preset) {
    chosen.clear();
    for (const code of preset.permissions) chosen.add(code);
    for (const [code, box] of boxes) box.checked = chosen.has(code);
    retitle();
  }

  const body = el('div.viewas', [
    el('div.viewas-head', [
      el('strong', 'View as'),
      el('button.x', { type: 'button', text: '✕', 'aria-label': 'Close', onclick: close }),
    ]),

    el('p.hint', 'Look at the portal with fewer permissions than you hold. '
      + 'It only ever takes away — you cannot give yourself something your account does not have.'),

    el('div.viewas-presets', PRESETS().map((preset) =>
      el('button', {
        type: 'button',
        text: `${preset.name} · ${preset.permissions.length}`,
        onclick: () => applyPreset(preset),
      }))),

    el('div.viewas-list', [...groups].map(([area, permissions]) =>
      el('div.viewas-group', [
        el('span.viewas-area', area),
        ...permissions.map((permission) => {
          const box = el('input', { type: 'checkbox' });
          box.checked = chosen.has(permission.code);
          box.onchange = () => {
            if (box.checked) chosen.add(permission.code); else chosen.delete(permission.code);
            retitle();
          };
          boxes.set(permission.code, box);
          return el('label.inline', [box, el('span', [
            el('span.mono', permission.code),
            el('span.hint', { style: 'display:block' }, permission.description),
          ])]);
        }),
      ]))),

    /*
     * THE SENTENCE THAT KEEPS THIS HONEST. Somebody will screenshot this
     * panel into a conversation about security, and the line has to be in the
     * screenshot rather than in a file nobody opens.
     */
    el('p.hint', { style: 'margin-top:12px' },
      'A prototype control over the fixtures. The real API decides this again on every '
      + 'request, from the session — anything the browser is trusted to enforce is '
      + 'something anybody can grant themselves.'),

    el('div.viewas-foot', [
      el('span', ['Viewing as ', nameLine]),
      el('div.spacer'),
      el('button.quiet', {
        type: 'button',
        text: 'Back to me',
        onclick: () => { setViewAs(null); location.reload(); },
      }),
      el('button', {
        type: 'button',
        text: 'Apply',
        onclick: () => {
          setViewAs({ name, permissions: [...chosen] });
          location.reload();
        },
      }),
    ]),
  ]);

  retitle();
  backdrop.onclick = (event) => { if (event.target === backdrop) close(); };
  backdrop.append(body);
  return backdrop;
}
