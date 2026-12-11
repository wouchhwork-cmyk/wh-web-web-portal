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
 * So there is no button. What there is NOT is a sentence explaining the Graph
 * API: the card used to carry "No link — the post is not ours, so the platform
 * gives us none" on every one of the seven cards that sit on somebody else's
 * post, which is our integration's problem written across the customer's
 * screen. Whether we are allowed to resolve a permalink is not a fact about
 * their business and there is nothing they can do with it.
 *
 * A link that is there can be clicked and one that is not is absent. The
 * opened view keeps three words — "No link to it" — because somebody who has
 * gone in looking for it should not be left wondering whether the screen is
 * broken. The grid does not need it seven times.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, count, compact, loading, badge, note, button, toast,
} from '/shared/ui.js';
import {
  mediaTile, authorHead, cardFoot, cardActions, when, openDetail, detailHead, threadMessage, readingBlock,
  filterBar, handledChips, reopenNote, handleActions, composer,
} from '/shared/gallery.js';

const KINDS = [
  { key: null, label: 'Everything' },
  { key: 'post', label: 'In their posts' },
  { key: 'comment', label: 'In comments' },
];

page(
  { portal: 'enterprise', title: 'Mentions', subtitle: 'Where you were named, and by whom.' },
  async ({ host, me }) => {
    const view = { kind: null, filters: [] };
    const [people, filterSet] = await Promise.all([
      data.team.employees({}), data.interactions.filters(),
    ]);
    const canAssign = me.permissions.includes('conversations.assign');
    /* Replying is a write and so is closing. A role granted `conversations.view`
     * alone is here to read, and must not be shown controls that change what
     * everybody else on the account sees. */
    const canReply = me.permissions.includes('conversations.reply');
    const canHandle = canReply || canAssign;
    const controls = el('div.row.listcontrols');
    const filters = el('div');
    const body = el('div');
    mount(host, [controls, filters, body]);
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

    function drawFilters(counts) {
      mount(filters, filterBar(filterSet.items, view.filters, counts, (next) => {
        view.filters = next;
        void draw();
      }));
    }

    async function draw() {
      await loading(body, () => data.interactions.mentions({ kind: view.kind, filters: view.filters }), (result) => {
        drawFilters(result.counts);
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
              : note('info', view.filters.length
                  ? 'Nothing matches all of those at once. Take one of the chips off.'
                  : 'Nothing here yet.'),
          ),
        ]);
      });
    }

    /** One composer, told what this particular mention allows. */
    function composerFor(mention, reply, reload) {
      const node = composer({
        handles: reply.handles,
        targets: reply.targets,
        placeholder: reply.targets.length > 1
          ? 'Write it, then choose where it goes…'
          : 'Write a reply…',
        onSend: async ({ body, target, commentRefId }) => {
          try {
            await data.interactions.reply(mention.refId, { body, target, commentRefId });
            toast('Sent.');
            await reload();
            await draw();
          } catch (error) {
            toast(error.message, 'bad');
          }
        },
      });
      node.setTaggedComments(mention.taggedComments || []);
      return node;
    }

    function tile(item) {
      return el('div.gtile', [
        authorHead(item),
        mediaTile(item, {
          label: item.kind === 'post' ? 'their post' : 'a comment',
          onclick: () => open(item.refId),
        }),
        /*
         * WITHHELD, NOT PRINTED. Same rule as the abuse lane: somebody opened
         * a mentions gallery, which is consent to know it happened, not
         * consent to read it on the way past.
         */
        item.withheld
          ? el('p.gtile-cap', el('span.hint', `Held back — ${item.withheld}.`))
          : (item.caption ? el('p.gtile-cap', `“${item.caption}”`) : null),
        /* Under their words, never above them: the caption is what was said,
         * this is what we made of it, and that order is the claim. */
        readingBlock(item, { compactLine: true }),
        el('div.gtile-state', handledChips(item, me.employeeRefId)),
        cardFoot([
          when(item.at),
          item.ours ? badge('on our post', 'accent') : badge('on theirs', null),
          item.likeCount ? el('span', `${count(item.likeCount)} likes`) : null,
          item.conversationRefId
            ? el('a.btn-link', { href: `/app/inbox.html?c=${item.conversationRefId}` }, 'Open the thread →')
            : null,
          item.permalink
            ? el('a.btn-link', { href: item.permalink, target: '_blank', rel: 'noreferrer' }, 'See it on Instagram →')
            : null,
        ]),
        cardActions([
          button('Open', () => open(item.refId), 'quiet'),
          ...handleActions(item, { people: people.items, canAssign, canHandle, after: draw }),
        ]),
      ].filter(Boolean));
    }

    /**
     * One mention, opened — the same shell Our posts uses.
     *
     * The right-hand column is whatever conversation this became, and very
     * often it became nothing: a tag in somebody else's caption reaches us as
     * a notification and never turns into a thread. That is ordinary and is
     * said in words, because an empty column reads as a screen that failed
     * to load.
     */
    function open(refId) {
      openDetail({
        load: async () => {
          const [detail, reply] = await Promise.all([
            data.interactions.mention(refId),
            data.interactions.replyTargets(refId),
          ]);
          return { ...detail, reply };
        },
        render: ({ mention, messages, reply }, close, reload) => [
          el('div.postleft', [
            mediaTile(mention),
            el('div.postmeta', [
              authorHead(mention),
              mention.withheld
                ? el('p', el('span.hint', `Held back — ${mention.withheld}.`))
                : el('p', mention.caption ? `“${mention.caption}”` : el('span.hint', 'No caption.')),
              readingBlock(mention),
              el('div.gtile-state', handledChips(mention, me.employeeRefId)),
              reopenNote(mention),
              cardFoot([
                when(mention.at),
                mention.ours ? badge('on our post', 'accent') : badge('on theirs', null),
                mention.likeCount ? el('span', `${compact(mention.likeCount)} likes`) : null,
                mention.commentCount ? el('span', `${compact(mention.commentCount)} comments`) : null,
              ]),
              mention.permalink
                ? el('a.btn-link', { href: mention.permalink, target: '_blank', rel: 'noreferrer' },
                    'See it on Instagram →')
                : el('p.hint', 'No link to it.'),
            ].filter(Boolean)),
          ]),

          el('div.postright', [
            detailHead(messages.length
              ? `${count(messages.length)} ${messages.length === 1 ? 'message' : 'messages'}`
              : 'Nothing was said after it', close),
            /*
             * NOTHING IS SAID ABOUT THERE BEING NOTHING.
             *
             * This column used to open on "This arrived as a notification and
             * never became a conversation. Nothing here is addressed to you,
             * and most mentions are not." Two faults in one note.
             *
             * The second sentence is flatly WRONG on the cards that matter.
             * One of these is somebody demanding a refund in public, and the
             * reading three inches away says so — the note contradicted our
             * own reading of the same mention, and did it in the confident
             * voice of a fact. A claim the screen itself disproves is worse
             * than no claim.
             *
             * And "most mentions are not" is a statistic about mentions in
             * general, told to somebody looking at one. It changes nothing
             * they are about to do.
             *
             * The note existed to stop an empty column looking broken. The
             * column is not empty any more — the composer is in it — so the
             * job is gone, and the header already says "Nothing was said
             * after it" once, which is the whole fact.
             */
            messages.length
              ? el('div', { style: 'overflow:auto' }, messages.map((m) => threadMessage(m)))
              : (mention.conversationRefId
                ? el('div', { style: 'padding:16px' },
                    el('a.btn-link', { href: `/app/inbox.html?c=${mention.conversationRefId}` },
                      'Open the thread →'))
                : null),
            /*
             * WHAT CAN BE SENT BACK DEPENDS ON WHERE THE TAG WAS, and the
             * composer asks the data layer rather than deciding here. A
             * comment that tagged us has one answer — reply under it. A
             * caption that tagged us has two, and they reach different
             * people: a top-level comment is addressed to their whole
             * audience, a reply is addressed to one person. Choosing for
             * somebody would be choosing their audience for them.
             */
            !canReply
              ? el('div', { style: 'padding:12px 16px' }, note('info',
                  'You can read this but not reply to it. Somebody with the reply permission '
                  + 'has to send it.'))
              : mention.withheld
              ? el('div', { style: 'padding:12px 16px' }, note('warn',
                  'Held back, and there is nothing useful to reply to. Hiding or deleting it is '
                  + 'only possible where it sits on our own post.'))
              : composerFor(mention, reply, reload),
          ]),
        ],
      });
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
