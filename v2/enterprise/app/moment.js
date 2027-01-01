/**
 * A moment — one spike the Eye found on its own, with the explanation
 * attached.
 *
 * THE EXPLANATION IS THE PRODUCT. "Mentions are up 340%" is an alarm, and an
 * alarm with no cause is just a worse mood. This screen answers the
 * questions somebody actually has, in the order they have them: how big, how
 * it sounded, what is being done about it, who drove it, what they said, and
 * the things it is actually made of.
 *
 * WHO DROVE IT IS THE PART AN INBOX CANNOT TELL YOU, and on the brigading
 * moment it is the entire finding: twenty-three comments from accounts with
 * a combined nine hundred followers, fourteen of them made this month, is
 * not an audience turning on you. A community manager reading those
 * twenty-three one at a time has no way to see that, and will spend the
 * afternoon believing something false about their own customers.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 *  THIS IS word.html WITH ONE CHIP CHANGED, AND SHARING IS WHAT ENFORCES IT.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * A watched word is measured exactly as a spotted topic is — the same four
 * moods, the same window, the same split by kind, the same accounts, the same
 * interactions — and one list on Signals sends people to both pages. They
 * were written apart and drifted: this one had a mood breakdown, a case file,
 * a driver table and a sample; the other had a count and a button to the
 * inbox. Every section on both now comes out of `shared/finding.js`, so the
 * next one cannot be added to one page and forgotten on the other. What stays
 * here is what is genuinely about a MOMENT: the words on its chips, the
 * window its curve is read against, and the post it hangs off.
 */
import { page, param } from '/shared/page.js';
import { setTitle } from '/shared/shell.js';
import { data } from '/shared/data/index.js';
import { partnerTags } from '/shared/gallery.js';
import {
  findingHead, findingFigures, findingChart, madeOf, caseFilePanel,
  driversPanel, placesPanel, interactionsPanel, tileBuilders, workStrip,
} from '/shared/finding.js';
import {
  el, mount, panel, count, loading, time, emptyState,
  rangeControl, windowLabel,
} from '/shared/ui.js';

const STATUS = {
  rising: 'Still rising',
  cooling: 'Cooling off',
  settled: 'Settled',
};

page({ portal: 'enterprise', title: 'A moment', subtitle: null }, async ({ host, me }) => {
  const refId = param('m');
  if (!refId) {
    /* A moment is always arrived at from somewhere. Landing here cold is not
     * an error state, so it does not wear one — it says what a moment is and
     * opens the screen that lists them. */
    mount(host, emptyState({
      mark: 'wh-signal',
      title: 'No moment opened yet',
      body: 'A moment is one spike with its explanation attached — how big it is, who '
        + 'drove it, and what they said. Signals is where this week’s are listed.',
      action: el('a.btn.quiet', { href: '/app/signals.html' }, 'Go to Signals'),
    }));
    return;
  }

  /* The chart's own window, outside `draw` so changing the range does not
     reload the case file, the drivers and the quotes under it — and so it
     survives a redraw when somebody records an outcome. */
  const chartView = { range: 'week', from: null, to: null };

  /*
   * WHO MAY DO WHAT, read once. Replying is a write and so is closing: a
   * role granted `conversations.view` alone is here to read, and must not be
   * shown controls that change what everybody else on the account sees.
   */
  const canAssign = me.permissions.includes('conversations.assign');
  const canReply = me.permissions.includes('conversations.reply');
  const canHandle = canReply || canAssign;

  const [people, filterSet] = await Promise.all([
    data.team.employees({}), data.interactions.filters(),
  ]);

  /* HELD ACROSS REDRAWS, so recording an action does not quietly drop half a
     selection somebody is still building. */
  const picked = new Set();
  /* Which of the interactions are being shown. Outside `draw` for the same
     reason the range is: a redraw must not silently widen a narrowed list. */
  const view = { filters: [], open: false };
  let strip = null;

  await draw();

  async function draw() {
    await loading(host, async () => {
      /* One call for the whole page, not one per section. The stars are a
         set of ids; every card asks the set rather than the server. */
      const [moment, starred, tags] = await Promise.all([
        /* WITH THE NARROWING STILL ON. A redraw after somebody hands a card
           over must not quietly widen the list they were working through. */
        data.moments.get(refId, { filters: view.filters }),
        data.starred.keys(), partnerTags(me),
      ]);
      return { moment, starred: new Set(starred), tags };
    }, ({ moment, starred, tags }) => {
      setTitle(moment.title);

      strip = workStrip({
        picked,
        people: people.items,
        canAssign,
        canHandle,
        onDone: () => draw(),
      });
      /* The ticks live on the cards and the count lives on the strip, so
         the two have to be introduced to each other once per draw. */
      picked.onChange = () => strip?.redraw();

      const tile = tileBuilders({
        /* The whole person, not the ref — `canPartner` reads the features
           and the permissions off it. See the note in `tileBuilders`. */
        me,
        starred,
        tags,
        people: people.items,
        canReply,
        canAssign,
        canHandle,
        filterSet,
        picked,
        reload: () => draw(),
      });

      mount(host, [
        el('p.backlink', el('a', { href: '/app/signals.html' }, '← Signals')),

        findingHead({
          kind: 'spotted',
          tone: moment.tone,
          statusLabel: STATUS[moment.status] ?? 'Settled',
          /* A moment with no verdict gets no colour on its status either.
             `flat` is what the mood rule returns for a mix with no majority,
             and it is not a quiet "bad". */
          statusTone: moment.status === 'rising' && moment.tone !== 'flat'
            ? (moment.tone === 'good' ? 'good' : 'bad')
            : null,
          since: 'Started',
          startedAt: moment.startedAt,
          by: null,
          line: moment.line,
        }),

        findingFigures(moment, {
          countLabel: 'in seven days',
          liftLabel: 'this business’s normal',
          liftDetail: `Normally ${count(moment.baseline)} a week.`,
        }),

        madeOf(moment),

        /*
         * ═══════════════════════════════════════════════════════════════════
         *  IT RANGES, AND THAT IS THE DIFFERENCE BETWEEN RAISING A SPIKE AND
         *  CLOSING ONE.
         * ═══════════════════════════════════════════════════════════════════
         *
         * This was one hard-coded week — the window a moment is BORN in, and
         * almost never the window it is read in. By the time there is a case
         * file against it the question has moved on from "what did it do on
         * Tuesday" to "is it actually over", and a chart that can only answer
         * the first cannot be used to settle the second.
         */
        chartPanel(moment),

        caseFilePanel({ ...moment, name: moment.title }, {
          noun: 'moment',
          act: (what) => data.moments.act(refId, what),
          close: (worked) => data.moments.close(refId, { worked }),
          redraw: draw,
        }),

        driversPanel(moment),

        placesPanel(moment),

        interactionsPanel(moment, {
          me: me.employeeRefId,
          view,
          refilter: (filters) => data.moments.get(refId, { filters }),
          filterSet,
          strip,
          tile,
          madeLine: 'Everything behind this spike that we hold, as the cards it wears on '
            + 'every other screen. Narrow it by mood, by what it is, or down to what is '
            + 'still on nobody \u2014 and hand any of it over without leaving the page.',
          emptyLine: null,
          emptyBody: 'Nothing from this spike is held here. The count above is what was '
            + 'measured; what arrives in the inbox and the grids is a subset of it.',
        }),
      ].filter(Boolean));
    });
  }

  /** The curve, over any stretch somebody asks for. */
  function chartPanel(moment) {
    /*
     * ITS OWN BOX, NOT THE LINE CHART'S.
     *
     * This borrowed `.wlchart` from Signals, whose `min-height: 300px` is
     * the height of a line chart. What goes in here is columns and an axis,
     * so the panel held 185px of nothing under every moment's week.
     */
    const body = el('div.findingchart');
    /* A live node rather than a string: `panel()` takes its note once and
       this one changes every time the range does. Named `windowNote` and
       not `note`, which is the imported `note()` from ui.js — shadowing it
       inside this function would work until somebody reached for a callout
       in here and got a `<span>` back with no error. */
    const windowNote = el('span');

    const load = () => loading(body, () => data.moments.series(moment.refId, {
      range: chartView.range,
      from: chartView.range === 'custom' ? chartView.from : null,
      to: chartView.range === 'custom' ? chartView.to : null,
    }), (read) => {
      windowNote.textContent = windowLabel(read.from, read.to);
      mount(body, findingChart(read));
    }, { skeleton: 4 });

    const { node: rangeset } = rangeControl({
      view: chartView,
      onChange: () => void load(),
      label: 'How far back the chart goes',
    });

    /*
     * THE SAME HEADING AS word.html, AND IT TOOK THREE GOES TO GET RIGHT.
     *
     * "How it built" was right for a spike and wrong for a word, because
     * nothing builds a word — somebody types it and we count it. "How often
     * it was said" was right for a word and wrong for a spike, which is not
     * a thing that is said. Either one forces the two pages apart on the one
     * section a reader compares between them, over a difference in English
     * rather than a difference in the thing.
     *
     * "Moved" is the product's own word for this — the list these pages are
     * opened from is called What moved — and it is true of both. The hint
     * under it still says which kind of thing is being described, which is
     * where that belongs.
     */
    const node = panel('How it moved, and how it sounded', {
      note: windowNote,
      hint: 'The axis starts at zero and every bar is split by how the interactions in '
        + 'it sounded. The seven days this was raised over are the counts we kept; '
        + 'anything further back is this topic at its usual rate, which is there to '
        + 'show you what it looked like before it moved.',
      action: rangeset,
    }, body);

    void load();
    return node;
  }
});
