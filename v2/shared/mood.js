/**
 * ══════════════════════════════════════════════════════════════════════════
 *  HOW IT SOUNDED — one vocabulary, and one rule for reading it
 * ══════════════════════════════════════════════════════════════════════════
 *
 * Five page modules each carried their own byte-identical copy of the mood
 * table — Today, Signals, Dashboard, Your account, A moment — and two of
 * them carried the dominance rule as well, written out twice in two
 * different shapes. The note beside one of the copies explained why:
 *
 *     "A SECOND COPY OF signalRow's RULE IN signals.js, and deliberately
 *      the same rule: the two screens print the same five topics, and a
 *      verdict that disagreed between them would be the product
 *      contradicting itself one click apart. It is four lines rather than
 *      an import because both files are page entry modules — importing one
 *      into the other would run its page()."
 *
 * Every word of that is right, including the danger. The conclusion is the
 * only part that does not follow: a page entry module is a bad place to
 * import FROM, which is an argument for a third file, not for a second
 * copy. This is the third file. It runs nothing when imported.
 *
 * It is not in `ui.js`, which is the generic kit and knows nothing about
 * what this product sells, and not in `gallery.js`, which is the domain
 * layer but is 4,900 lines — five screens loading all of it for a table of
 * four rows is a worse trade than the duplication was.
 */

/**
 * THE FOUR THINGS A MESSAGE CAN SOUND LIKE, in the order they are shown.
 *
 * `unclear` is "Could not tell" and not "Unknown" or "Other", because the
 * reading is ours: the honest label says WE could not tell, rather than
 * implying the customer was somehow unclear. It is `unknown` tone, which is
 * grey — a verdict we did not reach is not a neutral verdict.
 */
export const MOODS = [
  { key: 'happy', label: 'Happy', tone: 'good' },
  { key: 'neutral', label: 'Neutral', tone: 'flat' },
  { key: 'unhappy', label: 'Unhappy', tone: 'bad' },
  { key: 'unclear', label: 'Could not tell', tone: 'unknown' },
];

/**
 * The mood that dominates a set of counts, as a tone — or `flat` where none
 * does. A topic is only happy or unhappy if MOST of it is.
 *
 * GREEN MEANS HAPPY, NOT "NOT ANGRY". An earlier version of this rule drew
 * anything under 15% unhappy as green, which made Oat milk — 20 neutral
 * against 19 happy — a delight. A majority is the whole test, and where
 * there is no majority the answer is `flat` and not the accent: blue means
 * "you can press this" everywhere else in this product and means nothing at
 * all in a mood legend, so a row drawn in it was drawn in a colour its own
 * key could not explain. Grey is in the key, and is what a mix without a
 * majority actually is.
 */
export function moodTone(mood) {
  if (!mood) return 'flat';
  const total = Math.max(Object.values(mood).reduce((sum, n) => sum + n, 0), 1);
  if (mood.unhappy / total > 0.5) return 'bad';
  if (mood.happy / total > 0.5) return 'good';
  return 'flat';
}
