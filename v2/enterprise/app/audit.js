/**
 * The activity log — and this is the screen that actually sells the
 * permissions.
 *
 * The customer's instinct was right and slightly off target: they want to
 * give RBAC away free alongside the Eye. Good instinct, wrong artefact. A
 * permission matrix is not what makes a brand hand over its Instagram
 * account. What makes a brand hand over its account is being able to answer,
 * afterwards and to somebody unfriendly: WHO SAID THAT AS US?
 *
 * Three facts, in order of how much they are worth in a sales conversation:
 *
 *   1. Nobody on the team ever holds the Instagram password. Replies go out
 *      on the channel's own token.
 *   2. Every public word has a person's name against it, permanently.
 *   3. Taking somebody's access away is one click and does not disturb
 *      anybody else's.
 *
 * `asBrand` is a filter and a highlight rather than just a column, because
 * the rows where somebody spoke to the outside world in the brand's voice are
 * a different class of event from somebody reading a page. Mixing them is how
 * you get a log that is technically complete and useless to the only people
 * who ever read one.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, loading, badge, time, note, table, count } from '/shared/ui.js';

page(
  { portal: 'enterprise', title: 'Activity log', subtitle: 'Who did what, and which of it the outside world saw.' },
  async ({ host }) => {
    const view = { asBrandOnly: false };
    const controls = el('div.row.listcontrols');
    const body = el('div');
    mount(host, [
      /*
       * SAID WITHOUT THE PLUMBING IN IT.
       *
       * This used to read "replies go out on the connection’s own token",
       * which is true, is the mechanism, and is nobody’s business but
       * ours. The customer standing on this page is asking one question —
       * can somebody on my team do something as us and have it come back
       * to me — and "token" is a word that makes them stop and work out
       * whether they have just been told yes or no.
       *
       * The promise is the same. Only the sentence changed.
       */
      note('info', 'Nobody on your team ever has your Instagram password — not even us. '
        + 'Every reply that goes out carries the name of the person who sent it, for good, '
        + 'whether or not they still work here.'),
      card(null, null, [controls, body]),
    ]);
    drawControls();
    await draw();

    function drawControls() {
      const all = el(`button.chip${view.asBrandOnly ? '' : '.on'}`, {
        type: 'button', text: 'Everything', 'aria-pressed': view.asBrandOnly ? 'false' : 'true',
      });
      const brand = el(`button.chip${view.asBrandOnly ? '.on' : ''}`, {
        type: 'button', text: 'Only what the public saw',
        title: 'Replies, hides, deletes, blocks — anything said or done in the brand’s voice.',
        'aria-pressed': view.asBrandOnly ? 'true' : 'false',
      });
      all.onclick = () => { view.asBrandOnly = false; drawControls(); void draw(); };
      brand.onclick = () => { view.asBrandOnly = true; drawControls(); void draw(); };
      mount(controls, el('div.standings', [all, brand]));
    }

    async function draw() {
      await loading(body, () => data.audit.list({ asBrandOnly: view.asBrandOnly }), (result) => {
        if (!result.items.length) {
          mount(body, el('p.empty', 'Nothing recorded yet.'));
          return;
        }
        /*
         * RELATIVE, LIKE EVERY OTHER TABLE IN THE PRODUCT.
         *
         * This column printed a full `stamp` — "21 Dec 2026, 08:30" — on
         * every row, so nine rows carried nine copies of "Dec", nine of
         * "2026" and three of "21", and the two digits that actually told
         * them apart arrived last, after twelve characters nobody was
         * reading. That is the fault this product's own permissions screen
         * describes: a value constant down a column stops being information
         * and becomes texture, and it costs the part of the cell that varies
         * as well as itself.
         *
         * `time()` is what the Staff list, the business list and the rest of
         * the product already use, and it keeps the exact moment — year
         * included, which an append-only log outlives its decade needing —
         * on the element's title.
         */
        const rows = table(
          [
            { head: 'When', cell: (row) => time(row.at) },
            { head: 'Who', cell: (row) => el('strong', row.who) },
            {
              head: 'What',
              cell: (row) => el('span', [
                row.what,
                row.detail ? el('span.hint', { style: 'display:block' }, row.detail) : null,
              ].filter(Boolean)),
            },
            { head: 'On', cell: (row) => row.target || '—' },
            {
              head: 'Seen by the public',
              cell: (row) => (row.asBrand ? badge('as the brand', 'warn') : el('span.hint', 'internal')),
            },
          ],
          result.items,
        );

        /* The highlight, applied after the table is built rather than by
         * passing a row-class option through `table` for one caller. */
        for (const [i, tr] of [...rows.querySelectorAll('tbody tr')].entries()) {
          if (result.items[i].asBrand) tr.classList.add('asbrand');
        }

        mount(body, [
          el('p.hint', { style: 'margin:0 0 12px' },
            `${count(result.items.length)} entries${view.asBrandOnly ? ', all of them public' : ''}. `
            + 'The log is append-only: nothing here can be edited or deleted, by anybody, including us.'),
          rows,
        ]);
      });
    }
  },
);
