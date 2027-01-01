/**
 * Partnerships — the one screen where being slow has a number on it.
 *
 * A COLLABORATION OFFER IS NOT A MESSAGE TO ANSWER, IT IS A LEAD WITH A
 * STAGE. The customer asked for business proposals to be "cornered", and
 * cornering them in an inbox lane is only half the job: an inbox has two
 * states, read and unread, and a deal has five. Left in a lane, an offer gets
 * answered once, politely, and then nobody can say whose it is or what
 * happened to it.
 *
 * Our own data is the argument. On the unanswered-questions list, "who
 * handles partnerships" is the SMALLEST count and the LARGEST reach — 31
 * asks against 3.1M followers, median age two days. Thirty-one is not an
 * inbox problem. It is a pipeline somebody forgot to build.
 *
 * SORTED BY VALUE, NEVER BY DATE, for the same reason everything else here is
 * sorted by reach. And an unowned card is called out in every column, because
 * the one that goes cold is always the one nobody took.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * TWO THINGS A BOARD HAS TO DO THAT THIS ONE DID NOT.
 *
 * YOU HAVE TO BE ABLE TO DRAG. A kanban whose only way to move a card is a
 * dropdown inside it is a kanban in appearance and a form in fact — and the
 * gesture is not decoration: picking a card up and putting it down IS the
 * mental act of deciding where it belongs, and a select makes you name the
 * destination before you have looked at it.
 *
 * The dropdown stays, and that is not a hedge. Drag is a pointer gesture and
 * nothing else — there is no keyboard in it, no screen reader in it, and on a
 * touch screen it fights the scroll. A board with only drag is a board half
 * this product's users cannot move a card on. So: two routes to one act,
 * the same confirm on the one that needs it, and neither is the poor copy.
 *
 * AND IT HAS TO BE ABLE TO FINISH. Agreed was the end of the board and it is
 * not the end of the work — the reel still has to run, the pallet still has
 * to ship. Every finished deal piling up in Agreed means that by the second
 * good quarter the column people most need to read is the one they can no
 * longer scan. Completed takes them off the board and keeps them: counted,
 * totalled, one press away, and openable again at the stage they left from.
 * ──────────────────────────────────────────────────────────────────────────
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHAT WAS WRONG WITH THE DRAG ONCE IT EXISTED.
 *
 * It worked, in the sense that the card ended up in the right column. Six
 * things about it were still wrong, and every one of them was a thing the
 * person doing it had to absorb rather than something the board did:
 *
 *   THE BOARD BLINKED OUT. Every move redrew through the page's loading
 *   path, so a successful drop replaced the whole pipeline with the word
 *   "Loading…" and then built it again. You dropped a card and the board
 *   you were reading disappeared. A write you asked for is not a page you
 *   have not loaded, and it must not look like one.
 *
 *   NOTHING HAPPENED FOR A THIRD OF A SECOND. Two round trips — the move,
 *   then the re-read — with the card sitting in the lane it came from the
 *   whole time. Long enough to think the drop missed, and the second
 *   attempt is the one that goes somewhere wrong.
 *
 *   A SHORT COLUMN WAS A SMALL TARGET. Lanes were only as tall as their
 *   contents, so Declined — one card — was a 180px strip, and everything
 *   below it was the page. The hardest lane to hit was the one holding the
 *   least, which is backwards: the emptier a lane, the more likely the
 *   thing you are dragging belongs in it.
 *
 *   FINISHING SOMETHING MEANT OPENING A PANEL FIRST. Completed is a drop
 *   target only while its disclosure is open, so the commonest end state
 *   in the product was the one move you could not make with the gesture.
 *
 *   THE CARD CAME AWAY IN YOUR HAND. The whole card is the grip, and the
 *   card holds a button and a select — so reaching for "Take it" and
 *   moving four pixels picked the card up instead of pressing it.
 *
 *   AND THE CARD VANISHED ON LANDING. Lanes sort by value, not by arrival,
 *   so a dropped card does not land at the top. It lands somewhere in the
 *   middle of a column you were not looking at, and the gesture ends with
 *   the question it was supposed to answer: where did it go?
 *
 * All six are fixed below, and the last one is why there is an undo: a drag
 * is the easiest write in the product to do by accident, and the toast that
 * says what happened is the only place somebody is already looking.
 * ──────────────────────────────────────────────────────────────────────────
 *
 * ──────────────────────────────────────────────────────────────────────────
 * AND THEN THERE WERE FOUR BOARDS ON ONE SCREEN.
 *
 * Everything above arrived separately and each arrival was right on its own:
 * a Completed stage, a deal with two sides instead of one number, a way back
 * to the words a summary was written from. Added one at a time, each took the
 * nearest free piece of the card and brought its own voice with it, and what
 * came out was a board that looked assembled rather than designed —
 *
 *   ELEVEN CARDS AT ELEVEN HEIGHTS, because half of what a card showed was
 *   conditional: an offer line that wrapped on some, an amber "our estimate"
 *   chip that cost a whole row on others, "Take it" only on the unowned, and
 *   a four-fact foot that wrapped to two lines here and three there. The
 *   second row of every column lined up with nothing.
 *
 *   TWO FIGURES AND NO ACCOUNT OF WHY THERE WERE TWO. "Money · £12,000" in
 *   grey, "£12k" in black beneath it, and a five-line blue callout above the
 *   board explaining the relationship — which is what you write when the
 *   card does not say it itself.
 *
 *   THE ACCENT ON EVERYTHING. A teal rule under every lane that held a card,
 *   which on a working board is all five, and a teal "Verified" chip on five
 *   of eleven cards. The screen's budget is one accented thing per region.
 *
 *   AMBER MEANING TWO UNRELATED THINGS four lines apart: "our estimate", a
 *   caveat on a number, and "nobody on it", the one actual alarm this board
 *   raises.
 *
 *   AND THE LOUDEST OBJECT ON EVERY CARD WAS "MOVE TO…", a full-width field
 *   in a 205px column, pushed onto a line of its own.
 *
 * The fix is one idea applied five times: say it once, in the place it is
 * read. The card borrows the panel's own words and classes for the two
 * claims, so the callout had nothing left to explain; every slot is drawn
 * whether or not it has content, so the heights hold; the accent is spent on
 * nothing that is not a state; the caveat moves into the label and gives the
 * amber back to the alarm; and the stage picker becomes a short control
 * beside "Take it" instead of a form field under it.
 *
 * WHAT DID NOT CHANGE, DELIBERATELY: "Move to…" is still on every card, at
 * rest, one click from where it sits. WCAG 2.2 SC 2.5.7 requires that every
 * drag function be reachable by a single pointer without dragging, says in
 * terms that keyboard support does not discharge it, and uses a kanban board
 * as its own worked example. Quieter is a design choice; hidden would be a
 * defect.
 * ──────────────────────────────────────────────────────────────────────────
 */
import { page, param } from '/shared/page.js';
import { liveSection } from '/shared/live.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, panel, count, compact, loading, badge, button, note, time, stamp,
  money, avatar, toast, confirmDialog, select, hours, explain, stampFull, fig, figures,
  searchBox,
} from '/shared/ui.js';
import {
  openDetail, detailHead, placeHere, chatThread, atBottom,
  dealFields, showDealHistory, noteBox,
} from '/shared/gallery.js';

page(
  { portal: 'enterprise', title: 'Partnerships', subtitle: 'Inbound offers, by what they are worth.' },
  async ({ host, me }) => {
    /* The WRITE code, not the read one. Moving a deal through the pipeline
       changes what the business has promised somebody; it used to be gated
       on `conversations.view`, which let a read-only Analyst do it. */
    const canMove = me.permissions.includes('partnerships.manage');
    /* THE SAME RHYTHM AS THE PAGE ABOVE IT. Seven screens draw their
     * controls, then a container, then everything else into that
     * container — and the container was a bare div, so the gap the page
     * gives its own children stopped at its edge and the sections inside
     * stacked with nothing between them. Now that most of those sections
     * are panels with no border, nothing separated them at all. */
    const body = el('div.page-stack');
    /*
     * A BOARD IS LEFT OPEN FOR DAYS, which is what makes it the worst case
     * of the lot: a column of five cards looks exactly as convincing when
     * it is a week old. See `shared/live.js` — it says how old this is and
     * offers the new one rather than rearranging the columns under a
     * pointer that is halfway through dragging a card.
     */
    const live = liveSection({
      noun: 'board',
      unit: 'offers',
      reload: () => { void draw({ quiet: true }); },
      refetch: async () => (await data.partnerships.list({ term: view.term, owner: view.owner })).items,
    });
    mount(host, [live.host, body]);

    /*
     * THE ONE PIECE OF STATE THE PAGE KEEPS ACROSS A REDRAW.
     *
     * Everything else here is read from the source every time. This is not:
     * somebody who has opened the completed list and is reading down it will
     * move a card out of it, and a redraw that closed the list under them
     * would make the second thing they do harder than the first. A
     * disclosure that shuts itself is a disclosure people stop opening.
     */
    let showDone = false;

    /*
     * ══════════════════════════════════════════════════════════════════════
     * TWO WAYS TO CUT THE BOARD DOWN, BECAUSE A BOARD GROWS.
     *
     * Five cards need neither. Fifty are five columns nobody can read, and
     * this screen had no way to narrow at all: "where did the Kettle & Co
     * one get to" meant reading every column, and "what is on Sam" could not
     * be asked.
     *
     * Held in the URL, like the inbox and the two tag grids, so a narrowed
     * board is a thing somebody can send to the person it is about.
     * ══════════════════════════════════════════════════════════════════════
     */
    const view = { term: param('q') || null, owner: param('owner') || null };

    /*
     * WHERE THE KEYBOARD WAS, across a repaint.
     *
     * `paint` rebuilds the whole board, so the control that caused the
     * redraw is destroyed by it. `searchBox` restores itself; a <select>
     * does not, and losing focus on the keypress that changed it means the
     * next Tab starts at the top of the page. Set on change, read once by
     * the paint that follows.
     */
    let refocus = null;

    function push() {
      const url = new URL(location.href);
      url.search = '';
      if (view.term) url.searchParams.set('q', view.term);
      if (view.owner) url.searchParams.set('owner', view.owner);
      history.replaceState(null, '', url);
    }

    /**
     * THE NARROWING BAR, AND THE SENTENCE THAT KEEPS IT HONEST.
     *
     * The three figures above the board are the business's position and are
     * deliberately NOT narrowed — a board quietly reporting a smaller
     * pipeline because somebody had a search typed is a board nobody can
     * take into a meeting. So the bar says how many of how many is on
     * screen, and says which of the two numbers the figures describe.
     */
    function boardBar(result) {
      const find = searchBox({
        value: view.term,
        placeholder: 'Search a handle, an offer, or whose it is…',
        label: 'Search the pipeline',
        onChange: (next) => { view.term = next; void draw({ quiet: true }); },
      });
      const who = select('owner', [
        { value: '', text: 'Anyone or nobody' },
        { value: 'nobody', text: 'Nobody has it' },
        ...result.owners.map((o) => ({ value: o.refId, text: o.name })),
      ], view.owner ?? '');
      who.classList.add('tiny');
      who.setAttribute('aria-label', 'Whose offers to show');
      who.onchange = () => {
        view.owner = who.value || null;
        refocus = 'owner';
        void draw({ quiet: true });
      };

      const narrowed = result.matched < result.total;
      return el('div.boardbar', [
        el('div.boardbar-ctl', [find, who]),
        el('p.boardbar-says', narrowed
          ? `Showing ${count(result.matched)} of ${count(result.total)}. `
            + 'The three figures above still describe the whole pipeline.'
          : `All ${count(result.total)} ${result.total === 1 ? 'offer' : 'offers'}.`),
        /*
         * THE ONE SENTENCE THE CARD CANNOT SAY ABOUT ITSELF.
         *
         * This was a five-line blue callout above the board explaining that
         * a card carries two claims, which is what you write when the card
         * does not say so itself. The card says so itself now — "They offer"
         * is on it, in the same words the panel uses — so what is left here
         * is the only part no label can carry: WHICH of the two figures the
         * lane headings and the three totals are adding up.
         */
        el('p.hint', 'Lane totals add up what an offer is worth to us, not what was offered. '
          + 'A tilde marks a figure we worked out.'),
      ]);
    }

    /*
     * WHAT IS BEING DRAGGED, HELD HERE AND NOT IN THE EVENT.
     *
     * `dataTransfer` is deliberately unreadable during `dragover` — the spec
     * is protecting the page from reading data it was not dropped on — so a
     * column cannot ask "what is this?" at the moment it has to decide
     * whether to light up. The id still goes into `dataTransfer` as well,
     * because that is what a drop is, and this is what the hover needs.
     */
    let dragRef = null;
    let dragFrom = null;
    /* WHOSE CARD IT IS, carried for the same reason the stage is: the
     * message that confirms the move names the account, and a drop knows
     * only an id. Two moves inside nine seconds put two undos on the
     * screen at once, and "Undo — back to New" on both of them is an
     * offer nobody can safely take. */
    let dragHandle = null;

    /*
     * THE STAGE VOCABULARY, HELD FROM THE LAST DRAW RATHER THAN RETYPED.
     *
     * The picker used to carry its own array of five keys and its own map of
     * five labels, which meant adding a sixth stage needed three files
     * changed in step and the screen was free to be wrong about the other
     * two. `list()` already hands the stages back; this is them.
     */
    let stages = [];
    const stageWord = (key) => stages.find((st) => st.key === key)?.label ?? key ?? 'wherever it was';

    /*
     * WHICH CARD TO POINT AT WHEN THE BOARD COMES BACK.
     *
     * Set by a move, read once by the draw that follows it, and cleared.
     * Without it the gesture ends in silence: the lanes sort by value, so a
     * card dropped into Talking lands third from the top of a column nobody
     * was looking at, and there is nothing on the screen connecting what you
     * just did to where it went.
     */
    let justMoved = null;

    /* Every lane that can be dropped on, by stage, rebuilt each draw. The
     * drag needs to reach the lane a card came FROM — to mark it as home
     * rather than leave it looking like a target that refuses — and a
     * selector written against the DOM would be a second place that knows
     * how a lane is built. */
    const lanes = new Map();

    /** Our ids are `par-0001` and never anything exotic, and this is still
     *  the difference between a selector and an injection.
     *
     *  DECLARED ABOVE THE FIRST DRAW, not beside the thing that uses it. A
     *  `const` arrow below `await draw()` is not initialised while that draw
     *  is running — and the draw is what calls it. The screen paints red,
     *  and the error names a line that looks fine. */
    const cssRef = (refId) => String(refId).replace(/["\\]/g, '');

    await draw();

    /**
     * @param {object} [options]
     * @param {boolean} [options.quiet]
     *   REDRAW WITHOUT ANNOUNCING A LOAD.
     *
     *   `loading()` paints "Loading…" over its host before it fetches, which
     *   is right the first time — the person is waiting on a screen that is
     *   not there yet — and wrong every time after. A move is not a page
     *   load. Somebody who has just dropped a card is looking AT the board,
     *   and wiping it to a one-line placeholder for a third of a second to
     *   tell them something they asked for is working is the single most
     *   jarring thing this screen did.
     */
    async function draw({ quiet = false } = {}) {
      push();
      /*
       * A LINK NAMING SOMEBODY WHO HAS LEFT IS NOT A DEAD END.
       *
       * The layer refuses an owner it does not know, which is right for a
       * caller and wrong for a URL that was passed around a team for a
       * fortnight. Refusing here would paint "This screen did not finish
       * loading" over the board with a Reload button that repeats it.
       *
       * It is NOT silently ignored either, the way a mistyped sort is: an
       * order is a preference with an obvious default, and an owner filter
       * is a claim about whose work this is. Showing somebody the whole
       * board when they asked for Sam's, without saying so, is the worse
       * failure of the two.
       */
      const ask = async () => {
        try {
          return await data.partnerships.list({ term: view.term, owner: view.owner });
        } catch (error) {
          if (!view.owner || error?.code !== 'VALIDATION_FAILED') throw error;
          view.owner = null;
          push();
          toast('Nobody here by that name — showing the whole board.', 'warn');
          return data.partnerships.list({ term: view.term });
        }
      };
      if (!quiet) {
        await loading(body, ask, paint);
        return;
      }
      try {
        paint(await ask());
      } catch (error) {
        /* A quiet redraw that fails must not leave a board that silently
         * disagrees with the truth. Say so, and keep what is on screen —
         * which is still the last state the source confirmed. */
        toast(error?.message || 'The board could not be refreshed.', 'bad');
      }
    }

    function paint(result) {
      const t = result.totals;
      /* A total built partly from our own guesses says so, in the place
       * the total is read rather than in a caveat underneath it.
       *
       * Counted by the source, not here. This line used to re-state what
       * "open" means — `stage !== 'agreed' && stage !== 'declined'` — which
       * put the pipeline's central definition in a view, three files away
       * from the other copy of it. */
      const openEstimated = t.openEstimatedCount;
      /* The board holds the stages that are columns. The one that is not
       * is not an exception written here — it is a flag on the stage, so
       * a sixth lane could be added or taken away without this view
       * learning its name. */
      stages = result.stages;
      const columns = result.stages.filter((stage) => stage.board);
      const done = result.items.filter((p) => p.stage === 'completed');
      lanes.clear();

      mount(body, [
        /* MONEY STILL IN PLAY IS THE LEAD. The other two are what has
         * already been decided and what nobody has picked up — real, and
         * not what somebody opens this screen to find out. */
        figures([
          fig({
            n: `${openEstimated ? '~' : ''}${money(t.openValue, t.currency)}`,
            k: 'still open',
            d: `${t.openCount} ${t.openCount === 1 ? 'offer' : 'offers'} not yet agreed or declined.`
              + (openEstimated
                ? ` ${openEstimated === 1 ? 'One of them is' : `${openEstimated} of them are`} our estimate, not a figure anybody named.`
                : ''),
          }),
          fig({
            n: count(t.unowned),
            k: t.unowned === 1 ? 'with nobody on it' : 'with nobody on them',
            d: 'An offer nobody took is the offer that goes cold.',
          }),
          fig({
            n: money(t.agreedValue, t.currency),
            k: 'agreed',
            d: 'Said yes and handed on.',
          }),
        ]),

        boardBar(result),

        /*
         * THE BOARD IS NOT IN A CARD ANY MORE.
         *
         * Five white lanes inside one white panel inside a page: three
         * surfaces, told apart by borders, which is the stacking that makes
         * a dense screen read as a spreadsheet. The lanes are sunken trays
         * on the page now and the cards are the only thing raised — tone
         * doing the separating, and one fewer box around everything.
         */
        el('div.pipeline', columns.map((stage) => {
          const rows = result.items.filter((p) => p.stage === stage.key);
          const value = rows.reduce((sum, p) => sum + (p.value ?? 0), 0);
          /*
           * A COLUMN OF UNVALUED OFFERS IS NOT A COLUMN WORTH ZERO.
           *
           * Talking held one press enquiry with no number on it and the
           * header read "1 · £0", which says we looked at it and decided it
           * was worth nothing. Press coverage has no figure; that is not
           * the same as having a figure of none. The count stands alone
           * when nothing in the column has been valued.
           */
          const valued = rows.some((p) => p.value !== null && p.value !== undefined);
          /*
           * A NARROWED LANE SAYS WHAT IT IS NARROWED FROM.
           *
           * The header counts what is in the column, and with a search
           * typed that is not what the column holds. "2 · £14,000" over a
           * stage that really has nine in it is the screen contradicting
           * the figures three inches above it — the one thing this board
           * cannot afford to do. The whole-pipeline count comes from the
           * totals, which are never narrowed.
           */
          const whole = t.stages.find((st) => st.key === stage.key)?.count ?? rows.length;
          const some = whole > rows.length;
          /*
           * THE LANE SAYS WHICH LANE IT IS, TO SOMEBODY WHO CANNOT SEE IT.
           *
           * A card carries no stage of its own — the column it sits in is
           * the stage, which is the whole idea of a board and is a purely
           * visual fact. Without a label on the group, a screen reader
           * arrives at eleven cards in a row and the one thing the board
           * exists to say is the one thing it never says. `role="group"`
           * and a name, which is the cheapest correct version of that.
           *
           * The count, not the money: a total read aloud before every card
           * in the lane is a number nobody asked for four times.
           */
          const says = rows.length === 1 ? '1 offer' : `${count(rows.length)} offers`;
          /*
           * NO ACCENT UNDER A LANE THAT HAS CARDS IN IT.
           *
           * `.on` drew a teal rule under the header of every lane holding
           * anything, which on a working board is all five of them — five
           * accented surfaces on a screen whose budget is one. And it was
           * saying the wrong thing twice over: a lane with cards is not a
           * state worth colouring, and stages are ORDINAL. Their order is
           * the information, and their order is carried by where they are.
           */
          return dropTarget(el('div.pipecol', {
            role: 'group',
            'aria-label': `${stage.label} — ${says}`,
          }, [
            explain(el('div.pipehead', [
              el('strong', stage.label),
              el('span', !rows.length
                ? (some ? `none of ${whole}` : '—')
                : some
                  ? `${rows.length} of ${whole}`
                  : valued
                    ? `${rows.length} · ${money(value, t.currency)}`
                    : `${rows.length} · not valued`),
            ]), stage.line),
            /*
             * THE CARD LIST IS ALWAYS DRAWN, EVEN WITH NOTHING IN IT.
             *
             * It used to be swapped for the empty hint, which meant a lane
             * somebody was about to drop the first card into had no list to
             * put it in — so the optimistic landing had nowhere to go and
             * the drop fell back to waiting for the round trip. An empty
             * grid costs nothing and is the thing a card lands in.
             */
            el('div.pipecards', rows.map((row) => pipeCard(row, t.currency))),
            /*
             * AN EMPTY LANE SAYS WHY IT IS EMPTY. The stage's own line
             * ("Arrived, nobody has looked") describes the STAGE, which is
             * the right sentence for a lane the business has nothing in and
             * the wrong one for a lane a search emptied — hence two cases.
             *
             * The searched case got shorter. It used to be "None of these
             * match what you are looking for.", which wrapped to two lines
             * in a 177px lane and then said the same thing in four lanes at
             * once, under four headings that had each just said "none of 3".
             * Two words carry it.
             *
             * It cannot be dropped altogether, tempting as that is. In dark
             * the tray has no tone to show (see C7: --surface-sunk resolves
             * to the page colour), so this sentence IS the lane's body — cut
             * it and an empty lane becomes a heading floating over nothing,
             * with no visible place to drop a card. One line of quiet text
             * is doing structural work until the canvas is fixed.
             */
            rows.length ? null : el('div.pipe-empty', some ? 'No match here.' : stage.line),
          ].filter(Boolean)), stage.key);
        })),

        doneSection(done, t),
      ]);

      live.seen(result.items);

      /* The control that caused this repaint, given the keyboard back. */
      if (refocus === 'owner') {
        refocus = null;
        body.querySelector('.boardbar select[name=owner]')?.focus();
      }

      /* The card that has just arrived, pointed at once. Read and cleared
       * here rather than inside `pipeCard`, so a redraw for any other
       * reason cannot replay a highlight for a move made a minute ago. */
      if (justMoved) {
        const arrived = body.querySelector(`.pipecard[data-ref="${cssRef(justMoved)}"]`);
        justMoved = null;
        if (arrived) {
          arrived.classList.add('landed');
          arrived.addEventListener('animationend', () => arrived.classList.remove('landed'), { once: true });
        }
      }
    }

    /**
     * WHAT IS FINISHED, BEHIND ONE PRESS.
     *
     * NOT A SIXTH COLUMN, and not a separate screen either. A column would
     * put the longest list in the product permanently beside the four
     * anybody is working in; a screen would make "what did we actually
     * deliver" a navigation, which is the question a business asks most and
     * can least be bothered to go and find.
     *
     * THE COUNT AND THE MONEY ARE ON THE CLOSED BUTTON. A disclosure that
     * says only "Completed" is a disclosure nobody opens — there is no
     * reason to, because it promises nothing. "Completed · 2 · £7.4k" is a
     * fact in its own right, and the press is for the detail behind it.
     *
     * AND THE SHUT BAR IS STILL A PLACE TO DROP. Requiring the panel to be
     * open first made the one move the board exists to end on — this is
     * done — the only one the gesture could not reach. The bar says so
     * while something is in the air and says nothing the rest of the time,
     * because a permanent "drop here" on a closed disclosure is an
     * instruction nobody has a use for.
     */
    function doneSection(rows, t) {
      /* The disclosure stays reachable even when a search has emptied it:
       * a board narrowed to one live card must still be able to say "and
       * nothing completed matches that either". */
      if (!rows.length && !showDone && !t.completedCount) return null;
      const some = t.completedCount > rows.length;
      /*
       * THE SAME HEADING SHUT AND OPEN, AND IT IS A LANE HEADING.
       *
       * The closed bar said "Completed · 2 · £7.4k" and the open panel said
       * "Completed (2)" — two formats for one stage, neither of them the
       * `3 · £14.4k` the five lanes three inches above use. Built once here
       * so the shelf reads as the end of the board rather than as a panel
       * that happens to be under it, and so pressing the toggle does not
       * reword the thing it is toggling.
       */
      const value = rows.reduce((sum, p) => sum + (p.value ?? 0), 0);
      const says = `Completed · ${some
        ? `${count(rows.length)} of ${count(t.completedCount)}`
        : `${count(rows.length)}${rows.some((p) => p.value) ? ` · ${money(value, t.currency)}` : ''}`}`;
      const toggle = button(
        showDone ? 'Hide completed' : says,
        () => { showDone = !showDone; void draw({ quiet: true }); },
        'quiet.sm',
      );
      toggle.setAttribute('aria-expanded', showDone ? 'true' : 'false');

      if (!showDone) {
        return dropTarget(el('div.donebar', [
          toggle,
          el('span.hint', 'Delivered and off the board. Still counted, and openable again.'),
          /*
            * ONE WORD FOR THE STAGE, AND IT IS THE ONE THE STAGE IS CALLED.
            *
            * The stage is `completed`, the picker calls it Completed, the
            * lane heading calls it Completed, and five surfaces around them
            * said "finished": the drop hint, the panel's hint, both empty
            * states, the foot of a done card and its detail label. Two words
            * for one state is how somebody ends up looking for a Finished
            * column that does not exist, and asking whether finished and
            * completed are different things. They are not.
            */
          el('span.donebar-drop', 'Drop it here to complete it'),
        ]), 'completed');
      }

      return panel(
        says,
        {
          hint: 'Droppable while it is open, so completing something is the same gesture as '
            + 'moving it anywhere else.',
          action: toggle,
        },
        dropTarget(
          el('div.donebox', [
            el('div.pipecards.donecards', rows.map((row) => pipeCard(row, t.currency))),
            rows.length ? null : el('div.pipe-empty', some
              ? 'Nothing completed matches what you are looking for.'
              : 'Nothing has been completed yet. Drop a card here when it is.'),
          ].filter(Boolean)),
          'completed',
        ),
      );
    }

    /**
     * A COLUMN THAT CAN BE DROPPED ON.
     *
     * `preventDefault` on `dragover` is the whole protocol — without it the
     * browser refuses the drop and the card springs back with no explanation
     * — and it is refused deliberately for a card already in this column, so
     * the lane a card came from does not light up under it as though
     * something were about to happen.
     *
     * THE LANE IT CAME FROM SAYS SO INSTEAD. Silently refusing is how a
     * control teaches somebody it is broken: the first lane they try is
     * often the one the card is already in, nothing happens, and the
     * reasonable conclusion is that the drag does not work. `.from` is one
     * quiet word — the lane holds its own card and admits it.
     *
     * The tint comes off on `dragleave` AND on `drop` AND on `dragend`,
     * because exactly one of those three fires depending on how the gesture
     * ends, and a lane left glowing after a cancelled drag is a lane
     * somebody tries to drop into twice.
     */
    function dropTarget(node, stage) {
      if (!canMove) return node;
      lanes.set(stage, node);
      /*
       * AND IT SAYS SO IN THE DOM, not only in three listeners.
       *
       * A drop region's width is the target — the whole point of the
       * finished bar spanning the board is that a card can be let go
       * anywhere along it. Nothing in the markup said that, so every tool
       * that reads the page saw a wide box with a short sentence in it and
       * measured the rest as waste. `tools/void.probe.html` reported it as
       * 609px of void, and it was right about the pixels and wrong about
       * the box.
       */
      node.dataset.drop = stage;
      node.addEventListener('dragover', (event) => {
        if (!dragRef || dragFrom === stage) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        node.classList.add('dropping');
      });
      node.addEventListener('dragleave', (event) => {
        /* Moving over a child fires `dragleave` on the parent. Without this
         * the lane flickers off every time the pointer crosses a card. */
        if (node.contains(event.relatedTarget)) return;
        node.classList.remove('dropping');
      });
      node.addEventListener('drop', (event) => {
        event.preventDefault();
        node.classList.remove('dropping');
        const refId = event.dataTransfer.getData('text/plain') || dragRef;
        const from = dragFrom;
        const handle = dragHandle;
        if (!refId || from === stage) return;
        land(refId, node);
        void moveTo(refId, stage, { handle, from });
      });
      return node;
    }

    /**
     * THE CARD GOES WHERE IT WAS DROPPED, BEFORE ANYBODY HAS CONFIRMED IT.
     *
     * Not a trick and not a lie: the write is already on its way, and in the
     * one case where it comes back refused the redraw that follows puts
     * everything back exactly as the source says it is. What this buys is
     * the only thing a drag actually promises — that the thing you moved is
     * where you put it — and it buys it at the moment of the drop rather
     * than two round trips later.
     *
     * `.settling` says it is not finished. A card that looks identical to a
     * confirmed one, in a column whose header still shows the old count, is
     * the one version of this that would be dishonest.
     */
    function land(refId, laneNode) {
      const node = body.querySelector(`.pipecard[data-ref="${cssRef(refId)}"]`);
      const into = laneNode.querySelector('.pipecards');
      if (!node || !into) return;
      /* The lane it is leaving may now be empty, and the lane it is joining
       * may have been — the hint under each follows the cards. */
      const leaving = node.closest('.pipecol, .donebox');
      node.classList.remove('dragging');
      node.classList.add('settling');
      into.append(node);
      laneNode.querySelector('.pipe-empty')?.remove();
      if (leaving && leaving !== laneNode && !leaving.querySelector('.pipecard')) {
        leaving.querySelector('.pipecards')?.after(el('div.pipe-empty', 'Nothing here now.'));
      }
    }

    function pipeCard(row, currency) {
      const waiting = (Date.now() - new Date(row.firstAskedAt).getTime()) / 3600000;
      /*
       * THE HANDLE IS THE WAY IN, and it is a button rather than a line of
       * text with a click handler on its card.
       *
       * The whole card opens too — see below — but a card is not focusable
       * and must not become so: it already holds a button and a select, and
       * wrapping interactive controls in another control is how a keyboard
       * ends up with three tab stops that all do different things in the
       * same rectangle. The name is the thing everybody already reads first
       * and everybody already expects to be pressable.
       */
      const open = el('button.pipecard-handle', {
        type: 'button',
        title: row.handle,
        'aria-label': `Read the offer from ${row.handle}`,
        onclick: () => openPartnership(row.refId),
      }, row.handle);

      /* THE HANDLE IS THE IDENTIFIER AND THE IDENTIFIER WAS LOSING. At 32px
       * the initials took a sixth of a 205px card to repeat, in two letters,
       * the word immediately to their right — and "@thecoffeearchive" was
       * cut to "@thecoffe…" to pay for it. 20px is the size the same anchor
       * is on an inbox row; the twelve pixels go back to the name. */
      const face = avatar(row.handle, row.displayName);
      face.classList.add('xs');

      /*
       * EVERY CARD HAS EVERY SLOT, WHICH IS WHY THEY ARE ALL ONE HEIGHT.
       *
       * The old card grew and shrank with its content: an offer line that
       * happened to wrap, an "our estimate" chip on its own row, a "Take it"
       * only on unowned ones, a foot that wrapped to two lines on some cards
       * and three on others. Eleven cards came out at eleven heights and the
       * second row of a column lined up with nothing.
       *
       * So the shape is fixed and the CONTENT varies inside it: identity,
       * their side, our side, two lines of summary, four facts in a 2x2, and
       * a row of controls. A slot with nothing in it keeps its room rather
       * than collapsing. Nothing here varies with the data except the words.
       */
      const node = el(`div.pipecard${row.stage === 'completed' ? '.done' : ''}`, [
        /*
         * THE IDENTIFIER GETS THE WHOLE LINE, AND THAT IS WHAT THE LINE IS
         * FOR.
         *
         * Measured: a lane is 217px, a card 201px, its usable width 177px.
         * A 20px avatar and a 6px gap leave 151px, and every handle on this
         * pipeline fits in that — @thecoffeearchive is the longest at 123px.
         * The "Verified" chip was 49px of it, which is why three of nine
         * identifiers were being cut, @thecoffeearchive to "@thecoffeea…".
         *
         * SO VERIFIED CAME OFF THE CARD AND STAYED IN THE PANEL. It was a
         * teal chip on five of eleven cards — the screen's whole accent
         * budget spent on a fact nobody acts on at board scale — and the
         * question it answers, "is this really them", is asked while reading
         * the offer, not while scanning a column. The panel answers it there,
         * beside the display name, one press away. The identifier is the
         * only identifier a card has; it does not give way to a chip.
         */
        el('div.pipecard-who', [face, open]),

        /*
         * THE TWO CLAIMS, IN THE PANEL'S OWN WORDS AND THE PANEL'S OWN
         * CLASSES.
         *
         * A card showing a grey line and then a bold figure was showing two
         * numbers with no account of why there were two — worst of all on
         * @thecoffeearchive, where "Money · £12,000" sits directly above
         * "£12k" and reads as the screen disagreeing with itself. `.pardeal`
         * is what the panel calls this pair, and borrowing it means the card
         * is the small version of the panel rather than a second design of
         * the same fact. It is also what retired the blue callout above the
         * board: the labels say what the callout was explaining.
         *
         * THEIR SIDE IS NOT ALWAYS A NUMBER, which is the reason the pair
         * exists at all — a joint reel, a review, a crate of stock, a market
         * stall. A card showing only our valuation loses what was proposed.
         *
         * AND OUR SIDE SAYS WHOSE FIGURE IT IS IN THE LABEL. "Our estimate"
         * was an amber chip on its own line, which cost a line, broke the
         * card height, and spent the alarm colour on a caveat — the same
         * amber that means "nobody has taken this" four lines below it. A
         * caveat is not an alarm. The label carries it, the tilde repeats
         * it, and the reasoning is still on the figure.
         */
        el('div.pardeal', [
          el('div.pardeal-half', [
            el('span.parbar-lab', 'They offer'),
            explain(el('span.pipecard-offer', row.offerSaid || 'Not said yet'),
              row.offerTerms || 'What the other side proposed.'),
          ]),
          el('div.pardeal-half', [
            el('span.parbar-lab', row.valueEstimated ? 'Our estimate' : 'Worth to us'),
            explain(el('span', { class: `pipecard-v${row.value === null ? ' unknown' : ''}` }, [
              row.valueEstimated ? '~' : '',
              money(row.value, currency),
            ]), row.valueNote),
          ]),
        ]),

        /* TWO LINES, ALWAYS TWO LINES. The clamp is visual only — the whole
         * sentence stays in the DOM, so a screen reader still reads it — and
         * the card opens onto the panel, which is where a summary longer
         * than two lines was always going to be read properly. */
        el('p', row.summary),

        /*
         * FOUR FACTS IN A FIXED 2x2, not four chips flowing round a wrap.
         *
         * Reading order is the ranking: how long they have waited and whose
         * it is on the first line, because those are the two that decide
         * whether anybody touches this card today; reach and evidence under
         * them. The grid holds its two rows whether a cell has anything in
         * it or not, which is half of why the heights hold.
         */
        el('div.pipecard-foot', [
          /* Age in the pipeline, not age of the message — the thing that
           * kills a deal is how long since they asked and heard nothing. */
          /* `stamp`, not `time`: the panel takes a string and `time`
           * returns a node, so this read "First asked [object
           * HTMLSpanElement]" to anybody who saw it. Same trap, four places
           * now. */
          /* A finished deal has no wait left in it. "waiting 90 days" on
           * something delivered in December reads as a failure and is the
           * opposite of one. */
          row.stage === 'completed'
            ? explain(el('span', ['completed ', time(row.completedAt)]),
                `${row.completedBy ? `${row.completedBy} marked it completed. ` : ''}`
                + `Reopening puts it back at ${stageWord(row.completedFrom)}.`)
            : explain(el('span', `waiting ${hours(waiting)}`),
                `First asked ${stampFull(row.firstAskedAt)}`),
          row.owner
            ? explain(el('span', `→ ${row.owner.name}`), `${row.owner.name} has this one.`)
            : badge('nobody on it', 'warn'),
          el('span', `${compact(row.followerCount)} followers`),
          /*
           * WHETHER THERE IS ANYTHING TO READ, ON THE BOARD RATHER THAN
           * ONLY INSIDE THE CARD.
           *
           * This used to appear only when there was more than one link, so
           * the case that actually matters — a partnership with NOTHING
           * behind it but a sentence somebody typed — was the one the board
           * never mentioned. That is the card you cannot check before you
           * decline it, and on this fixture it is seven of eleven. Said
           * every time now, in the slot that was going to be empty anyway.
           */
          explain(el('span', row.readableCount === 0
            ? 'nothing linked'
            : `${count(row.readableCount)} linked`),
            row.readableCount === 0
              ? 'No mention, comment or message is filed against this one. Open it to see what '
                + `${row.handle} has sent us anyway.`
              : 'Mentions, comments and messages somebody put against this partnership. '
                + 'Open it to read them.'),
        ].filter(Boolean)),

        /*
         * TWO CONTROLS, ON ONE LINE, AND NEITHER OF THEM HIDDEN.
         *
         * "Move to…" is the reason this board meets WCAG 2.2 SC 2.5.7: every
         * drag on it has a single-pointer route that needs no drag, and the
         * keyboard does NOT count for that SC — W3C's own worked example for
         * it is a kanban board. So it stays visible, at rest, on every card,
         * one click from where it sits. What it does not need to be is the
         * loudest object on the card, which is what a full-width 32px field
         * in a 205px column was. It is a short control now, sharing its line
         * with "Take it" instead of being pushed onto one of its own, and
         * that is also where forty of the card's wasted pixels went.
         */
        canMove
          ? el('div.row', [
              row.stage === 'completed'
                ? button('Reopen', () => reopen(row), 'quiet.sm')
                : (row.owner ? null : button('Take it', () => claim(row), 'quiet.sm')),
              movePicker(row),
            ].filter(Boolean))
          : null,
      ].filter(Boolean));

      node.dataset.ref = row.refId;

      /*
       * THE WHOLE CARD OPENS IT, and the controls inside it do not.
       *
       * A card is a row in a list of things to read, and every other list in
       * this product opens on a press anywhere in the row. The old card put
       * the only way in at the bottom, as a link, on the four cards out of
       * eleven whose offer happened to arrive as a DM — so the commonest
       * question on the board, "what did they actually say?", had no answer
       * on most of it.
       *
       * `closest` on the controls, not a stack of `stopPropagation` calls:
       * the guard belongs to the card that is opening, not scattered across
       * every control that might one day sit inside it.
       */
      node.addEventListener('click', (event) => {
        if (event.target.closest('button, select, a, input, label')) return;
        /* A drag that ends on the card it started from fires a click in some
         * browsers. Opening a panel because somebody picked a card up and
         * changed their mind is the opposite of what they asked for. */
        if (node.dataset.dragged === '1') { delete node.dataset.dragged; return; }
        openPartnership(row.refId);
      });

      /*
       * PICKED UP BY THE CARD, NOT BY A HANDLE.
       *
       * A grip in the corner is the safe answer and the wrong one here:
       * these cards have no text worth selecting — a handle, a figure and
       * one summary line — so nothing is lost by making the whole card the
       * grip, and a 20px target in a 205px column is a target people miss.
       */
      if (canMove) {
        node.draggable = true;
        /*
         * AND NOT PICKED UP BY ITS OWN CONTROLS.
         *
         * Making the card the grip makes everything inside it the grip too,
         * including the "Take it" button and the stage select. Press either
         * one and move four pixels before letting go — which is what a hand
         * on a trackpad does — and the browser starts a drag instead of a
         * click. The card comes away, the press never lands, and the one
         * thing you wanted was the button.
         *
         * `dragstart` cannot tell: its target is the draggable card however
         * deep the gesture began. So the pointer is asked on the way down,
         * where the real origin is still known.
         */
        let grabbed = null;
        node.addEventListener('pointerdown', (event) => { grabbed = event.target; });
        node.addEventListener('dragstart', (event) => {
          if (grabbed?.closest?.('button, select, a, input, label')) {
            event.preventDefault();
            return;
          }
          dragRef = row.refId;
          dragFrom = row.stage;
          dragHandle = row.handle;
          node.dataset.dragged = '1';
          event.dataTransfer.setData('text/plain', row.refId);
          event.dataTransfer.effectAllowed = 'move';
          document.body.classList.add('carrying');
          lanes.get(row.stage)?.classList.add('from');
          startEdgeScroll();
          /* Next frame: setting it synchronously changes the element the
           * browser is in the middle of photographing for the drag image,
           * and the card is dragged already half-faded. */
          requestAnimationFrame(() => node.classList.add('dragging'));
        });
        node.addEventListener('dragend', () => {
          dragRef = null;
          dragFrom = null;
          dragHandle = null;
          node.classList.remove('dragging');
          document.body.classList.remove('carrying');
          stopEdgeScroll();
          for (const lit of document.querySelectorAll('.dropping, .from')) {
            lit.classList.remove('dropping', 'from');
          }
          /* The flag that suppresses the click after a real drag has to go
           * away by itself, or the NEXT press on this card does nothing. */
          setTimeout(() => { delete node.dataset.dragged; }, 0);
        });
      }
      return node;
    }

    /* ── THE BOARD FOLLOWS THE POINTER ──────────────────────────────────────
     *
     * A drag can only drop on something on the screen, and on a laptop at
     * two columns the lane somebody wants is often below the fold. HTML drag
     * does not scroll the page — holding a card at the bottom edge does
     * nothing at all — so the gesture has a reachable area and it is
     * whatever happened to be visible when it started.
     *
     * Speed rises with how far into the edge the pointer is, because a
     * fixed rate is either too slow to be worth waiting for or too fast to
     * stop on the lane you wanted. The frame loop reads the last known
     * position rather than scrolling from the event itself: a pointer held
     * still at the edge stops producing `dragover`, and that is exactly the
     * moment somebody is waiting for the page to move.
     * ───────────────────────────────────────────────────────────────────── */
    const EDGE = 96;
    const EDGE_MAX = 18;
    let edgeX = 0;
    let edgeY = 0;
    let edgeLoop = null;

    const trackEdge = (event) => { edgeX = event.clientX; edgeY = event.clientY; };

    function startEdgeScroll() {
      document.addEventListener('dragover', trackEdge);
      if (edgeLoop === null) edgeLoop = requestAnimationFrame(edgeStep);
    }

    function stopEdgeScroll() {
      document.removeEventListener('dragover', trackEdge);
      if (edgeLoop !== null) cancelAnimationFrame(edgeLoop);
      edgeLoop = null;
    }

    function edgeStep() {
      edgeLoop = dragRef ? requestAnimationFrame(edgeStep) : null;
      if (!dragRef) return;
      const into = (distance) => Math.min(1, Math.max(0, distance / EDGE)) * EDGE_MAX;

      const height = window.innerHeight;
      if (edgeY < EDGE) window.scrollBy(0, -into(EDGE - edgeY));
      else if (edgeY > height - EDGE) window.scrollBy(0, into(edgeY - (height - EDGE)));

      /* The board scrolls sideways of its own accord when five lanes do not
       * fit, and a card cannot be carried to a lane that is off its edge. */
      const board = body.querySelector('.pipeline');
      if (!board || board.scrollWidth <= board.clientWidth) return;
      const box = board.getBoundingClientRect();
      if (edgeX < box.left + EDGE) board.scrollLeft -= into(box.left + EDGE - edgeX);
      else if (edgeX > box.right - EDGE) board.scrollLeft += into(edgeX - (box.right - EDGE));
    }

    /**
     * THE WAY TO MOVE A CARD THAT IS NOT A DRAG — AND THE REASON THE BOARD
     * IS LEGAL.
     *
     * WCAG 2.2 SC 2.5.7 says every function a drag performs must also be
     * performable with a single pointer and NO dragging, and it says in
     * terms that a keyboard route does not discharge it — W3C's own worked
     * example for the criterion is a kanban board. This control is that
     * route. It is therefore never hidden behind a hover, never collapsed
     * into an overflow menu, and never traded for a nicer gesture.
     *
     * It is also the only way to reach Completed while the completed list is
     * shut, and the only route of any kind for somebody not using a pointer.
     * Both routes go through `moveTo`, so the confirm on Declined cannot
     * exist on one path and not the other.
     *
     * ONE FUNCTION FOR BOTH PLACES IT APPEARS. The card's and the panel's
     * pickers were two near-identical copies differing only in what they did
     * afterwards, which is one copy too many of the sentence an operator
     * reads aloud to a screen reader.
     *
     * @param {object} row               the partnership, as the board or the panel holds it
     * @param {() => void} [after]       run only when the move actually happened
     */
    function movePicker(row, after = null) {
      const picker = select('stage',
        [{ value: '', text: 'Move to…' }].concat(
          stages
            .filter((st) => st.key !== row.stage)
            .map((st) => ({ value: st.key, text: st.label }))),
        '');
      picker.setAttribute('aria-label', `Move ${row.handle} to another stage`);
      picker.onchange = async () => {
        const stage = picker.value;
        if (!stage) return;
        const moved = await moveTo(row.refId, stage, { handle: row.handle, from: row.stage });
        /* A select left reading "Declined" on a card still sitting in
         * Talking is a control lying about the thing it sits on. */
        if (!moved) picker.value = '';
        else after?.();
      };
      return picker;
    }

    /**
     * ONE MOVE, WHICHEVER GESTURE ASKED FOR IT.
     *
     * Returns whether it happened, so the dropdown can put itself back to
     * "Move to…" when somebody backed out of the confirm — a select left
     * reading "Declined" on a card that is still in Talking is a control
     * lying about the thing it sits on.
     *
     * AND IT CAN BE TAKEN BACK. A drag is the cheapest write in the product
     * to perform by accident — a card half-dropped on the lane next to the
     * one you meant is a hand that moved 30 pixels — and the fix for that is
     * not a confirm on every move, which would make the gesture pointless.
     * It is one press in the thing that is already telling you what
     * happened, for as long as the message is on the screen.
     */
    async function moveTo(refId, stage, { handle = null, from = null, undoable = true } = {}) {
      /* Declining is the one move worth a confirm: it is the only stage
       * that reads as a decision about somebody rather than about work.
       * Completed is not — it is reversible in one press, and the card
       * says so on its face. */
      if (stage === 'declined') {
        const ok = await confirmDialog({
          title: `Decline ${handle || 'this offer'}?`,
          body: [
            'It moves to Declined and stops appearing in the open total.',
            'Nothing is sent. They are not told anything by this.',
          ],
          confirmText: 'Decline it',
          cancelText: 'Keep it open',
        });
        if (!ok) {
          /* The card was put down optimistically before this dialog opened.
           * Backing out has to put it back, and the cheapest correct way to
           * do that is to ask the source what is true. */
          await draw({ quiet: true });
          return false;
        }
      }
      try {
        await data.partnerships.move(refId, stage);
        justMoved = refId;
        /*
         * THE UNDO IS NOT OFFERED ON THE UNDO. Two presses in the same
         * corner of the screen that reverse each other is a toggle nobody
         * asked for, and the second one is always pressed by somebody who
         * thought the first had not worked.
         */
        toast(`${handle ? `${handle} moved` : 'Moved'} to ${stageWord(stage)}.`, 'good', undoable && from && from !== stage
          ? {
              action: {
                text: `Undo — back to ${stageWord(from)}`,
                onclick: () => { void moveTo(refId, from, { handle, undoable: false }); },
              },
            }
          : undefined);
        await draw({ quiet: true });
        return true;
      } catch (error) {
        toast(error.message || 'That did not move.', 'bad');
        /* Whatever the card is doing on screen, it is now wrong. */
        await draw({ quiet: true });
        return false;
      }
    }

    async function reopen(row) {
      try {
        const back = await data.partnerships.reopen(row.refId);
        justMoved = row.refId;
        toast(`${row.handle} is back at ${stageWord(back.stage)}.`);
        await draw({ quiet: true });
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }

    async function claim(row) {
      try {
        await data.partnerships.claim(row.refId);
        toast(`${row.handle} is yours.`);
        await draw({ quiet: true });
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }

    /* ══════════════════════════════════════════════════════════════════════
       READING ONE, which is the thing the board was missing.
       ══════════════════════════════════════════════════════════════════════

       A CARD IS A SUMMARY AND A SUMMARY IS NOT EVIDENCE.

       Twelve words somebody wrote about a thing somebody else said is the
       right amount of text for a column 205px wide and the wrong amount for
       every decision this screen asks for. Nobody declines a £48,000 trade
       enquiry on a sentence. Nobody should have to leave the board, pick the
       right lane of the inbox, and find a thread to read the one message the
       decision rests on — and before this, on seven cards out of eleven,
       there was not even a link to leave by.

       SO THE OFFER IS ON THE LEFT AND WHAT THEY SAID IS ON THE RIGHT. The
       record and its evidence, side by side, which is the shape every other
       reading surface in this product already uses.

       AND THE STAGE MOVES FROM IN HERE. Reading it and deciding it are one
       act. Making somebody close the panel and find the card again to act on
       what they have just read is the small, specific cruelty that turns a
       pipeline into a thing people stop updating.
       ══════════════════════════════════════════════════════════════════════ */
    function openPartnership(refId) {
      openDetail({
        label: 'A partnership',
        load: () => data.partnerships.get(refId),
        bar: ({ partnership: p }) => placeHere(p.handle,
          `${stageWord(p.stage)}${p.owner ? ` · ${p.owner.name}` : ' · nobody on it'}`),
        render: (result, close, again) => {
          const p = result.partnership;
          const waiting = (Date.now() - new Date(p.firstAskedAt).getTime()) / 3600000;
          /* Acting from in here redraws BOTH: the panel, because the thing
           * being read has changed, and the board behind it, because it is
           * still on the screen and would otherwise be stale the moment the
           * panel closes. */
          const after = () => { void again(); void draw({ quiet: true }); };

          /*
           * THE EDITABLE DEAL, built before the tree so the panel can hand
           * the same node to `render` on every repaint. `dealFields` keeps
           * which field is open; this only says where the nodes live and
           * what a redraw means here — the panel's own `again()`, which
           * refetches, plus the board behind it.
           */
          const dealHost = el('div.pardeal.pardeal-live');
          const deal = dealFields({
            layout: 'panel',
            ctx: () => ({ currency: result.currency, offerKinds: result.offerKinds }),
            saved: async () => { await again(); void draw({ quiet: true }); },
            repaint: () => dealHost.replaceChildren(...deal.render(p)),
          });
          dealHost.replaceChildren(...deal.render(p));

          /* The notes on this deal, newest first. They live in the trail
           * with everything else — this is a window onto it, not a second
           * list that could fall out of step with the history dialog. */
          const notes = [...(p.history || [])]
            .filter((entry) => entry.what === 'noted' && entry.note)
            .sort((a, b) => new Date(b.at) - new Date(a.at));

          return [
            el('div.postleft', el('div.postmeta', [
              el('p.posthead-who', [
                el('a.wholink', { href: `/app/person.html?h=${encodeURIComponent(p.handle)}` }, p.handle),
                p.displayName ? el('span.hint', p.displayName) : null,
                /* Plain — a standing fact, not this deal's. See inbox.js. */
                p.isVerified ? badge('verified', null) : null,
              ].filter(Boolean)),

              /* The figure, full size, with the reasoning under it rather
               * than hidden on hover — in a panel there is room for the
               * sentence, and this is the number people quote. */
              /* THE SAME TWO LABELS THE CARD CARRIES, AND FOR THE SAME
               * REASON ON BOTH: a figure with no account of whose claim it
               * is is a figure somebody will quote wrongly. "Our estimate"
               * is in the label here too, so the amber chip that used to
               * sit under it can go — it was the alarm colour spent on a
               * caveat, two inches from the alarm itself. */
              /*
               * AND EDITABLE HERE, which it was not.
               *
               * These two figures could be changed from the strip on a
               * conversation and nowhere else — so the board, the screen
               * whose whole subject is what each deal is worth, was the one
               * place you could read the number and not correct it. The
               * fields are `dealFields`, the same implementation the strip
               * uses, for the reason given there: one editor, one set of
               * rules about units and estimates.
               */
              canMove ? dealHost : el('div.pardeal', [
                el('div.pardeal-half', [
                  el('span.parbar-lab', 'They offer'),
                  el('span', { class: `parv-n${p.offerKindLabel ? '' : ' unknown'}` },
                    p.offerKindLabel ?? 'Not said yet'),
                  p.offerCount ? el('span.pardeal-n', p.offerCount) : null,
                  p.offerTerms ? el('p.hint', `\u201c${p.offerTerms}\u201d`) : null,
                ].filter(Boolean)),
                el('div.pardeal-half', [
                  el('span.parbar-lab', p.valueEstimated ? 'Our estimate' : 'Worth to us'),
                  el('span', { class: `parv-n${p.value === null ? ' unknown' : ''}` },
                    [p.valueEstimated ? '~' : '',
                      money(p.value, result.currency, { exact: true })]),
                  p.valueNote ? el('p.hint', p.valueNote) : null,
                ].filter(Boolean)),
              ]),

              el('p', p.summary),

              el('dl.parfacts', [
                ['Stage', stageWord(p.stage)],
                ['Owner', p.owner ? p.owner.name : 'Nobody has taken it'],
                /* One account's own follower count, which Instagram gives us.
                    Labelled "Reach" it read as this product's estimate; it is
                    not an estimate and it is not a sum. */
                ['Followers', compact(p.followerCount)],
                ['First asked', stampFull(p.firstAskedAt)],
                p.stage === 'completed'
                  ? ['Completed', `${stamp(p.completedAt)}${p.completedBy ? ` by ${p.completedBy}` : ''}`]
                  : ['Waiting', hours(waiting)],
              ].flatMap(([k, v]) => [el('dt', k), el('dd', v)])),

              canMove
                ? el('div.row', { style: 'gap:8px;flex-wrap:wrap' }, [
                    p.stage === 'completed'
                      ? button('Reopen', async () => { await reopen(p); void again(); }, 'quiet')
                      : (p.owner ? null : button('Take it', async () => { await claim(p); void again(); }, 'quiet')),
                    movePicker(p, after),
                  ].filter(Boolean))
                : null,

              /*
               * HOW IT GOT HERE, AND WHAT WE SAID TO EACH OTHER ABOUT IT.
               *
               * The panel answered "what is this deal now" completely and
               * "how did it get to be that" not at all. On a screen whose
               * subject is money somebody will be held to, the second
               * question is the one asked at the moment anybody disagrees
               * with the first: who put that figure on it, was it their
               * number or ours, who moved it to Agreed.
               *
               * The trail is the same trail, in the same dialog, as an
               * interaction's and a conversation's. Reading is not gated —
               * anybody who can see the deal can see how it got here.
               * Writing is, by the same permission as moving it.
               */
              el('div.paracts', [
                /* "History", like every other way into this dialog in the
                   product. This one said "What happened to this", which is
                   the DIALOG'S title and a sentence where the others carry
                   a word \u2014 four names for one act across four screens. */
                button('History', () => showDealHistory(p.refId), 'quiet.sm'),
                canMove
                  ? button('Add a note\u2026', async () => {
                      const why = noteBox({
                        placeholder: 'What should the next person know about this deal?',
                      });
                      const ok = await confirmDialog({
                        title: `Leave a note on ${p.handle}`,
                        body: ['It goes on the history, under your name.', why],
                        confirmText: 'Save the note',
                        tone: '',
                      });
                      if (!ok) return;
                      try {
                        await data.partnerships.note(p.refId, { body: why.value });
                        toast('Noted.');
                        after();
                      } catch (error) {
                        toast(error.message, 'bad');
                      }
                    }, 'quiet.sm')
                  : null,
              ].filter(Boolean)),

              /*
               * THE NOTES THEMSELVES, not only a way to add one.
               *
               * A note nobody can see without opening a dialog is a note
               * people stop writing. The two most recent sit in the panel;
               * the rest are in the history, where they are interleaved
               * with the moves and figures they were written about — which
               * is the only place that order can be true.
               */
              notes.length
                ? el('div.parnotes', [
                    el('span.notelabel', notes.length === 1
                      ? 'Internal note' : `Internal notes \u00b7 ${notes.length}`),
                    ...notes.slice(0, 2).map((entry) => el('div.parnote', [
                      el('p', entry.note),
                      el('span.hint', `${entry.by || 'somebody'} \u00b7 ${stamp(entry.at)}`),
                    ])),
                    notes.length > 2
                      /* The same dialog again, so the same word. The count it
                         used to carry is printed in the label directly above
                         it \u2014 "Internal notes \u00b7 4" \u2014 so "All 4 in the
                         history" was restating a number 20px away. */
                      ? button('History', () => showDealHistory(p.refId), 'quiet.sm')
                      : null,
                  ].filter(Boolean))
                : null,

              /*
               * TAKING IT OFF THE BOARD, FROM THE THING ITSELF.
               *
               * The other removal is asked from an interaction and is
               * genuinely ambiguous there — "remove this" usually means
               * "this mention is not part of that deal", and the deal
               * survives. Here there is nothing to be ambiguous about: you
               * are looking at the partnership, and the only thing that can
               * be removed is the partnership.
               *
               * At the FOOT of the column and away from Take it and Move
               * to…, for the reason `.modal-actions` gives about where a
               * pointer arrives. It is the last thing in the panel because
               * it is the last thing anybody should reach for.
               */
              canMove
                ? el('div.parrm', [
                    el('button.danger.quiet', {
                      type: 'button',
                      text: 'Remove from Partnerships',
                      onclick: () => { void removePartnership(p, close); },
                    }),
                    el('p.hint', `It comes off the board. ${survives(p)}`),
                  ])
                : null,
            ].filter(Boolean))),

            el('div.postright', [
              detailHead(result.messages.length
                ? 'What they actually asked'
                : 'Where this came from',
                goButton(p, result)),
              /*
               * THE THREAD, DRAWN THE WAY THE INBOX DRAWS IT.
               *
               * Not a transcript and not a summary of one — the same chat
               * shape, so somebody reading it here and somebody reading it
               * in the inbox are reading the same thing. Half the point of
               * opening this is to check our summary against their words,
               * and a second rendering of a conversation is a second thing
               * that can disagree with the first.
               */
              result.messages.length
                ? atBottom(el('div.chatbody', chatThread(result.messages, {
                    who: { handle: p.handle, displayName: p.displayName },
                  })))
                : el('div.parsrc', sourceList(p, result)),
              result.messages.length
                ? el('div.parfoot', sourceList(p, result))
                : null,
            ].filter(Boolean)),
          ];
        },
      });
    }

    /**
     * EVERY WAY BACK TO THE WORDS, in one list.
     *
     * The linked ones first, because somebody chose those. What the same
     * account has said elsewhere comes after and is labelled as such — on a
     * screen whose question is "is this business worth having", a comment
     * nobody thought to file against the partnership is still evidence, and
     * the difference between filed and merely found is exactly the judgment
     * being asked for.
     */
    function sourceList(p, result) {
      const row = (link, filed) => el('a.parlink', { href: link.href }, [
        el('span.parlink-k', link.kindWord),
        el('span.parlink-w', link.what || 'Open it'),
        el('span.parlink-when', filed && link.by ? `filed by ${link.by}` : stamp(link.at)),
      ]);
      const linked = p.links.filter((l) => !l.gone && l.href);
      const lost = p.links.filter((l) => l.gone);

      return [
        linked.length
          ? el('div.parlinks', linked.map((l) => row(l, true)))
          : note('info', 'Nothing is linked to this one yet. It was logged as an inbound offer, '
              + 'and the summary above is what we hold.'),
        lost.length
          ? note('warn', `${count(lost.length)} linked ${lost.length === 1 ? 'thing is' : 'things are'} `
              + 'no longer there. Instagram does not keep everything, and neither can we.')
          : null,
        result.alsoFrom.length
          ? el('div', [
              el('p.hint.parlinks-h', `Also from ${p.handle}, not linked to this partnership:`),
              el('div.parlinks', result.alsoFrom.map((l) => row(l, false))),
            ])
          : null,
      ].filter(Boolean);
    }

    /**
     * THE WAY TO THE THING ITSELF.
     *
     * The panel holds the thread already, and that is not the same as being
     * where it happened: you cannot reply from here, you cannot see the
     * lane it sits in, and the half of the conversation that is ours is a
     * read-only transcript. One press goes to where the work is done, and
     * the button names WHICH KIND of thing it opens, because "Open" on a
     * screen that can lead to four different surfaces says nothing.
     *
     * When nothing is linked it falls back to the newest thing that account
     * has said to us, and says so in the label — "their latest comment" is
     * a different claim from "the comment this came from", and the whole
     * point of this panel is not blurring that line.
     */
    function goButton(p, result) {
      const linked = p.links.find((l) => !l.gone && l.href && l.kind === 'conversation')
        ?? p.links.find((l) => !l.gone && l.href);
      const fallback = linked ? null : result.alsoFrom[0];
      const target = linked ?? fallback ?? null;
      if (!target) return null;
      const node = el('a.btn.sm', { href: target.href },
        linked ? `Open the ${target.kindWord} →` : `Open their latest ${target.kindWord} →`);
      return explain(node, linked
        ? `Go to where this was recognised — the ${target.kindWord} itself, on the screen it lives on.`
        : `Nothing is linked to this partnership. This is the most recent thing ${p.handle} has sent you.`);
    }

    /**
     * WHAT IS LEFT AFTERWARDS, in a sentence that agrees with itself.
     *
     * One place, because it is said twice — on the button's hint and again
     * in the confirm — and the two must not drift. The verb has to follow
     * the count as well as the noun: "the interaction behind it STAY where
     * THEY are" is what you get from pluralising half a sentence.
     */
    const survives = (p) => (p.readableCount === 0
      ? 'Nothing else is touched.'
      : p.readableCount === 1
        ? 'The interaction it was recognised from stays exactly where it is — what goes is '
          + 'our claim that this is business.'
        : `The ${p.readableCount} interactions it was recognised from stay exactly where they are `
          + '— what goes is our claim that this is business.');

    /**
     * OFF THE BOARD, BEHIND A CONFIRM.
     *
     * No undo on this one, and that is the difference between it and a move.
     * A move puts a card in a different column and the toast can put it
     * back; this deletes the record, and an undo that rebuilds a deleted
     * thing out of a closure is a promise worth less than the sentence
     * making it. So the question is asked first, and it says what survives.
     */
    async function removePartnership(p, close) {
      const ok = await confirmDialog({
        title: `Take ${p.handle} off the board?`,
        body: [
          'The partnership record goes — the stage, the owner, the figure and its history.',
          survives(p),
          'Nothing is sent. They are not told anything by this.',
        ],
        confirmText: 'Take it off the board',
        cancelText: 'Keep it',
      });
      if (!ok) return;
      try {
        await data.partnerships.remove(p.refId);
        toast(`${p.handle} is out of Partnerships.`);
        close();
        await draw({ quiet: true });
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }

  },
);
