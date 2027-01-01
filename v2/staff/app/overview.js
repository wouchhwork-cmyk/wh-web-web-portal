/**
 * The platform, at a glance — and the one screen somebody opens before they
 * know what they are looking for.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, panel, fig, figures, table, badge, time, count, loading, showingLine,
} from '/shared/ui.js';
import { openableRows, worstFirst, modelState, modelTone } from './console.js';

page({ portal: 'staff', title: 'Overview', subtitle: 'The platform, at a glance.', notices: true }, async ({ host }) => {
  await loading(host, async () => {
    const [overview, enterprises, health] = await Promise.all([
      data.platform.overview(), data.platform.enterprises({}), data.platform.modelHealth(),
    ]);
    return { overview, enterprises, health };
  }, ({ overview, enterprises, health }) => {
    const failing = health.filter((h) => h.failures > 0);
    /* The worst state any model is in, which is what the figure's colour
       says. `failing` above is still every model with a failure, because
       naming which one is detail and is useful below the line as well as
       above it. */
    const worstModel = health.reduce((worst, h) => {
      const state = modelState(h);
      if (state === 'failing') return 'failing';
      return worst === 'failing' ? worst : state === 'degraded' ? 'degraded' : worst;
    }, 'healthy');

    /*
     * WHICH MODEL, ON THE FIGURE, NOT IN A SECOND BANNER.
     *
     * There was an amber note under the strip repeating the last figure as
     * a sentence: a six-number row ending in "2 failed model calls" in red,
     * and then a slab underneath saying which models had failed. One fact,
     * two alarms — and the second one was the only place the model was
     * named, so the name rode on the part that is easiest to stop reading.
     * The figure keeps the count, takes the name, and links to the screen
     * that can act on it. Nothing on this screen is now said twice.
     */
    const named = failing.map((h) => `${h.provider}/${h.model}`);
    const failureDetail = named.length === 0 ? null
      : named.length <= 2 ? named.join(' and ')
        : `${named.slice(0, 2).join(', ')} and ${count(named.length - 2)} more`;

    /*
     * ORDERED, AND IT SAYS SO. A suspended tenant is the row somebody came
     * to this screen to find, and insertion order buries it wherever the
     * fixture happens to hold it. See `worstFirst` in console.js — one rule,
     * every list in this console.
     */
    const rows = worstFirst(
      enterprises.items,
      (e) => (e.status === 'suspended' ? 1 : 0),
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    );

    mount(host, [
      /*
       * THE SAME METRIC STRIP THE BUSINESS PORTAL USES.
       *
       * These were six loose `stat()`s in a 3-column grid: no container, no
       * rank, six numbers of identical weight floating on the page. Across
       * the hall the same six facts would have been one divided card with a
       * lead column — and the two portals are read by the same people on the
       * same day, so a figure should not change shape depending on which
       * door somebody came in through.
       *
       * The lead is the business count because every other number here is a
       * rate over that denominator. The last two carry a tone when they are
       * not zero, which draws a 2px rule across the top of that column; the
       * mechanism and the reasoning for it are in `.fig.warn` in
       * css/editorial.css, and the word under the number is what settles
       * the meaning either way.
       */
      figures([
        fig({ n: count(overview.enterprises.total), k: 'businesses', href: '/app/businesses.html' }),
        fig({ n: count(overview.conversationsToday), k: 'conversations today' }),
        fig({ n: count(overview.repliesToday), k: 'replies today' }),
        fig({ n: count(overview.assistantDrafts), k: 'assistant drafts' }),
        fig({
          n: count(overview.enterprises.suspended),
          k: 'suspended',
          href: '/app/businesses.html',
          tone: overview.enterprises.suspended ? 'warn' : null,
        }),
        fig({
          n: count(overview.failedCalls),
          k: 'failed model calls',
          d: failureDetail,
          href: '/app/model-health.html',
          /*
           * RED FOR AN OUTAGE, NOT FOR A FAILURE.
           *
           * This was `overview.failedCalls ? 'bad' : null` — any failure at
           * all, in red, under a figure that is a raw count. Two out of
           * three hundred and eleven got the same rule as a provider that
           * is down. The figure keeps the count, because the count is what
           * somebody quotes; the COLOUR follows the worst share any model
           * is running at, which is what they judge on. Same rule as the
           * State column on the screen this links to.
           */
          tone: modelTone(worstModel) ?? null,
        }),
      ]),

      /*
       * A SECTION, NOT A SECOND SCREEN. The index belongs to Businesses;
       * what it is doing here is answering "who is on the platform" without
       * costing a navigation. So it says how much of the list it is showing
       * and puts the door to the rest of it beside the heading, rather than
       * implying that six rows are all there is.
       */
      panel('Businesses', {
        action: el('a.actbtn.quiet.sm', { href: '/app/businesses.html' }, 'All businesses'),
      }, card(null, null, [
        openableRows(table(
          [
            { head: 'Name', cell: (e) => e.name },
            { head: 'Status', class: 'tight', cell: (e) => badge(e.status) },
            { head: 'People', class: 'num', cell: (e) => count(e.employeeCount) },
            { head: 'Channels', class: 'num', cell: (e) => count(e.channelCount) },
            { head: 'Features', class: 'num', cell: (e) => count(e.features.length) },
            { head: 'Joined', cell: (e) => time(e.createdAt) },
          ],
          rows,
          {
            empty: 'No businesses on the platform yet.',
            onRow: (e) => (location.href = `businesses.html?e=${e.refId}`),
          },
        )),
        el('p.hint.listshowing', showingLine({
          shown: rows.length,
          start: enterprises.pagination.start,
          matched: enterprises.pagination.matched,
          total: enterprises.pagination.matched,
          unit: 'businesses',
          order: 'anything suspended first',
          whole: 'on the platform',
        })),
      ])),
    ]);
  });
});
