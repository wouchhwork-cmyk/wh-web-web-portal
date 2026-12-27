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
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, count, compact, loading, badge, button, note, time, stamp,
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

          card(null, null, el('div.pipeline', result.stages.map((stage) => {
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
            return el(`div.pipecol${rows.length ? '.on' : ''}`, [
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
            ]);
          }))),
        ]);
      });
    }

    function pipeCard(row, currency) {
      const waiting = (Date.now() - new Date(row.firstAskedAt).getTime()) / 3600000;
      const node = el('div.pipecard', [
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
          explain(el('span', `waiting ${hours(waiting)}`),
            `First asked ${stampFull(row.firstAskedAt)}`),
          row.owner ? el('span', `→ ${row.owner.name}`) : badge('nobody on it', 'warn'),
        ]),

        canMove
          ? el('div.row', { style: 'margin-top:10px;gap:8px' }, [
              row.owner ? null : button('Take it', () => claim(row), 'quiet'),
              stagePicker(row),
            ].filter(Boolean))
          : null,

        row.conversationRefId
          ? el('a.btn-link', { href: `/app/inbox.html?lane=opportunities&c=${row.conversationRefId}`, style: 'margin-top:8px;display:inline-block' },
              'Read the conversation →')
          : null,
      ].filter(Boolean));
      return node;
    }

    function stagePicker(row) {
      const picker = select('stage',
        [{ value: '', text: 'Move to…' }].concat(
          ['new', 'reviewing', 'talking', 'agreed', 'declined']
            .filter((k) => k !== row.stage)
            .map((k) => ({ value: k, text: { new: 'New', reviewing: 'Reviewing', talking: 'Talking', agreed: 'Agreed', declined: 'Declined' }[k] }))),
        '');
      picker.setAttribute('aria-label', `Move ${row.handle} to another stage`);
      picker.onchange = async () => {
        const stage = picker.value;
        if (!stage) return;
        /* Declining is the one move worth a confirm: it is the only stage
         * that reads as a decision about somebody rather than about work. */
        if (stage === 'declined') {
          const ok = await confirmDialog({
            title: `Decline ${row.handle}?`,
            body: [
              'It moves to Declined and stops appearing in the open total.',
              'Nothing is sent. They are not told anything by this.',
            ],
            confirmText: 'Decline it',
            cancelText: 'Keep it open',
          });
          if (!ok) { picker.value = ''; return; }
        }
        try {
          await data.partnerships.move(row.refId, stage);
          toast(`Moved to ${stage}.`);
          void draw();
        } catch (error) {
          toast(error.message || 'That did not move.', 'bad');
          picker.value = '';
        }
      };
      return picker;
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
