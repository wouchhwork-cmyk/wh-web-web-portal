/**
 * Story mentions — who put you on their story, while it is still up.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE CLOCK ON THIS SCREEN IS THE CUSTOMER'S, NOT OURS.
 *
 * Worth saying because this product has got that wrong before and tore out a
 * whole tile for it. Meta's 24-hour messaging window is OUR limit — the
 * account can open the app and reply at hour thirty. A story's 24 hours is
 * not ours at all: Instagram deletes the story, for everybody, including the
 * person who posted it. Nothing we do or do not build changes that date.
 *
 * So the countdown here is legitimate in a way the inbox one never was. It
 * is not "hurry up before our integration stops working", it is "this will
 * not exist tomorrow and neither will the chance to say thank you while it is
 * still on their profile".
 *
 * ──────────────────────────────────────────────────────────────────────────
 * AND THEN THE PART THE INSTAGRAM APP CANNOT DO.
 *
 * Expired stories stay on this screen. `GET /{mid}?fields=story` re-issues a
 * freshly signed CDN link on demand, so our copy outlives the original: the
 * account itself can no longer see what somebody posted about it yesterday,
 * and this can.
 *
 * That is the single clearest "why this product" moment in the whole portal,
 * so expired cards are NOT greyed out, NOT collapsed, and NOT hidden behind
 * an advanced toggle that defaults to off. They are kept, marked, and the
 * marking says what it means: gone from Instagram, still here.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, count, loading, badge, note, hours, button, toast } from '/shared/ui.js';
import { mediaTile, authorHead, cardFoot, when } from '/shared/gallery.js';

page(
  { portal: 'enterprise', title: 'Story mentions', subtitle: 'Who put you on their story.' },
  async ({ host }) => {
    const view = { includeExpired: true };
    const body = el('div');
    mount(host, body);
    await draw();

    async function draw() {
      await loading(body, () => data.interactions.storyMentions({ includeExpired: view.includeExpired }),
        (result) => {
          mount(body, [
            el('div.heroes', [
              hero(count(result.liveCount), 'up right now',
                `A story lives ${hours(result.windowHours)}. These are the ones still on somebody's profile.`),
              hero(count(result.items.filter((m) => !m.replied && !m.expired).length), 'not answered yet',
                'Somebody put you in front of their followers and heard nothing back.'),
              hero(count(result.expiredCount), 'gone from Instagram',
                'Expired, and still here — we keep our own copy and can re-sign the link to it.'),
            ]),

            card(
              'The last day',
              'Newest first. Everything here was posted by somebody else, about you.',
              result.items.length
                ? el('div.grid-gallery', result.items.map(tile))
                : note('info', 'Nobody has mentioned you in a story today. '
                    + 'They arrive here the moment somebody does.'),
            ),
          ]);
        });
    }

    function tile(item) {
      const left = item.expired ? null : msLeft(item.expiresAt);
      return el(`div.gtile${item.expired ? '.gone' : ''}`, [
        authorHead(item),
        mediaTile(item, { label: item.expired ? 'our copy' : left }),
        item.caption ? el('p.gtile-cap', `“${item.caption}”`) : null,
        cardFoot([
          when(item.at),
          /*
           * EXPIRED IS NOT A FAILURE STATE AND IS NOT TONED LIKE ONE. "Gone
           * from Instagram" is the product working: the account cannot see
           * this any more and we can.
           */
          item.expired ? badge('gone from Instagram · we kept it', 'info') : null,
          item.replied ? badge('answered', 'good') : null,
          item.actuallyVideo ? el('span.hint', 'video') : null,
          item.conversationRefId
            ? el('a.btn-link', { href: `/app/inbox.html?c=${item.conversationRefId}` }, 'Open the thread →')
            : /*
               * A STORY MENTION ALWAYS HAS A THREAD BEHIND IT, because that is
               * how it reached us — it arrives as a message, not as a feed
               * event. Where the fixture has no ref it is a mention we saw but
               * never opened, and the verb is to start one.
               */
              button('Reply to them', () => toast('Not wired in the prototype.', 'warn'), 'quiet'),
        ]),
      ].filter(Boolean));
    }

    function msLeft(at) {
      const minutes = (new Date(at).getTime() - Date.now()) / 60000;
      if (minutes <= 0) return 'expiring';
      return `${hours(minutes / 60)} left`;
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
