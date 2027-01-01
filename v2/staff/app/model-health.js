/**
 * What the providers are actually doing.
 *
 * A FAILED CALL IS AN ASSISTANT THAT STAYED QUIET. It never means it guessed,
 * and that is the sentence this screen exists to keep true — which is why the
 * share of calls that failed now sits beside the count. Two failures out of
 * four is an outage; two out of three hundred is a Tuesday, and the raw count
 * reads the same either way.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { mount, card, table, badge, time, count, pct, loading, el, showingLine } from '/shared/ui.js';
import { worstFirst, modelFailureShare, modelState, modelTone } from './console.js';

page({ portal: 'staff', title: 'Model health', subtitle: 'What the providers are actually doing.' }, async ({ host }) => {
  await loading(host, () => data.platform.modelHealth(), (health) => {
    /* Shared with the Overview, which paints the same fact as a figure.
       See `modelState` in console.js for why neither judges on the count. */
    const share = modelFailureShare;
    /* Worst first — the console's one ordering rule, applied here for the
     * same reason Rate limits applies it: the row somebody came to find is
     * the one going wrong. A model nobody called has a failure share of zero
     * and sorts last, which is right — it is not healthy, it is untested,
     * and the word in its State column is the one that says so. */
    const rows = worstFirst(health, share, (a, b) => b.callsLastHour - a.callsLastHour);

    /*
     * NO SUMMARY BANNER ABOVE THE TABLE.
     *
     * There is an obvious one to write — "1 of 2 models is failing calls:
     * gemini/gemini-2.5-flash" — and it would be the THIRD time somebody
     * read that sentence on the way here, after the notice bar and the
     * Overview's own figure, both of which link to this screen. What this
     * screen owes a person who followed that link is the detail: which
     * model, how often, out of how many, and how long ago. The ordering and
     * the share column are that answer; a banner is the question again.
     */
    mount(host, card(null, 'A failed call means an assistant stayed quiet. It never means it guessed.', [
      table(
        [
          { head: 'Model', cell: (r) => el('span.mono', `${r.provider}/${r.model}`) },
          { head: 'Calls (1h)', class: 'num', cell: (r) => count(r.callsLastHour) },
          { head: 'Failures', class: 'num', cell: (r) => count(r.failures) },
          /* THE SHARE, BESIDE THE COUNT RATHER THAN INSTEAD OF IT: the count
           * is the thing somebody quotes, the share is the thing they judge
           * on, and neither stands in for the other. */
          {
            head: 'Failed',
            class: 'num',
            cell: (r) => (r.callsLastHour ? pct(share(r), { digits: 1 }) : '\u2014'),
          },
          { head: 'p50', class: 'num', cell: (r) => (r.p50Ms === null ? '\u2014' : `${count(r.p50Ms)} ms`) },
          { head: 'p95', class: 'num', cell: (r) => (r.p95Ms === null ? '\u2014' : `${count(r.p95Ms)} ms`) },
          {
            head: 'State',
            class: 'tight',
            /*
             * THE SHARE DECIDES THIS, NOT THE COUNT.
             *
             * It read `failures > 0 ? 'degraded'`, which badged two failures
             * out of three hundred and eleven amber — on the one screen whose
             * own heading says that is a Tuesday, two columns along from the
             * share column that exists to say so. A word in a State column
             * that contradicts the number beside it teaches people to stop
             * reading the column.
             */
            cell: (r) => {
              const state = modelState(r);
              return badge(state, modelTone(state));
            },
          },
          { head: 'Last failure', cell: (r) => time(r.lastFailureAt) },
        ],
        rows,
        { empty: 'No model has been called in the last hour.' },
      ),
      rows.length
        ? el('p.hint.listshowing', showingLine({
          shown: rows.length,
          matched: rows.length,
          total: rows.length,
          unit: 'models',
          order: 'the largest share of failures first',
        }))
        : null,
    ].filter(Boolean)));
  });
});
