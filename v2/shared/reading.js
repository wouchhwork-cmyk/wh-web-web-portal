/**
 * ══════════════════════════════════════════════════════════════════════════
 *  WHAT THE READER UNDERSTOOD — AND WHY ONLY WE SEE IT
 * ══════════════════════════════════════════════════════════════════════════
 *
 * Two small tables that used to exist on exactly one screen, the inbox, for
 * exactly one kind of interaction, a direct message thread:
 *
 *   WHAT WE READ IN THIS CONVERSATION — the subjects it raised, each one
 *   with its own state and its own ending, rather than one category stamped
 *   on the whole thing. A thread is usually two or three questions and they
 *   finish at different times; a single label on the thread is wrong about
 *   all but one of them from the second message onward.
 *
 *   WHAT IT WAS TRYING TO DO — the objectives the assistant was carrying
 *   while it answered, each either satisfied or still open, with the
 *   evidence that settled it. This is the half that says whether the thing
 *   actually worked, as opposed to whether it replied.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * IT IS OURS, NOT THE BUSINESS'S, AND THAT IS A PRODUCT DECISION.
 *
 * Both tables are the assistant's own internals: how it classified, what it
 * was aiming at, what it accepted as proof. That is machinery, and the
 * standing rule here is that no product puts its own plumbing on the
 * customer's screen. Three things go wrong when it does.
 *
 * A category key like `resolved_by_customer` is a word from our schema, not
 * from their business, and it arrives with no way to argue with it. A goal
 * reading "pending" is read as a promise we have not kept, when it is a
 * note to ourselves about what we were watching for. And worst, somebody
 * quotes it back to a customer — "our system recorded your issue as
 * resolved" — which is our model's guess wearing the business's voice.
 *
 * So it is behind `canSeeReading`, which is `actorKind === 'staff'`, and it
 * is drawn inside a band that says so in the staff console's own purple.
 * Somebody screenshotting a thread has to be unable to mistake this for
 * something the business is meant to see.
 *
 * THE BAND IS DRAWN EVEN WHEN BOTH TABLES ARE EMPTY, which is the opposite
 * of what the inbox did. For a customer, an empty table is clutter and
 * hiding it is right. For us it is the finding: the reader produced nothing
 * against this one, and "nothing here" and "this screen does not show it"
 * are facts we have to be able to tell apart at a glance.
 */
import { el, badge, table, label, time, panel } from '/shared/ui.js';

/**
 * WHO THIS IS FOR. One predicate, exported, so the answer cannot drift
 * between the four screens that ask it — and so that when the real gate
 * arrives (a platform role, not an actor kind) there is one line to change.
 */
export function canSeeReading(me) {
  return me?.actorKind === 'staff';
}

/**
 * THE BAND. One node holding both tables and the sentence that says whose
 * they are.
 *
 * `noun` is what the thing being read is called on the screen it is on — a
 * conversation, a mention, a story mention — because "What we read in this
 * conversation" on a story mention is the inbox's wording leaking onto a
 * screen where it is not true.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * `about` AND `unresolved`, BOTH FOR ONE SCREEN THAT HOLDS MANY OF THESE.
 *
 * The first three screens this band went on each show exactly one
 * interaction at a time, so "this mention" could only mean the one in front
 * of you. Our posts does not: a post panel is one post and every comment
 * under it, and every one of those comments is an interaction with its own
 * reading. Two things follow.
 *
 * `about` names WHICH ONE, in the head, because on a post with forty
 * comments a band headed "what we read in this comment" is a sentence with
 * no subject. It is only passed where the screen can say.
 *
 * `unresolved` is for when it cannot — the post was opened at post level
 * and no comment is in focus. The band is still drawn, because the whole
 * reason it is drawn empty is that "nothing was recorded" and "this screen
 * is not showing you one" are different facts and staff have to be able to
 * tell them apart. `unresolved` is the second of those, said out loud,
 * instead of two tables that would both be lying by omission.
 */
export function readingPanels({
  topics = [], goals = [], noun = 'conversation', about = null, unresolved = null,
}) {
  return el('section.staffonly', [
    el('div.staffonly-head', [
      badge('Wouch staff only', null),
      el('p.hint',
        'How the assistant read this, which is our machinery and not this '
        + 'business\u2019s. Nobody at the business sees this band, and nothing in it '
        + 'should be quoted to a customer as if it were their record.'),
      about ? el('p.hint.under', ['Reading ', el('strong', about), '.']) : null,
    ].filter(Boolean)),

    /* NOT `What we read in this ${noun}`. It stands in for BOTH panels, so
       it is headed with both; and the screen's own noun in a heading over a
       sentence explaining there is no such thing to read is the band
       contradicting itself in two lines. */
    unresolved
      ? panel('What we read, and what it was trying to do', null,
          el('p.hint', unresolved))
      : null,

    unresolved ? null : topics.length
      ? panel(`What we read in this ${noun}`,
          'The subjects it raised, and where each one got to. A thing usually '
          + 'raises more than one, and they finish at different times.',
          table(
            [
              { head: 'Subject', cell: (t) => t.subject },
              { head: 'Category', cell: (t) => label(t.category) },
              { head: 'State', cell: (t) => badge(t.status) },
              { head: 'Outcome', cell: (t) => label(t.outcome) },
              { head: 'Opened', cell: (t) => time(t.openedAt) },
            ],
            topics,
          ))
      : panel(`What we read in this ${noun}`, null,
          el('p.hint', 'The reader recorded no subjects against this one. That is '
            + 'not the same as it having none \u2014 it is what we hold.')),

    unresolved ? null : goals.length
      ? panel('What it was trying to do',
          'Each objective the assistant was carrying, and the evidence that '
          + 'settled it either way.',
          table(
            [
              { head: 'Goal', cell: (g) => g.label },
              { head: 'State', cell: (g) => badge(g.status === 'satisfied' ? 'done' : 'pending') },
              { head: 'Evidence', cell: (g) => g.evidence || '\u2014' },
            ],
            goals,
          ))
      : panel('What it was trying to do', null,
          el('p.hint', 'No objectives were carried here. Most interactions that are '
            + 'not a thread carry none, which is why this says so rather than '
            + 'disappearing.')),
  ].filter(Boolean));
}
