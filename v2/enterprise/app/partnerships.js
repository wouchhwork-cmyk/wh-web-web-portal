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
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, panel, count, compact, loading, badge, button, note, time, stamp,
  money, avatar, toast, confirmDialog, select, hours, explain, stampFull, fig, figures,
} from '/shared/ui.js';

page(
  { portal: 'enterprise', title: 'Partnerships', subtitle: 'Inbound offers, by what they are worth.' },
  async ({ host, me }) => {
    const canMove = me.permissions.includes('conversations.view');
    /* THE SAME RHYTHM AS THE PAGE ABOVE IT. Seven screens draw their
     * controls, then a container, then everything else into that
     * container — and the container was a bare div, so the gap the page
     * gives its own children stopped at its edge and the sections inside
     * stacked with nothing between them. Now that most of those sections
     * are panels with no border, nothing separated them at all. */
    const body = el('div.page-stack');
    mount(host, body);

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

    await draw();

    async function draw() {
      await loading(body, () => data.partnerships.list(), (result) => {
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
        const lanes = result.stages.filter((stage) => stage.board);
        const done = result.items.filter((p) => p.stage === 'completed');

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

          /* The honest caveat, said once and not repeated on every card: a
           * value we inferred is not a value somebody quoted. */
          note('info', 'A value is whatever the sender named, or — marked “our estimate” and prefixed '
            + 'with a tilde — what we worked out from what they described. Press and gifting carry no '
            + 'number at all and are not worth less for it.'),

          card(null, null, el('div.pipeline', lanes.map((stage) => {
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
            return dropTarget(el(`div.pipecol${rows.length ? '.on' : ''}`, [
              explain(el('div.pipehead', [
                el('strong', stage.label),
                el('span', !rows.length
                  ? '—'
                  : valued
                    ? `${rows.length} · ${money(value, t.currency)}`
                    : `${rows.length} · not valued`),
              ]), stage.line),
              rows.length
                ? el('div.pipecards', rows.map((row) => pipeCard(row, t.currency)))
                : el('div.pipe-empty', stage.line),
            ]), stage.key);
          }))),

          doneSection(done, t),
        ]);
      });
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
     */
    function doneSection(rows, t) {
      if (!rows.length && !showDone) return null;
      const toggle = button(
        showDone ? 'Hide completed' : `Completed · ${count(rows.length)}`
          + (rows.some((p) => p.value) ? ` · ${money(rows.reduce((sum, p) => sum + (p.value ?? 0), 0), t.currency)}` : ''),
        () => { showDone = !showDone; void draw(); },
        'quiet',
      );
      toggle.setAttribute('aria-expanded', showDone ? 'true' : 'false');

      if (!showDone) return el('div.donebar', [toggle, el('span.hint', 'Delivered and off the board. Still counted, and openable again.')]);

      return panel(
        `Completed (${count(rows.length)})`,
        {
          hint: 'Done and delivered. Off the board so the live columns stay readable — '
            + 'and droppable while it is open, so finishing something is the same gesture '
            + 'as moving it.',
          action: toggle,
        },
        dropTarget(
          el('div.donebox', rows.length
            ? el('div.pipecards.donecards', rows.map((row) => pipeCard(row, t.currency)))
            : el('div.pipe-empty', 'Nothing has been finished yet. Drop a card here when it is.')),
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
     * The tint comes off on `dragleave` AND on `drop` AND on `dragend`,
     * because exactly one of those three fires depending on how the gesture
     * ends, and a lane left glowing after a cancelled drag is a lane
     * somebody tries to drop into twice.
     */
    function dropTarget(node, stage) {
      if (!canMove) return node;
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
        if (!refId || dragFrom === stage) return;
        void moveTo(refId, stage);
      });
      return node;
    }

    function pipeCard(row, currency) {
      const waiting = (Date.now() - new Date(row.firstAskedAt).getTime()) / 3600000;
      const node = el(`div.pipecard${row.stage === 'completed' ? '.done' : ''}`, [
        el('div.pipecard-who', [
          avatar(row.handle, row.displayName),
          el('span.pipecard-handle', { title: row.handle }, row.handle),
          row.isVerified ? badge('verified', 'info') : null,
        ].filter(Boolean)),

        /*
         * WHETHER THIS IS THEIR NUMBER OR OUR GUESS, IN THE OPEN.
         *
         * It used to live in a `title` and nothing else, so the single most
         * important qualifier on the screen was invisible to anybody
         * scanning, invisible on a touch device, and invisible to a screen
         * reader that does not announce titles. A pipeline total is taken
         * into a meeting; "about" is the difference between a forecast and a
         * claim. The tilde carries it at a glance, the chip says it in a
         * word, and the full reasoning stays on hover for whoever wants it.
         */
        explain(el('span', { class: `pipecard-v${row.value === null ? ' unknown' : ''}` }, [
          row.valueEstimated ? '~' : '',
          money(row.value, currency),
        ]), row.valueNote),
        row.valueEstimated ? badge('our estimate', 'warn') : null,

        el('p', row.summary),

        el('div.pipecard-foot', [
          el('span', `${compact(row.followerCount)} followers`),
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
            ? explain(el('span', ['finished ', time(row.completedAt)]),
                `${row.completedBy ? `${row.completedBy} marked it completed. ` : ''}`
                + `Reopening puts it back at ${stageWord(row.completedFrom)}.`)
            : explain(el('span', `waiting ${hours(waiting)}`),
                `First asked ${stampFull(row.firstAskedAt)}`),
          row.owner ? el('span', `→ ${row.owner.name}`) : badge('nobody on it', 'warn'),
          /* How many interactions were tagged into it, said only when there
           * is more than the one it came from — otherwise it is noise on
           * every card to carry information on a handful. */
          row.sourceCount > 1
            ? explain(el('span', `${count(row.sourceCount)} linked`),
                'Mentions, comments and messages somebody put against this partnership.')
            : null,
        ].filter(Boolean)),

        canMove
          ? el('div.row', { style: 'margin-top:10px;gap:8px' }, [
              row.stage === 'completed'
                ? button('Reopen', () => reopen(row), 'quiet')
                : (row.owner ? null : button('Take it', () => claim(row), 'quiet')),
              stagePicker(row),
            ].filter(Boolean))
          : null,

        row.conversationRefId
          ? el('a.btn-link', { href: `/app/inbox.html?lane=opportunities&c=${row.conversationRefId}`, style: 'margin-top:8px;display:inline-block' },
              'Read the conversation →')
          : null,
      ].filter(Boolean));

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
        node.dataset.ref = row.refId;
        node.addEventListener('dragstart', (event) => {
          dragRef = row.refId;
          dragFrom = row.stage;
          event.dataTransfer.setData('text/plain', row.refId);
          event.dataTransfer.effectAllowed = 'move';
          /* Next frame: setting it synchronously changes the element the
           * browser is in the middle of photographing for the drag image,
           * and the card is dragged already half-faded. */
          requestAnimationFrame(() => node.classList.add('dragging'));
        });
        node.addEventListener('dragend', () => {
          dragRef = null;
          dragFrom = null;
          node.classList.remove('dragging');
          for (const lit of document.querySelectorAll('.dropping')) lit.classList.remove('dropping');
        });
      }
      return node;
    }

    /**
     * THE KEYBOARD'S WAY TO DO WHAT THE DRAG DOES.
     *
     * Not a fallback and not a duplicate: it is the only route for anybody
     * not using a pointer, and it is also the only route to Completed from
     * the board while the completed list is shut. Both go through `moveTo`,
     * so the confirm on Declined cannot exist on one path and not the other.
     */
    function stagePicker(row) {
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
        const moved = await moveTo(row.refId, stage, row.handle);
        if (!moved) picker.value = '';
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
     */
    async function moveTo(refId, stage, handle = null) {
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
        if (!ok) return false;
      }
      try {
        await data.partnerships.move(refId, stage);
        toast(`Moved to ${stageWord(stage)}.`);
        void draw();
        return true;
      } catch (error) {
        toast(error.message || 'That did not move.', 'bad');
        return false;
      }
    }

    async function reopen(row) {
      try {
        const back = await data.partnerships.reopen(row.refId);
        toast(`${row.handle} is back at ${stageWord(back.stage)}.`);
        void draw();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }

    async function claim(row) {
      try {
        await data.partnerships.claim(row.refId);
        toast(`${row.handle} is yours.`);
        void draw();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }
  },
);
