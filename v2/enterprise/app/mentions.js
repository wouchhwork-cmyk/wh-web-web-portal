/**
 * Mentions — being talked about, which is not the same as being talked to.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE SPLIT THAT MAKES THIS SCREEN WORTH HAVING.
 *
 * Half of these sit under somebody else's post, where no reply from us would
 * make any sense at all — a food blogger listing six roasters is not asking
 * us a question, and a brand that answers it looks like a brand that has
 * alerts switched on. The other half are on our own posts, where silence is a
 * choice somebody made.
 *
 * Those two need different verbs, so the filter is the first control on the
 * screen and the card says which kind it is. Treating them as one list is how
 * this category produces the reply-guy behaviour everybody complains about.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHY SOME OF THESE DO NOT LINK ANYWHERE.
 *
 * A mention inside somebody else's post cannot be resolved to a permalink.
 * This was settled by live probing against the Graph API, not assumed: an
 * `ig_post` belonging to an external account returns 400 on every field, the
 * `shares` edge comes back empty for it, oEmbed needs a review we do not
 * have, and the shortcode cannot be derived from the media id because the two
 * use different numbering systems entirely.
 *
 * So the card says "no link — the post is not ours" rather than rendering a
 * dead button. That sentence is the honest one and it is also the useful one:
 * it tells somebody not to go looking.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, count, loading, badge, note, button, toast } from '/shared/ui.js';
import { mediaTile, authorHead, cardFoot, when } from '/shared/gallery.js';

const KINDS = [
  { key: null, label: 'Everything' },
  { key: 'post', label: 'In their posts' },
  { key: 'comment', label: 'In comments' },
];

page(
  { portal: 'enterprise', title: 'Mentions', subtitle: 'Where you were named, and by whom.' },
  async ({ host }) => {
    const view = { kind: null };
    const controls = el('div.row.listcontrols');
    const body = el('div');
    mount(host, [controls, body]);
    drawControls();
    await draw();

    function drawControls() {
      mount(controls, el('div.periods', KINDS.map(({ key, label }) => {
        const node = el(`button${view.kind === key ? '.on' : ''}`, {
          type: 'button', text: label, 'aria-pressed': view.kind === key ? 'true' : 'false',
        });
        node.onclick = () => { view.kind = key; drawControls(); void draw(); };
        return node;
      })));
    }

    async function draw() {
      await loading(body, () => data.interactions.mentions({ kind: view.kind }), (result) => {
        mount(body, [
          el('div.heroes', [
            hero(count(result.onOurs), 'under our own posts',
              'Said where we are the host. Silence here is a choice somebody made.'),
            hero(count(result.onTheirs), 'out on their posts',
              'Being talked about, not talked to. Most of these want nothing from you.'),
          ]),

          card(
            'Everywhere you were named',
            'Newest first.',
            result.items.length
              ? el('div.grid-gallery', result.items.map(tile))
              : note('info', 'Nothing here for this filter.'),
          ),
        ]);
      });
    }

    function tile(item) {
      return el('div.gtile', [
        authorHead(item),
        mediaTile(item, { label: item.kind === 'post' ? 'their post' : 'a comment' }),
        /*
         * WITHHELD, NOT PRINTED. Same rule as the abuse lane: somebody opened
         * a mentions gallery, which is consent to know it happened, not
         * consent to read it on the way past.
         */
        item.withheld
          ? el('p.gtile-cap', el('span.hint', `Held back — ${item.withheld}.`))
          : (item.caption ? el('p.gtile-cap', `“${item.caption}”`) : null),
        cardFoot([
          when(item.at),
          item.ours ? badge('on our post', 'accent') : badge('on theirs', null),
          item.likeCount ? el('span', `${count(item.likeCount)} likes`) : null,
          item.conversationRefId
            ? el('a.btn-link', { href: `/app/inbox.html?c=${item.conversationRefId}` }, 'Open the thread →')
            : null,
          item.permalink
            ? el('a.btn-link', { href: item.permalink, target: '_blank', rel: 'noreferrer' }, 'See it on Instagram →')
            : el('span.hint', 'No link — the post is not ours, so the platform gives us none.'),
          item.ours && !item.replied && !item.withheld
            ? button('Reply under it', () => toast('Not wired in the prototype.', 'warn'), 'quiet')
            : null,
        ]),
      ].filter(Boolean));
    }

    function hero(value, unit, why) {
      return el('div.hero.flat', [
        el('span.hero-n', value),
        el('span.hero-k', unit),
        el('span.hero-why', why),
      ]);
    }
  },
);
