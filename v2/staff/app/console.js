/**
 * The three things every screen in this console does, written once.
 *
 * The platform console is seven screens that are all the same shape: fetch a
 * list, draw a table, change one row, draw it again. Each of them had its own
 * copy of the parts below, or — more often — did not have them at all, which
 * is how the same two faults ended up on all seven screens at once.
 */

/**
 * ──────────────────────────────────────────────────────────────────────────
 * A ROW THE POINTER CAN OPEN AND THE KEYBOARD CANNOT IS HALF A ROW.
 *
 * `table({ onRow })` binds a click and nothing else, and the shared sheet has
 * carried `tr.clickable:focus-visible` the whole time — a focus style for a
 * state no row could reach. On Businesses and on the Overview the row is the
 * only door to a tenant, so somebody driving this console from the keyboard
 * could read every business and open none.
 *
 * The Activity log on the business side reached the same conclusion first and
 * solved it this way; this is that fix, moved somewhere both of our screens
 * can use it rather than copied into the second one.
 *
 * Space is swallowed rather than allowed through: on a focused row it would
 * otherwise page the window down and leave the row unopened.
 */
export function openableRows(scope) {
  for (const tr of scope.querySelectorAll('tbody tr.clickable')) {
    tr.tabIndex = 0;
    tr.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      tr.click();
    });
  }
  return scope;
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * WHERE THE FOCUS GOES WHEN THE SCREEN REDRAWS UNDER IT.
 *
 * Every action on this console ends in `void draw()`, which replaces the
 * whole host. The control that was pressed is destroyed, so focus falls to
 * `<body>` and the next keystroke goes nowhere. Nothing throws, nothing
 * looks wrong, and a person turning nine features on for a new tenant has to
 * Tab from the top of the page after each one.
 *
 * `focusAfterRemoval()` in shared/ui.js is the answer when a row LEAVES.
 * This is the other case — the row is still there, and so is its button; the
 * node is simply a new one. So the control names itself with `data-focus`
 * and gets found again by that name after the redraw.
 *
 * The key is read off `document.activeElement` BEFORE the redraw starts,
 * because `loading()` mounts a skeleton first and that is already too late.
 *
 * @param {Element} host   the element the screen draws into
 * @param {Function} redraw  returns a promise that settles once drawn
 * @returns {Promise<Element|null>} what took focus, for a probe to assert on
 */
export async function keepingFocus(host, redraw) {
  const held = document.activeElement?.closest?.('[data-focus]') ?? null;
  const key = held?.dataset.focus ?? null;
  await redraw();
  if (!key) return null;
  const back = host.querySelector(`[data-focus="${CSS.escape(key)}"]`);
  if (!back) return null;
  back.focus();
  return back;
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * A CARD AS WIDE AS WHAT IS IN IT.
 *
 * Two screens here are a six-row key/value list, and both drew it inside a
 * 1,130px card — a box eight hundred pixels wider than its own contents,
 * which reads as a panel that failed to load the rest of itself. `.measure`
 * is already the product's answer for prose and it is the right one here:
 * a reference list is read down, not across, and nothing in it wants the
 * width of a table.
 *
 * Mutating rather than wrapping, because a wrapper div would be a box with
 * no meaning in the markup, and `card()` takes no class argument.
 */
export function measured(node) {
  node.classList.add('measure');
  return node;
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * THE CONSOLE'S ONE ORDERING RULE.
 *
 * Rate limits already said it in a comment and then applied it only to
 * itself: "a list whose whole purpose is 'which of these is about to bite'
 * has exactly one correct order, and it is not insertion." Model health is
 * the same list about a different thing, and the businesses index is the
 * same question again — a suspended tenant is the row somebody came to find.
 *
 * So: a list of things that can go wrong is sorted by how wrong, worst
 * first, and the screen says so in words underneath. The sentence is not
 * decoration; a sorted list with no statement of its order reads as
 * arbitrary, and the first thing somebody does with an arbitrary list is
 * stop trusting the top of it.
 *
 * @param {Array} rows
 * @param {Function} rank  a number per row; HIGHER sorts first
 * @param {Function} [tiebreak] applied when two ranks are equal
 */
export function worstFirst(rows, rank, tiebreak = null) {
  return [...rows].sort((a, b) => {
    const d = rank(b) - rank(a);
    if (d !== 0) return d;
    return tiebreak ? tiebreak(a, b) : 0;
  });
}

/*
 * ══════════════════════════════════════════════════════════════════════════
 *  HOW BADLY A MODEL IS FAILING — AS A SHARE, WHICH IS THE WHOLE POINT
 * ══════════════════════════════════════════════════════════════════════════
 *
 * `model-health.js` opens by saying it: "Two failures out of four is an
 * outage; two out of three hundred is a Tuesday, and the raw count reads the
 * same either way." That is why the screen grew a Failed-share column.
 *
 * And then three surfaces judged on the count anyway. The State badge said
 * `failures > 0 ? 'degraded'`. The Overview's figure painted itself `bad` on
 * `failedCalls ? 'bad' : null`. Both called two-out-of-three-hundred an
 * alarm, in amber and in red, on a console whose own heading says it is a
 * Tuesday. The notice bar was the only one of the three that had it right,
 * and it had it right by being written in words rather than in arithmetic.
 *
 * One rule, here, next to `worstFirst`, because a threshold that lives in a
 * cell is a business rule in a view — and because the two screens have to
 * agree about where the line is. Same call, same reason, as `TIGHT_SHARE`
 * and `ROOMY_SHARE` in `rate-limits.js`.
 *
 * A MODEL NOBODY CALLED IS NOT HEALTHY, IT IS UNTESTED, which the existing
 * `idle` state already said and which is checked first: a share of zero out
 * of zero calls is not a pass mark.
 */
export const MODEL_FAILING_SHARE = 0.1;
export const MODEL_DEGRADED_SHARE = 0.02;

export function modelFailureShare(row) {
  return row.callsLastHour ? row.failures / row.callsLastHour : 0;
}

export function modelState(row) {
  if (!row.callsLastHour) return 'idle';
  const share = modelFailureShare(row);
  if (share >= MODEL_FAILING_SHARE) return 'failing';
  if (share >= MODEL_DEGRADED_SHARE) return 'degraded';
  return 'healthy';
}

/* The tone each state wears, in one place so the table badge and the
   Overview figure cannot drift. `healthy` and `idle` take none: a state
   that needs no action needs no colour. */
export function modelTone(state) {
  return state === 'failing' ? 'bad' : state === 'degraded' ? 'warn' : undefined;
}
