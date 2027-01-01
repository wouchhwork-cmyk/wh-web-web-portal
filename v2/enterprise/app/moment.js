/**
 * A moment — one spike, with the explanation attached.
 *
 * THE EXPLANATION IS THE PRODUCT. "Mentions are up 340%" is an alarm, and an
 * alarm with no cause is just a worse mood. This screen answers the four
 * questions somebody actually has, in the order they have them: how big,
 * who drove it, what are they saying, and what hangs off it.
 *
 * WHO DROVE IT IS THE PART AN INBOX CANNOT TELL YOU, and on the brigading
 * moment it is the entire finding: twenty-three comments from accounts with
 * a combined nine hundred followers, fourteen of them made this month, is
 * not an audience turning on you. A community manager reading those
 * twenty-three one at a time has no way to see that, and will spend the
 * afternoon believing something false about their own customers.
 *
 * The quotes are a SAMPLE AND SAY SO. Three things somebody said is enough
 * to recognise a mood and not enough to be mistaken for the whole of it.
 */
import { page, param } from '/shared/page.js';
import { setTitle } from '/shared/shell.js';
import { data } from '/shared/data/index.js';
import { MOODS } from '/shared/mood.js';
import {
  el, mount, card, panel, count, compact, columns, meter, loading, badge, stamp, time,
  note, avatar, button, toast, form, input, confirmDialog, windowChip, select, emptyState,
  fig, figures, rangeControl, windowLabel,
} from '/shared/ui.js';

/**
 * The verdicts a person may give. `unclear` is on the list deliberately — a
 * closing form that only offers "it worked" and "it did not" collects
 * optimism, because the honest answer to most of these is that something
 * else changed at the same time.
 */
const VERDICT = {
  worked: { label: 'It worked', tone: 'good' },
  /*
   * `tone: 'accent'` WAS A TONE THAT DOES NOT EXIST. The badge takes
   * good / warn / bad / info and there is no `.badge.accent` rule anywhere,
   * so "Moving" has been asking for a colour and silently rendering plain
   * since this table was written — a lie in the source that the next reader
   * would have trusted. The plain rendering is also the right one: "moving"
   * means somebody has started and the numbers have not settled, which is
   * not a status worth one of four reserved colours. The word says it.
   */
  moving: { label: 'Moving', tone: null },
  did_not: { label: 'It did not work', tone: 'bad' },
  unclear: { label: 'Could not tell', tone: null },
  untouched: { label: 'Nothing done yet', tone: 'warn' },
};


page({ portal: 'enterprise', title: 'A moment', subtitle: null }, async ({ host }) => {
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

  await draw();

  async function draw() {
  await loading(host, () => data.moments.get(refId), (moment) => {
    setTitle(moment.title);
    const lift = moment.baseline > 0 ? Math.round((moment.count / moment.baseline) * 10) / 10 : null;
    const driverReach = moment.drivers.reduce((sum, d) => sum + d.followerCount, 0);

    mount(host, [
      el('p.backlink', el('a', { href: '/app/signals.html' }, '← Signals')),

      el(`div.momenthead.${moment.tone}`, [
        el('div.momenthead-top', [
          /* Whose finding this is, in the same slot a watched word's page
             says the same thing about itself. One list sends people to both
             and the tag is what says which kind of thing they opened. */
          badge('Spotted'),
          badge(moment.status === 'rising' ? 'Still rising' : moment.status === 'cooling' ? 'Cooling off' : 'Settled',
            moment.status === 'rising' && moment.tone !== 'flat'
              ? (moment.tone === 'good' ? 'good' : 'bad')
              : null),
          /* "Started 4d ago", with the exact moment on hover — the way
           * every other time in this product is written. It printed a full
           * machine timestamp down to the second, which nobody reads and
           * nothing on this page needs. */
          el('span.hint', ['Started ', time(moment.startedAt)]),
        ]),
        /*
         * THE TITLE IS NOT PRINTED TWICE. `setTitle` puts it in the
         * masthead at 30px; this said it again 222px lower at 20px — the
         * same string, the second time SMALLER than "How it built" and
         * every other section heading beneath it. The card keeps the two
         * things the masthead cannot carry: what kind of finding this is,
         * and the Eye's one-line explanation of it.
         */
        el('p', moment.line),
      ]),

      /*
       * ═══════════════════════════════════════════════════════════════════
       * THREE FIGURES, RANKED — AND THE EXPLANATION IN AN INK PEOPLE CAN
       * READ.
       *
       * These were three `.stat` tiles of identical size, which is the
       * component for "a plain grid of counts where every number genuinely
       * is a peer". They are not peers: the count is why you opened the
       * page, the multiple is what makes it a moment rather than a Tuesday,
       * and the reach is the one that decides whether to care. Equal weight
       * handed the reader the ranking to work out, every time.
       *
       * Worse, `.stat` has a slot for a figure and a slot for its name and
       * no slot for a sentence, so the two sentences were smuggled in as a
       * SECOND `.k` carrying an inline `color: var(--ink-faint)`. Tertiary
       * is the bottom of the three-step ink ramp — chrome you have read a
       * hundred times already and are meant to be able to skip. "The number
       * that decides whether this is big or just loud" is said nowhere else
       * in the product, so it is not skippable. Both steps clear AA on the
       * rendered page, so this is a hierarchy fix and not a contrast one;
       * in dark it is a visible lift too, #83888f to #b1b4b8. `fig()` has
       * the slot (`.fig-d`, secondary ink) and the ranking, which is
       * exactly the shape of this row.
       * ═══════════════════════════════════════════════════════════════════
       */
      figures([
        fig({ n: count(moment.count), k: 'in seven days' }),
        fig({
          n: lift ? `${lift}×` : '—',
          k: 'this business\u2019s normal',
          d: `Normally ${count(moment.baseline)} a week.`,
        }),
        fig({
          n: compact(driverReach),
          k: 'reach behind it',
          d: 'The combined following of the accounts driving it \u2014 the number that '
            + 'decides whether this is big or just loud.',
        }),
      ]),

      /*
       * ═══════════════════════════════════════════════════════════════════
       *  IT RANGES NOW, AND THAT IS THE DIFFERENCE BETWEEN RAISING A SPIKE
       *  AND CLOSING ONE.
       * ═══════════════════════════════════════════════════════════════════
       *
       * This was one hard-coded week — the window a moment is BORN in, and
       * almost never the window it is read in. By the time there is a case
       * file against it the question has moved on from "what did it do on
       * Tuesday" to "is it actually over", and a chart that can only answer
       * the first cannot be used to settle the second. Closing it honestly
       * is the whole point of the screen.
       *
       * THE RECORDED WEEK IS EXACT AND THE REST IS SHAPE, which the hint
       * says rather than leaving somebody to assume a year of measurement.
       * See `moments.series` in the fixtures for the split.
       */
      chartPanel(moment),

      panel('How people felt about it', null, meter(MOODS.map((m) => ({ ...m, count: moment.mood[m.key] ?? 0 })))),

      /*
       * THE LOOP. The half of this category that is missing everywhere, and
       * the half that gets a tool renewed.
       *
       * The post-mortems on social listening all land in the same place:
       * tools raise alarms and then "rarely provide guidance on what to do
       * with the information", so after a month the reports go unread. A
       * moment that is only ever a notification teaches people to stop
       * looking at notifications.
       *
       * So this is a small case file. You say what was done, in a sentence,
       * append-only. The before-and-after count is MEASURED; the verdict is a
       * person's. Keeping both is the point — the numbers say what changed,
       * the person says whether that was them.
       */
      outcomeCard(moment),

      /*
       * The driver table is sorted by reach and shows the follower count as a
       * first-class column rather than a footnote. On the brigading moment,
       * reading down that column IS the finding.
       */
      panel('Who drove it', driverNote(moment),
        el('ul.drivers', moment.drivers.map(driverRow))),

      moment.quotes.length
        ? panel('What they said', 'A sample — enough to recognise the mood, not the whole of it.',
            el('ul.quotes', moment.quotes.map(quoteRow)))
        : null,

      /*
       * A POST THIS PAGE COULD NAME AND COULD NOT OPEN.
       *
       * "The post it hangs off" printed a caption and two counts and stopped
       * there, which on the one screen whose whole job is explaining a spike
       * made the thing that caused it the one thing you could not go and
       * look at. The comments under it are where the spike actually is.
       *
       * A link, not a button: middle-click, open-in-a-new-tab and "where
       * does this go" in the status bar are what somebody reading a finding
       * and keeping the finding open actually does.
       */
      moment.related
        ? panel('The post it hangs off', null, el('div.relpost', [
            el('p.relpost-caption',
              el('a.wholink', { href: `/app/posts.html?p=${moment.related.refId}` },
                `“${moment.related.caption}”`)),
            el('p.hint', [
              `${count(moment.related.likeCount)} likes · ${count(moment.related.commentCount)} comments · published `,
              time(moment.related.publishedAt),
            ]),
          ]))
        : null,

      moment.sample.length
        ? panel('Conversations from this', null, el('ul.samplethreads', moment.sample.map(sampleRow)))
        : null,
    ].filter(Boolean));
  });
  }

  /** The curve, over any stretch somebody asks for. */
  function chartPanel(moment) {
    /*
     * ITS OWN BOX, NOT THE LINE CHART'S.
     *
     * This borrowed `.wlchart` from Signals, whose `min-height: 300px` is
     * the height of a line chart. What goes in here is seven columns —
     * about 115px with its axis — so the panel held 185px of nothing under
     * every moment's week, measured at 210px of dead space between the last
     * column and the heading below it. The same floor, sized for what this
     * actually draws.
     */
    const body = el('div.momentchart');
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
      mount(body, columns(read.curve, {
        days: read.days,
        /*
         * THREE ANSWERS, NOT TWO. This read `=== 'good' ? 'good' : 'bad'`,
         * which was safe while every moment in the fixtures was one or the
         * other and became a lie the moment one was neither: a topic that
         * is merely steady — 19 happy against 20 neutral, no majority — had
         * its whole week painted in the alarm red. `flat` is the answer the
         * mood rule actually returns for a mix, and the same grey the list
         * on Signals draws that row in.
         */
        tone: moment.tone === 'good' ? 'good' : moment.tone === 'bad' ? 'bad' : 'flat',
        unit: read.grain === 'week' ? 'mentions a week' : 'mentions',
      }));
    }, { skeleton: 4 });

    const { node: rangeset } = rangeControl({
      view: chartView,
      onChange: () => void load(),
      label: 'How far back the chart goes',
    });

    const host = panel('How it built', {
      note: windowNote,
      hint: 'The axis starts at zero. The seven days this was raised over are the '
        + 'counts we kept; anything further back is this topic at its usual rate, '
        + 'which is there to show you what it looked like before it moved.',
      action: rangeset,
    }, body);

    void load();
    return host;
  }

  /** The case file: what was done, and whether it moved. */
  function outcomeCard(moment) {
    const r = moment.response;
    const v = VERDICT[r?.verdict ?? 'untouched'] || VERDICT.unclear;
    const closed = r?.state === 'closed';

    return panel(
      closed ? 'What was done about it' : 'What are you doing about it?',
      closed
        ? 'Closed. Kept so the next person can see what was tried.'
        : 'Record it in a sentence. It gets read back weeks later by somebody who was not in the room.',
      el(`div.outcome.${r?.verdict ?? 'untouched'}`, [
        el('div.outcome-head', [
          badge(v.label, v.tone),
          r && r.state !== 'open' ? el('span.hint', ['opened ', time(r.openedAt)]) : null,
          closed ? el('span.hint', ['closed ', time(r.closedAt)]) : null,
        ].filter(Boolean)),

        /* Before and after, side by side. This is the line nobody else in
         * this category can print. */
        r
          ? el('div.outcome-then', [
              el('strong', count(r.countAtOpen)),
              el('span.arrow', '\u2192'),
              el('strong', count(r.countNow)),
              el('span.hint', 'when it opened, and now'),
            ])
          : null,

        r?.verdictLine ? el('p', r.verdictLine) : null,

        /*
         * WHAT WE SAW, AND WHAT SOMEBODY TOLD US \u2014 MARKED APART.
         *
         * A `recorded` line went through this product: a reply sent, a comment
         * hidden or deleted. The system observed it, so the name on it is a
         * fact and not a claim.
         *
         * A `noted` line is somebody typing. Chasing a courier, deciding not
         * to respond, blocking an account in the Instagram app \u2014 Instagram has
         * no block endpoint and sends no event when one happens, so the only
         * route into this list is a person writing it down.
         *
         * Both belong here. Printing them identically does not: a log whose
         * reader cannot tell measurement from testimony is not evidence of
         * anything, and this page exists to be read back weeks later by
         * somebody who was not in the room.
         */
        r?.actions?.length
          ? el('ul.actions', r.actions.map((a) => el(`li.act-${a.kind ?? 'noted'}`, [
              el('span.when', time(a.at)),
              el('span', [
                a.kind === 'recorded'
                  ? badge('done here', 'good')
                  : badge('said so', null),
                ' ', a.what, el('span.who', a.by),
              ]),
            ])))
          : el('p.hint', { style: 'margin:8px 0 0' },
              'Nothing recorded yet. Even \u201Cdecided to do nothing\u201D is worth writing down \u2014 '
              + 'it is the answer somebody will want in three weeks.'),

        /* The distinction is material — it is why the two columns differ — so
         * it stays. Told as what each column means, not as what our
         * integration can and cannot see. */
        el('p.hint', { style: 'margin:12px 0 0' },
          'Done here was done through this portal and is recorded. Said so is somebody\u2019s own '
          + 'note \u2014 anything done in the Instagram app is not recorded here, blocking included.'),

        closed ? null : actionForm(moment, r),
      ].filter(Boolean)),
    );
  }

  function actionForm(moment, response) {
    return el('div', { style: 'margin-top:14px' }, [
      form([
        el('div.row', [
          input('what', {
            placeholder: 'Chased the courier for every order from the 28th',
            maxlength: 280, required: true, 'aria-label': 'What was done',
          }),
          el('button', { type: 'submit', text: 'Write it down' }),
        ]),
        /* "Write it down", not "Record it". Everything typed here is
         * somebody's own account of what they did, and the button should not
         * imply the system watched it happen. */
        el('p.hint', { style: 'margin:8px 0 0' },
          'This goes in as your note. Replies, hides and deletes made here are added on their own.'),
      ], async (values, formNode) => {
        try {
          await data.moments.act(moment.refId, values.what);
          toast('Recorded.');
          formNode.reset();
          void draw();
        } catch (error) {
          toast(error.message || 'That did not save.', 'bad');
        }
      }),

      /* Closing is gated on having recorded something, in the API as well as
       * here, because a moment closed with an empty record is exactly the
       * unread report this screen exists to replace. */
      response?.actions?.length
        ? el('div.row', { style: 'margin-top:12px' }, button('Close this moment', () => close(moment), 'quiet'))
        : null,
    ].filter(Boolean));
  }

  async function close(moment) {
    const picker = el('select', { 'aria-label': 'Did it work?' }, [
      el('option', { value: 'worked', text: 'It worked' }),
      el('option', { value: 'did_not', text: 'It did not work' }),
      el('option', { value: 'unclear', text: 'Could not tell \u2014 other things changed too' }),
    ]);
    const ok = await confirmDialog({
      title: `Close \u201C${moment.title}\u201D?`,
      body: [
        'It stops appearing as open and moves to the record on Today and the Dashboard.',
        'Nothing is sent to anybody. The counts keep running either way.',
        picker,
      ],
      confirmText: 'Close it',
      cancelText: 'Leave it open',
      tone: null,
    });
    if (!ok) return;
    try {
      await data.moments.close(moment.refId, { worked: picker.value });
      toast('Closed.');
      void draw();
    } catch (error) {
      toast(error.message || 'That did not go through.', 'bad');
    }
  }
});

/* The sentence that turns a table into a finding. Said in words, because the
 * whole point is that the numbers alone were being misread. */
function driverNote(moment) {
  const reach = moment.drivers.reduce((sum, d) => sum + d.followerCount, 0);
  if (reach < 5000) {
    return 'Read the follower column before you read anything else. This is a handful of very small, '
      + 'very new accounts posting repeatedly — not your audience.';
  }
  return 'Ordered by reach. One account posting three times carries further than thirty posting once.';
}

/*
 * EVERY HANDLE ON THIS SCREEN IS A WAY IN.
 *
 * "Who drove it" is the finding this page exists for, and the next question
 * a person has about any row of it — is this a regular, have they complained
 * before, did we ever answer them — is the whole of the person page. Both
 * lists printed the handle as a bare `<strong>`, so the one screen in the
 * product that NAMES twenty accounts was the one screen that would not open
 * any of them, and the only route to a driver was retyping their handle into
 * search.
 *
 * `.wholink` is the product's handle link and it carries no padding on
 * purpose: it is one of the two deliberate WCAG 2.5.8 exceptions, a link
 * constrained by the line-height of the text beside it. Padding it to 24px
 * would push the follower column off the row and break the one alignment
 * this table is read down.
 */
function whoLink(handle, children) {
  return el('a.wholink', { href: `/app/person.html?h=${encodeURIComponent(handle)}` }, children);
}

function driverRow(driver) {
  return el('li.driver', [
    avatar(driver.handle),
    el('span.driver-who', [
      whoLink(driver.handle, el('strong', driver.handle)),
      /* NOT THE ACCENT. `badge(…, 'info')` paints the accent tint, and a
         driver table is up to twenty rows: I0.7 allows one accented element
         per region and this would have spent it twenty times on a platform
         fact nobody acts on. The word is the signal. */
      driver.isVerified ? badge('verified', null) : null,
    ].filter(Boolean)),
    el('span.driver-reach', [el('strong', compact(driver.followerCount)), el('span', 'followers')]),
    /* "3×" is shorthand for a unit the row never names. Three what — three
       posts, three times the baseline, three days? The column header says
       nothing and the number is the second thing read on a brigading
       moment. */
    el('span.driver-posts', `${driver.posts} ${driver.posts === 1 ? 'post' : 'posts'}`),
  ]);
}

function quoteRow(quote) {
  const tone = MOODS.find((m) => m.key === quote.mood);
  return el('li.quote', [
    el('div.quote-head', [
      whoLink(quote.handle, el('strong', quote.handle)),
      el('span.hint', compact(quote.followerCount)),
      tone ? el('span.moodchip', [el(`span.meter-dot.${tone.tone}`), tone.label]) : null,
    ].filter(Boolean)),
    el('p', `“${quote.text}”`),
  ]);
}

function sampleRow(conversation) {
  return el('li', el('a.samplethread', { href: `/app/inbox.html?c=${conversation.refId}` }, [
    el('span.samplethread-who', [
      el('strong', conversation.customer.handle),
      el('span.hint', compact(conversation.customer.followerCount)),
    ]),
    el('span.samplethread-what', conversation.subject),
    el('span.hint', time(conversation.lastMessageAt)),
  ]));
}
