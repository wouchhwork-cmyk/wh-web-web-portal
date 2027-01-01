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
 *      three. FIXED, and it took longer than finding it: the real cause was
 *      that partnerships and signals had no permission of their own, so
 *      there was no box in the role editor to untick and `conversations.view`
 *      was the only code in reach. They have one each now —
 *      `partnerships.manage` and `signals.manage` — and the handshake on a
 *      conversation row went with them, which is the fourth surface nobody
 *      had connected to the other three.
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
 * AND ONE MORE CLASS, FOUND LATER AND NOT BY LOOKING AT ALL:
 *
 *   4. A LAYOUT THAT DEPENDS ON A PERMISSION. The inbox row is a grid whose
 *      cell count is conditional on two permissions, against a track list
 *      that was five literal columns. Anyone who could assign appended a
 *      sixth cell; it wrapped out of a row whose height is fixed and landed
 *      in the next row's tick box, invisible because the control is
 *      `opacity: 0` until hover, and still able to take the press. Looking
 *      as somebody else would not have caught that one — the fault is in
 *      the shape nobody can see. `tools/rolefit.probe.html` measures the
 *      geometry under each role instead, and holds the three roles to
 *      producing three genuinely different rows, because a test that runs
 *      three times on the same shape is one test.
 *
 *   5. AND THE TOOL ITSELF, WHICH NOBODY COULD OPEN. For a long stretch the
 *      chip below was a `div` with `role="button"` under a
 *      `pointer-events: none` rule, so a press at its centre landed on the
 *      page behind it and this entire file was unreachable with a mouse.
 *      Nothing caught it: `chip.click()` calls the handler directly, a DOM
 *      probe reads the role attribute and sees a control, and a screenshot
 *      shows a chip that looks right. `tools/viewas.probe.html` asks the
 *      one question that answers it — who takes a press at its centre —
 *      and holds the panel to the layer contract in `ui.js` that it was
 *      also not meeting.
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

import { el, holdBehind } from './ui.js';
import { icon } from './icons.js';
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
  /*
   * A REAL BUTTON, AND IT TOOK A SCREENSHOT TO FIND OUT THAT IT WAS NOT.
   *
   * This was a `div` carrying `role="button"`, `tabindex="0"` and a
   * hand-written Enter/Space handler — the long way round to what the
   * element already does — and the rule styling it, in a stylesheet this
   * file never mentions, said `pointer-events: none`.
   *
   * Both were right on the day they were written. The chip was a label
   * first, and as a fixed label over the bottom-right corner it was eating
   * 9px off the Manage button underneath it on the workload screen: the
   * comment on that rule is a careful account of a WCAG 2.5.8 failure
   * caused by our own scaffolding. Then the chip became the door to the
   * view-as panel, and nobody put the two facts side by side.
   *
   * What they add up to is a control that cannot be clicked. Measured: a
   * press at the chip's own centre lands on `div.page-stack` behind it.
   * `chip.click()` fires the handler and proves nothing — a synthetic
   * click cannot fail — so every probe that had ever touched this was
   * green. The only real way in was to Tab onto something that looks like
   * a label and press Enter.
   *
   * THE FIX IS NOT `pointer-events: auto`. That would hand the corner back
   * to the chip and take the Manage button's bottom edge away again: a
   * floating control over a scrolling page will always be over SOMETHING.
   * It is a button in the sidebar foot now — in the flow, beside the
   * other chrome, overlapping nothing at any scroll position — which is
   * the two-clocks rule applied to furniture: our prototype marker does not
   * get to sit on top of the customer's controls to do its job.
   */
  const text = active ? `Dummy data · as ${active.name}` : 'Dummy data';
  /* NO `title` HERE. On the 56px rail the word is clipped to a pixel and
   * the mark is all there is, so the chip does need one — but only in that
   * band. `shell.js` hangs it on and takes it off with the rail, which is
   * the rule this file would otherwise break: a tooltip repeating a word
   * already printed beside it is an icon announcing its own name. */
  const chip = el(`button.fixture-flag${active ? '.viewing' : ''}`, {
    type: 'button',
  }, [
    icon('triangle-alert', { size: 16, cls: 'footlink-i' }),
    el('span.footlink-t', text),
  ]);
  chip.onclick = () => openPanel(chip);
  return chip;
}

/**
 * ONE PANEL AT A TIME.
 *
 * `document.body.append(panel())` on every press stacked a second backdrop
 * over the first, and closing the top one left the page scroll-locked and
 * inert underneath a layer nobody could see.
 */
function openPanel(opener) {
  if (document.querySelector('.viewas-back')) return;
  panel(opener);
}

/**
 * Builds the panel, puts it on the page and gives it the keyboard.
 *
 * IT APPENDS ITSELF, which a builder usually should not. `holdBehind` makes
 * the page behind the overlay inert by walking `document.body.children` and
 * skipping the overlay by identity, so it can only run once this node is one
 * of them. Returning an un-appended node and leaving that to the caller is
 * how the contract gets forgotten at the second call site.
 */
function panel(opener) {
  const active = viewAs();
  /* Starts from whatever is currently in force, so opening the panel to
   * check what you picked does not silently reset it. */
  const chosen = new Set(active ? active.permissions : PERMISSIONS.map((p) => p.code));
  let name = active ? active.name : 'Owner';

  /*
   * ANNOUNCED AS WHAT IT IS, AND THE PAGE BEHIND IT HELD.
   *
   * This was a bare `div` over the app: nothing said "modal", so nothing
   * behaved like one. Tab walked out of the panel into a portal nobody
   * could see, Escape did nothing at all, and a screen reader was still
   * being offered every control on the screen underneath. `ui.js` has
   * carried the answer to all three for months — `holdBehind` — and this
   * was the one layer in the product that never called it.
   */
  const backdrop = el('div.viewas-back', {
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'View as',
    tabindex: '-1',
  });
  let release = () => {};
  const close = () => {
    backdrop.remove();
    document.removeEventListener('keydown', onKey);
    release();
    /*
     * AND THE KEYBOARD GOES BACK WHERE IT CAME FROM. Closing used to drop
     * focus on `<body>`, so the next Tab started at the skip link — the
     * same fault `openDetail` records in `gallery.js`, in a second layer
     * that did not know about it.
     */
    if (opener && opener.isConnected) opener.focus();
  };
  /*
   * WHATEVER OPENED ON TOP OF THIS OWNS THE ESCAPE — the house rule, and
   * the reason this listener is on the document rather than the backdrop:
   * a `confirmDialog` is a real `<dialog>` and a `menuButton` is a div, and
   * neither stops the event on its way past.
   */
  const onKey = (event) => {
    if (event.key !== 'Escape') return;
    if (document.querySelector('dialog[open], .menu.open')) return;
    close();
  };
  document.addEventListener('keydown', onKey);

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
            el('span.hint.under', permission.description),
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
  document.body.append(backdrop);
  release = holdBehind(backdrop);
  /* On the panel itself, not on the first control in it: focusing a control
   * makes a screen reader read that control instead of the thing that just
   * opened. */
  backdrop.focus({ preventScroll: true });
  return backdrop;
}
