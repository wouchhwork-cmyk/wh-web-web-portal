/**
 * Starred — what one person set aside to come back to.
 *
 * THE OTHER HALF OF A BOOKMARK. A star that can be put on is a feature; a
 * star that can be put on and never found again is a button that does
 * nothing. This screen exists so the control on the other six surfaces means
 * something, and it is the reason the control is worth having at all.
 *
 * PRIVATE, AND IT SAYS SO ON THE PAGE. Everything else on this product's
 * interaction screens is shared — who holds it, whether it is finished, what
 * a colleague noted. A star is the one mark that is nobody's business but the
 * person who made it, and somebody deciding whether to star a complaint needs
 * to know that before they press it, not after.
 *
 * ONE LIST, NOT FOUR. Grouping these by kind would rebuild the four screens
 * they came from, which is exactly what somebody using this is trying not to
 * walk back through. The kind is a chip on the row.
 *
 * ORDERED BY WHEN IT WAS STARRED. Not by when the thing happened: the order
 * somebody put things aside in is the only order they can predict, and a list
 * that reshuffles itself because a customer replied is a list you cannot
 * build a habit on.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, loading, badge, note, button, toast, time, label, count,
} from '/shared/ui.js';
/** The chip on a row, said the way the rest of the product says it. */
const KIND_WORD = {
  conversation: 'Direct message',
  mention: 'Mention',
  'story mention': 'Story mention',
  comment: 'Comment',
};

/*
 * NEUTRAL IS GREY, NOT HATCHED. gallery.js maps it to null, which `|| 'unknown'`
 * then turns into the hatched texture reserved for "could not tell" — so a
 * plainly-worded message was drawn as one we could not read. The inbox keeps
 * its own correct copy for the same reason; this is that one.
 */
const MOOD_TONE = { happy: 'good', unhappy: 'bad', neutral: 'flat', unclear: 'unknown' };

page(
  {
    portal: 'enterprise',
    title: 'Starred',
    subtitle: 'What you put a star on, wherever you were standing. Only you can see this.',
  },
  async ({ host }) => {
    await draw();

    async function draw() {
      await loading(host, () => data.starred.list(), (rows) => {
        mount(host, [
          card(
            rows.length ? `${count(rows.length)} starred` : 'Nothing starred yet',
            rows.length
              ? 'Newest star first \u2014 the order you set them aside in, not the order they arrived in.'
              : null,
            rows.length
              ? el('ul.starlist', rows.map(row))
              : empty(),
          ),
        ]);
      });
    }

    /**
     * Not a shrug. Somebody on this screen with nothing on it has either
     * never used the star or cannot find where it is, and the empty state is
     * the only place left to answer the second one.
     */
    function empty() {
      return el('div', [
        note('info', 'The star sits on every mention, story mention, comment and direct message '
          + '\u2014 on the card, in the list, and inside the one you have open.'),
        el('p.hint', { style: 'margin:12px 0 0' },
          'Starring changes nothing about the work: it does not assign it, does not close it, '
          + 'and nobody else on the account is told. It is a way back to something, and that is all.'),
      ]);
    }

    function row(item) {
      /*
       * A STAR WHOSE TARGET IS GONE IS STILL A ROW.
       *
       * Dropping it would leave somebody looking for a thing they remember
       * starring, finding nothing, and having no way to tell a deleted
       * comment from a broken screen. It says which, and offers the one act
       * that still makes sense.
       */
      if (item.gone) {
        return el('li.starrow.gone', [
          el('div.starrow-main', [
            el('div.starrow-head', [badge('No longer here')]),
            el('p.starrow-what', 'Whatever this was has gone from the account. '
              + 'The star is all that is left of it.'),
          ]),
          el('div.starrow-right', [
            el('span.hint', ['starred ', time(item.starredAt)]),
            button('Take the star off', () => unstar(item), 'quiet'),
          ]),
        ]);
      }

      return el('li.starrow', [
        el('div.starrow-main', [
          el('div.starrow-head', [
            badge(KIND_WORD[item.of] ?? label(item.of)),
            item.handle ? el('strong', item.handle) : el('span.hint', 'Instagram did not name them'),
            /* The same two readings the row carried on the screen it came
             * from, so a starred row is not a thinner version of itself. */
            item.mood ? el('span.moodchip', [
              el(`span.meter-dot.${MOOD_TONE[item.mood] || 'unknown'}`),
              label(item.mood),
            ]) : null,
            item.category ? badge(item.category) : null,
          ].filter(Boolean)),
          el('p.starrow-what', item.what || 'Nothing was written in it.'),
          el('div.starrow-meta', [
            /* The kind is already a chip at the head of the row. Saying
             * "Direct message" again here was the same fact twice, nine
             * pixels apart, in two typefaces. */
            el('span.hint', ['it happened ', time(item.at)]),
            el('span.hint', ['starred ', time(item.starredAt)]),
            item.assignedTo ? el('span.hint', `\u2192 ${item.assignedTo.name}`) : null,
          ].filter(Boolean)),
        ]),
        el('div.starrow-right', [
          /* The way back is the point of the whole feature, so it is the
           * one filled control on the row. */
          el('a.btn-link', { href: item.href }, 'Open it \u2192'),
          button('Take the star off', () => unstar(item), 'quiet'),
        ]),
      ]);
    }

    async function unstar(item) {
      try {
        await data.starred.unstar(item.refId);
        toast('Star taken off.');
        void draw();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }
  },
);
