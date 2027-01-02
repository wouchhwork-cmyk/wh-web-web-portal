/**
 * ──────────────────────────────────────────────────────────────────────────
 * WHAT A CHIP MEANS, SAID SOMEWHERE.
 *
 * This product encodes a great deal in single words — Champion, Escalating,
 * Reopened, As the brand, Not a customer — and every one of them is obvious
 * to whoever wrote it and a guess to whoever reads it on their second day.
 * The guess is the problem: "Critic" looks like an insult and is a
 * description of a pattern; "Escalating" looks like a verb somebody pressed
 * and is a reading of how a conversation is going; "nobody on it" and
 * "unassigned" look like two different states and are one.
 *
 * ONE MAP, APPLIED IN `badge()`, so a chip gains its explanation wherever it
 * is drawn and nobody has to remember to pass one. Forty call sites each
 * writing their own `title` is how the same word ends up explained two ways.
 *
 * NOT A REPLACEMENT FOR THE WORD. The label still has to stand on its own —
 * a tooltip is not readable on a touch screen, is not in a screenshot, and
 * is not read aloud reliably. This is the second layer under a word that
 * already works, never the first layer under one that does not.
 *
 * KEYED LOWERCASE, matching `badge()`'s own normalisation, so 'Reopened',
 * 'reopened' and 'REOPENED' are one entry.
 *
 * KEPT IN STEP WITH THE FIXTURES BY HAND. The readings carry their own
 * `line` in the data layer; `ui.js` cannot import the data layer without
 * making every screen's primitives depend on a feed, so the wording is
 * repeated here deliberately. Where the two disagree the data layer wins —
 * it is what the screens print.
 * ──────────────────────────────────────────────────────────────────────────
 */
export const CHIP_MEANINGS = {
  /* --- how a message reads ---------------------------------------------- */
  complaint: 'Something went wrong and they are saying so.',
  question: 'They want an answer from us.',
  enquiry: 'They want an answer from us.',
  praise: 'Favourable, and nothing is being asked.',
  abuse: 'Aimed at us or at somebody, and not worth printing.',
  'nothing for us': 'Real, but not about this business.',
  'cannot say': 'Not enough in it to put it in any of the readings.',
  opportunity: 'Reads like money: a collaboration, a press request or a wholesale enquiry.',
  'business proposal': 'Somebody proposing to work with the business.',

  /* --- how it sounds ----------------------------------------------------- */
  happy: 'How it sounds, not what it is about. Warm, pleased, or thanking us.',
  unhappy: 'How it sounds, not what it is about. Angry, let down, or upset.',
  neutral: 'How it sounds, not what it is about. Plain, with no feeling either way.',
  unclear: 'Not enough in the words to tell how they feel. Not the same as neutral.',
  'cannot tell': 'Not enough in the words to tell how they feel. Not the same as neutral.',
  hostile: 'Abusive rather than angry. Worth nobody having to read twice.',

  /* --- how urgent somebody decided it is --------------------------------- */
  /*
   * A BAND IS A DECISION SOMEBODY MADE, not a reading of the message, and
   * these lines say so — every other chip above is the assistant's opinion
   * and these four are a colleague's. P2 is here even though no card ever
   * draws it, because the filter chips do, and a chip in a facet with no
   * explanation beside three that have one reads as the unfinished option.
   */
  p0: 'Somebody decided this goes before everything. Drop what you are holding.',
  p1: 'Somebody decided this goes before anything ordinary, and before the day ends.',
  p2: 'Nobody has said it is urgent. The ordinary queue — this is where everything starts.',
  p3: 'Somebody decided it can wait. Worth doing, and nothing goes wrong if it does not go today.',

  /* --- where a conversation is going ------------------------------------- */
  escalating: 'Getting worse as it goes: shorter replies, longer waits, or a harder tone.',
  closing: 'Reading as finished. Nothing left open in it.',
  stalled: 'Nobody has said anything for a while, and it was not resolved.',
  'in progress': 'Somebody is in it and it is still moving.',

  /* --- what we make of the person ---------------------------------------- */
  champion: 'Has said good things about this business more than once, in public.',
  critic: 'Has complained more than once. A pattern, not a judgement of them.',
  customer: 'We have seen them buy, or talk about an order of theirs.',
  'not a customer': 'Nothing here says they have ever bought anything.',
  'follows us': 'Following this account on Instagram.',
  'follows you': 'Following this account on Instagram.',
  verified: 'Instagram has verified this account.',
  'platform staff': 'Somebody from Wouchh, not from this business.',
  'our estimate': 'Worked out by us from what we hold, not a number Instagram gave us.',

  /* --- what has happened to it ------------------------------------------- */
  answered: 'Somebody has replied to it.',
  'all answered': 'Every one of these has had a reply.',
  'needs a reply': 'Nobody has answered it yet, and somebody should.',
  'needs you': 'Nobody has replied to these yet, and somebody should.',
  open: 'Still live. Nobody has said it is finished.',
  resolved: 'Somebody said it was finished. It can be reopened.',
  closed: 'Somebody said it was finished. It can be reopened.',
  'done here': 'Finished as far as this screen is concerned.',
  'said so': 'We replied, in public, under what they wrote.',
  'answer written': 'There is already a saved reply for this question.',
  reopened: 'Was marked finished and came back. Worth knowing why.',
  escalated: 'Handed up on purpose, rather than just reassigned.',

  /* --- who has it --------------------------------------------------------- */
  unassigned: 'Nobody has their name on it.',
  'nobody on it': 'Nobody has their name on it.',
  'has it now': 'Whose name is on it after the last handover.',
  yours: 'You wrote it. Only you can change or delete it.',
  'only you': 'Kept to yourself. Nobody else sees it, in the library or in their composer.',

  /* --- where a reply went ------------------------------------------------- */
  'as the brand': 'Went out in public under the business\u2019s name, not internally.',
  internal: 'Nobody outside the business saw this.',
  published: 'It is live on Instagram.',
  'not published': 'Written, and not sent anywhere.',
  'on our post': 'Left under something this business posted.',
  'on theirs': 'Left under somebody else\u2019s post, where we can moderate nothing.',
  story: 'A story mention. It expires, and the reply goes to their direct messages.',
  tag: 'Somebody named this account in a post or a comment.',
  hidden: 'Hidden from everyone but the person who wrote it. They are not told.',
  deleted: 'Gone. Ours to delete only because it was on our own post.',

  /* --- state of a thing we hold ------------------------------------------- */
  active: 'In use and working.',
  disabled: 'Switched off. Nothing of theirs is lost.',
  invited: 'Asked to join and has not signed in yet.',
  connected: 'Linked and working.',
  disconnected: 'The link is broken. Nothing is coming in.',
  disconnecting: 'Being unlinked. It stops when that finishes.',
  expired: 'Ran out. It needs renewing before it works again.',
  revoked: 'Taken away deliberately.',
  suspended: 'Stopped by us, and reversible.',
  pending: 'Started and not finished.',
  failed: 'It did not work. There should be a reason beside it.',
  'built in': 'Comes with the product. It cannot be deleted or renamed.',
  'no role yet': 'Signed in and allowed to do nothing until somebody says otherwise.',
  'gone from instagram \u00b7 we kept it': 'Deleted on Instagram. We hold what we were given before it went.',

  /* --- who put it on the list ---------------------------------------------
   * The one list on Signals holds two kinds of thing and they are NOT the
   * same claim. "Spotted" is the product asserting something moved, on its
   * own reading, and it can be wrong about what matters. "Watched" is a
   * word somebody here typed in, so it is counted whether or not it moved —
   * a flat line on a watched word is an answer, and a flat line the Eye
   * raised by itself would be a bug. Somebody who cannot tell the two apart
   * cannot tell which of those they are reading. */
  spotted: 'The Eye found this on its own. Nobody asked it to look for it.',
  watched: 'A word somebody here put on the list. It is counted because you asked, whether or not it moves.',

  /* --- how a watched term is read ----------------------------------------- */
  'the exact phrase': 'Those words together and in that order, and nothing else.',
  'all the words': 'Every word somewhere in the same message, in any order.',
  'any of the words': 'Any one of the words is enough. Catches the most, and the most that is not about you.',
};

/**
 * Patterns, for the chips whose text carries a number or a name.
 *
 * Deliberately few. A chip whose meaning cannot be given without parsing it
 * is usually a chip that should have been two.
 */
const PATTERNS = [
  [/^\d[\d,]* open$/, 'Still live, with nobody saying they are finished.'],
  [/^\d[\d,]* reopened$/, 'Marked finished and came back. Worth knowing why.'],
  [/^\d[\d,]* followers$/, 'What Instagram last told us this account has.'],
  [/^assigned: /, 'Whose name is on it.'],
];

/** The sentence for a chip, or null where there is nothing worth adding. */
export function chipMeaning(value) {
  const key = String(value ?? '').toLowerCase().replace(/[_-]+/g, ' ').trim();
  if (!key) return null;
  if (CHIP_MEANINGS[key]) return CHIP_MEANINGS[key];
  for (const [pattern, line] of PATTERNS) {
    if (pattern.test(key)) return line;
  }
  return null;
}
