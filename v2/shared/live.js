/**
 * ──────────────────────────────────────────────────────────────────────────
 * NOTHING ON THIS PORTAL EVER REFRESHED ITSELF.
 *
 * Every screen fetched once, drew, and then sat there. An agent who opened
 * the inbox at nine and worked out of it all morning was reading a list from
 * nine o'clock — and nothing on the screen said so. That is the failure
 * worth fixing first, ahead of any amount of polling: a tool that is out of
 * date and SAYS it is out of date can be worked with; one that is out of
 * date and looks current is one somebody makes decisions on.
 *
 * SO THE FIRST THING THIS DOES IS TELL THE TRUTH. `freshBar` puts the time
 * the list was fetched on the screen beside a way to fetch it again. That is
 * the whole of it, and it costs one request and no judgement.
 *
 * WHAT IT DELIBERATELY DOES NOT DO: redraw under somebody's hands.
 *
 * A timer that quietly rebuilds the list an agent is reading is worse than
 * a stale list. It moves the row they were about to press, it throws away
 * the scroll, and on this product it would wipe a half-written reply — the
 * exact fault `drafts.js` was written to stop. The inbox's own list is not
 * re-fetched to move a highlight for the same reason.
 *
 * So the rule is: fetch quietly, never repaint without being asked. When
 * something has changed, say so and let the person press it. That is what
 * every mature inbox does, and it is the same restraint the assistant
 * works under elsewhere in this product — a new reason to interrupt is not
 * a licence to interrupt.
 *
 * COMING BACK IS THE MOMENT THAT MATTERS. Somebody who tabs away for an
 * hour and comes back is the common case and the worst one: the screen has
 * had an hour to go wrong and they have no reason to suspect it. So the
 * check runs on return, after a threshold, rather than on a metronome that
 * burns requests at a screen nobody is looking at.
 * ──────────────────────────────────────────────────────────────────────────
 */

import { el, button } from './ui.js';

/**
 * How long a screen may be left before coming back to it is worth a check.
 * Short enough that lunch counts; long enough that flicking to another tab
 * for a reference and straight back does not.
 */
export const STALE_AFTER_MS = 90_000;

/** Readable to the second, because "as of 14:02" is the whole claim. */
function clockOf(at) {
  return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * WHEN THIS WAS FETCHED, AND THE WAY TO FETCH IT AGAIN.
 *
 * `at` is when the data on screen was got, not when this node was built —
 * they are the same on the first draw and are not after a quiet check, and
 * the difference is the entire point of the control.
 *
 * The button is quiet and small on purpose. This is furniture that has to
 * be there and be ignorable; a primary button saying REFRESH beside every
 * list would be the screen asking for attention it has not earned.
 */
export function freshBar({ at, onRefresh, busy = false, noun = 'list' }) {
  /* A <time> and not a <span>: `datetime` is only a real attribute on one
   * of them, and a bare "as of 14:02" is ambiguous by midnight. */
  const stamp = el('time.fresh-at', {
    /* The machine-readable one, for anything that wants to compute with it
     * later, and because a time with no date is ambiguous by midnight. */
    datetime: new Date(at).toISOString(),
    title: `This ${noun} was last fetched at ${new Date(at).toLocaleString()}`,
  }, busy ? 'checking\u2026' : `as of ${clockOf(at)}`);

  const again = button('Refresh', () => onRefresh(), 'quiet.xs');
  again.disabled = busy;
  /* Named for what it refreshes. Nine screens with a bare "Refresh" in them
   * is nine controls a screen reader cannot tell apart. */
  again.setAttribute('aria-label', `Refresh this ${noun}`);

  return el('div.freshbar', [stamp, again]);
}

/**
 * SOMETHING ARRIVED WHILE YOU WERE AWAY — said, not done.
 *
 * Deliberately a button and not a repaint. See the note at the top: the
 * list is not rebuilt until somebody asks, because the list is where their
 * hands are.
 *
 * `n` is how many rows are new, when that is known. It is not always: a
 * check can tell that the head of a list has moved without being able to
 * say by how much, and "the list has changed" is honest where "3 new" would
 * be a number we made up.
 */
export function arrivedBar({ n = null, noun = 'conversations', onShow }) {
  const what = n === null
    ? 'This list has changed since you opened it.'
    : n === 1
      ? `1 new ${noun.replace(/s$/, '')} since you opened this.`
      : `${n} new ${noun} since you opened this.`;
  return el('div.arrived', {
    /* Polite, never assertive: it is news, not a failure, and an agent
     * mid-sentence in a reply must not be interrupted by it. */
    role: 'status',
    'aria-live': 'polite',
  }, [
    el('span', what),
    /* THE VERB FOLLOWS THE SENTENCE. "Show them" under "this list has
     * changed" promises rows that may not exist — a conversation that
     * moved because somebody answered it is a change and not an arrival. */
    button(n === null ? 'Bring it up to date' : 'Show them', () => onShow(), 'quiet.xs'),
  ]);
}

/**
 * RUN A CHECK WHEN SOMEBODY COMES BACK TO THE TAB, and not otherwise.
 *
 * NOT A METRONOME. A `setInterval` every thirty seconds spends a request a
 * minute on screens nobody is looking at, keeps a phone's radio awake, and
 * on a real API multiplies by every open tab in the building. The moment
 * that actually matters is the return, and it is the one moment the browser
 * will tell us about for free.
 *
 * ONE CHECK AT A TIME, and never two in flight: `visibilitychange` fires on
 * every alt-tab, and a slow check would otherwise stack up behind itself.
 *
 * Returns a release. Screens here live as long as their document, so the
 * release exists for probes and for anything that later mounts two of
 * these — not because a page needs to call it.
 */
export function watchReturn(check, { after = STALE_AFTER_MS } = {}) {
  let awaySince = null;
  let running = false;

  const onVisible = async () => {
    if (document.visibilityState === 'hidden') {
      /* Only the FIRST moment of going away counts. Chrome fires this more
       * than once in some window-management paths, and resetting the clock
       * on the second one would make a long absence look like a short one. */
      awaySince ??= Date.now();
      return;
    }
    const away = awaySince === null ? 0 : Date.now() - awaySince;
    awaySince = null;
    if (away < after || running) return;
    running = true;
    try {
      await check({ awayMs: away });
    } catch {
      /* A check that fails leaves the screen exactly as it was, which is
       * the honest outcome: we could not find out, so we claim nothing.
       * Shouting about it would interrupt somebody for a request they did
       * not make and cannot act on. The stamp still says how old the list
       * is, which is the thing that matters. */
    } finally {
      running = false;
    }
  };

  document.addEventListener('visibilitychange', onVisible);
  return () => document.removeEventListener('visibilitychange', onVisible);
}

/**
 * HAS THIS LIST MOVED? — a comparison, not a count.
 *
 * Takes the identity and the last-changed stamp of each row and reduces
 * them to one string. Two lists that differ anywhere in the rows on screen
 * differ here, and two that are the same do not — which is all the caller
 * needs to decide between saying nothing and offering to show them.
 *
 * ROW ORDER IS PART OF IT, deliberately. A conversation jumping to the top
 * of the lane because somebody answered is a change worth offering, even
 * though the same set of rows is present.
 */
export function listPrint(items, { id = (r) => r.refId, at = (r) => r.lastMessageAt ?? r.at } = {}) {
  return items.map((row) => `${id(row)}@${at(row) ?? ''}`).join('|');
}

export { clockOf };
