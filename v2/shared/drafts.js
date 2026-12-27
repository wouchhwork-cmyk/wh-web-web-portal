/**
 * ──────────────────────────────────────────────────────────────────────────
 * UNSENT WORDS SURVIVE THE REDRAW.
 *
 * Every composer in this product was destroyed and rebuilt by the screen
 * around it, and took whatever was half-written in it along. Clicking the
 * next conversation did it. So did tagging the one you were reading as a
 * partnership, or handing it to a colleague, or anything else that called
 * `refresh` — the pane is remounted, the textarea is a new element, and the
 * four sentences somebody had been choosing their words over for a minute
 * are gone with no warning and nothing to undo.
 *
 * That is the single worst thing a tool for answering people can do, and it
 * is invisible in a demo: a fixture reply is two words typed and sent in
 * four seconds. The real case is a complaint somebody is being careful
 * about, interrupted by the thing they need to check before they finish it.
 *
 * WHY IT LIVES HERE AND NOT IN THE DATA LAYER. A draft is not a fact about
 * the business — nobody else can see it, it is not in the activity log, and
 * it must never be mistaken for something that was sent. It belongs to this
 * browser, beside the box it was typed into. The real product would sync it
 * per account, and this seam is the same shape either way: read, write,
 * clear, keyed by what it is a reply to.
 *
 * BOUNDED, like everything else that persists here. Forty is more than
 * anybody has open at once and small enough that the store cannot become
 * the reason a session gets slow; the oldest go first. Each is capped at
 * the composer's own 2,200 characters, so a store entry can never be
 * larger than the thing that made it.
 * ──────────────────────────────────────────────────────────────────────────
 */

const KEY = 'v2.drafts.1';
/* More than anybody has on the go at once. The oldest fall off the end. */
const KEPT = 40;
/* The composer's own cap, so nothing here can outgrow its box. */
const MAX_BODY = 2200;

/** `{ [key]: { body, at } }`, newest last. */
let held = {};

/*
 * WHO ELSE IS SHOWING A DRAFT.
 *
 * The composer is not the only thing on screen that knows about one: the
 * conversation list beside it marks the rows that have unsent words in
 * them. That list is deliberately NOT redrawn while somebody reads along
 * it \u2014 moving the highlight must never re-fetch the lane \u2014 so it cannot
 * learn about a draft by being rebuilt.
 *
 * So the store says what changed and whoever is listening reconciles its
 * own marks from `hasDraft`. One line of state, no round trip, and the
 * mark appears as the words are typed rather than the next time the lane
 * happens to be fetched.
 */
const watchers = new Set();

/** Call `fn(key)` whenever a draft is written or cleared. Returns a release. */
export function onDraftChange(fn) {
  watchers.add(fn);
  return () => watchers.delete(fn);
}

function announce(key) {
  for (const fn of [...watchers]) {
    try {
      fn(key);
    } catch {
      /* A listener that throws must not cost the other listeners their
       * notice, and must never surface as a failure to keep the draft \u2014
       * the words are already saved by the time we get here. */
    }
  }
}

try {
  const saved = sessionStorage.getItem(KEY);
  if (saved) held = JSON.parse(saved) || {};
} catch {
  /* A corrupt or unavailable store costs the drafts and nothing else. It
   * must never stop a composer from rendering: the words somebody is about
   * to type matter more than the ones we failed to keep. */
  held = {};
}

function save() {
  try {
    const entries = Object.entries(held).sort((a, b) => new Date(a[1].at) - new Date(b[1].at));
    if (entries.length > KEPT) held = Object.fromEntries(entries.slice(-KEPT));
    sessionStorage.setItem(KEY, JSON.stringify(held));
  } catch { /* see above */ }
}

/**
 * The key a composer's draft is filed under.
 *
 * ONE SHAPE FOR BOTH KINDS OF REPLY. A direct message is keyed on its
 * conversation and a public reply on the interaction it sits under — they
 * are different objects and the ref prefixes already say which, so one
 * namespace holds both without a collision.
 *
 * Returns null when there is nothing to key on, and a composer with no key
 * simply does not keep drafts rather than filing them all together.
 */
export function draftKey({ conversationRefId = null, interactionRefId = null } = {}) {
  return conversationRefId || interactionRefId || null;
}

/** What was left unsent here, or null. */
export function readDraft(key) {
  if (!key) return null;
  const row = held[key];
  if (!row || !row.body) return null;
  return { body: row.body, at: row.at };
}

/** True when something is waiting here. Cheap enough for every row in a list. */
export function hasDraft(key) {
  return Boolean(key && held[key]?.body);
}

/**
 * Keeps what is in the box. An empty box CLEARS rather than storing an
 * empty string: somebody who deletes their draft has decided, and leaving
 * a marker on the row afterwards would be the product disagreeing with
 * them about what they just did.
 */
export function writeDraft(key, body) {
  if (!key) return;
  const text = String(body ?? '').slice(0, MAX_BODY);
  if (!text.trim()) return clearDraft(key);
  held[key] = { body: text, at: new Date().toISOString() };
  save();
  announce(key);
}

/** Gone, on purpose — sent, or discarded. */
export function clearDraft(key) {
  if (!key || !held[key]) return;
  delete held[key];
  save();
  announce(key);
}
