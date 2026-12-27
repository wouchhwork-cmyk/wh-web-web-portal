/**
 * Connected accounts.
 *
 * "CHANNELS" IS OUR WORD, NOT THEIRS. It is the word in the schema, the
 * fixture and the API, and it belongs there — one table holds Instagram,
 * Facebook and whatever comes next, and "channel" is the only name that
 * covers all of them. On the screen it is jargon: a business does not have
 * channels, it has an Instagram account somebody runs. The nav, the heading
 * and the empty state say accounts; the code underneath still says channels,
 * which is the right place for the abstraction to live.
 *
 * A token's expiry is shown because an expired one is silent: messages simply
 * stop arriving, and nothing on any other screen says why.
 *
 * THE SCOPES ARE NOT SHOWN. `instagram_manage_messages` is our word for a
 * thing the business never agreed to in those terms — it is the shape of our
 * integration with Meta, not a fact about their account. What they can act on
 * is whether the channel works, and the screen says that in one column.
 *
 * DISCONNECTING IS A REQUEST, NOT A SWITCH. See `enterprise.requestDisconnect`
 * for why there is a day between asking and losing the channel.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { CONFIG } from '/shared/config.js';
import { icon } from '/shared/icons.js';
import {
  el, mount, card, table, badge, time, stamp, loading, button, toast, note, label,
  confirmDialog, explain, stampFull,
} from '/shared/ui.js';

page({ portal: 'enterprise', title: 'Connected accounts', subtitle: 'The accounts people reach you on.' }, async ({ host, me }) => {
  const canManage = me.permissions.includes('connections.manage');
  await draw();

  async function draw() {
    await loading(host, async () => {
      const [channels, providers] = await Promise.all([data.enterprise.channels(), data.enterprise.providers()]);
      return { channels, providers };
    }, ({ channels, providers }) => {
      const expiring = channels.filter(
        (c) => c.status === 'connected' && c.tokenExpiresAt && new Date(c.tokenExpiresAt) - Date.now() < 1000 * 60 * 60 * 24 * 14,
      );
      const leaving = channels.filter((c) => c.offboardsAt);

      mount(host, [
        expiring.length ? note('warn', `${expiring.length === 1 ? 'An account\'s permission expires' : `${expiring.length} accounts\' permissions expire`} within a fortnight. When that lapses, messages stop arriving and nothing else says so.`) : null,

        /* The pending disconnect is called out above the table as well as in
         * it: somebody who asked for it yesterday is not necessarily the
         * person looking at this screen today. */
        leaving.length ? note('warn', `${leaving.length === 1 ? 'An account is' : `${leaving.length} accounts are`} scheduled to be disconnected. Until then everything still works, and the request can be called off.`) : null,

        card('Connected', null, [
          table(
            [
              { head: 'Account', cell: (c) => c.handle },
              { head: 'Platform', cell: (c) => badge(c.platform) },
              { head: 'State', cell: (c) => stateCell(c) },
              /*
               * TIME LEFT, NOT A TIMESTAMP. This printed
               * "15/01/2027, 03:24:47" — seconds of precision on something
               * nobody can act on to the second, and it made the reader do
               * the subtraction that is the entire point of the column. The
               * exact moment stays on hover, where precision belongs.
               */
              { head: 'Permission expires', cell: (c) => (c.tokenExpiresAt ? expiryCell(c.tokenExpiresAt) : '—') },
              { head: 'Connected', cell: (c) => time(c.connectedAt) },
              { head: '', cell: (c) => actionCell(c) },
            ],
            channels,
            { empty: 'No accounts connected yet.' },
          ),
        ]),

        /*
         * A ROW, NOT A SENTENCE. This was "<strong>Meta</strong> — Instagram
         * [Connect]" in a <p>: a control dropped into running prose, on the
         * same baseline as the words, with nothing to say where one provider
         * ended and the next began. Everything else under Set up is a row
         * with the action on the right, and this is not the exception.
         */
        card(
          'What you can connect',
          'Connecting happens on the platform’s own site. You sign in there and choose '
            + 'which account to hand over; nothing is shared until you do.',
          el('ul.providers', providers.map((p) => el('li.provider', [
            el('div.provider-mark', icon('plug', { size: 18 })),
            el('div', [
              el('div.provider-n', p.name),
              el('div.provider-p', p.platforms.map(label).join(', ')),
            ]),
            el('div.spacer'),
            canManage
              ? button('Connect', () => toast('Starts the Meta OAuth flow — not wired in the prototype.', 'warn'), 'quiet')
              : el('span.hint', 'Needs the connected-accounts permission.'),
          ])))
        ),
      ]);
    });
  }

  /* A channel on its way out is still connected, and the screen has to say
   * both things at once — "Disconnecting" alone reads as already broken. */
  function stateCell(channel) {
    if (!channel.offboardsAt) return badge(channel.status);
    return el('div', [
      badge('Disconnecting', 'warn'),
      el('div', { text: `Works until ${stamp(channel.offboardsAt)}`, style: 'font-size:12px;color:var(--ink-faint);margin-top:3px' }),
    ]);
  }

  function actionCell(channel) {
    if (!canManage) return '—';
    if (channel.offboardsAt) return button('Call it off', () => cancel(channel), 'quiet');
    if (channel.status !== 'connected') {
      return button('Reconnect', () => toast('Starts the Meta OAuth flow — not wired in the prototype.', 'warn'), 'quiet');
    }
    /*
     * QUIET, NOT DANGER-RED. It was the loudest thing on the page: a solid
     * red primary button for the one action nobody comes here to perform,
     * sitting beside the account it would cut off. Weight on a control is a
     * recommendation, and we were recommending it. The confirm dialog below
     * is where the gravity belongs.
     */
    return button('Disconnect', () => requestDisconnect(channel), 'quiet');
  }

  /**
   * How long a permission has left, with the exact moment on hover.
   *
   * Tone carries the urgency, and the word carries it too — a column read by
   * colour alone is a column some people cannot read.
   */
  function expiryCell(at) {
    const days = Math.ceil((new Date(at) - Date.now()) / 86400000);
    if (days <= 0) return explain(el('span.expiry.bad', { text: 'Lapsed' }), `It lapsed ${stampFull(at)}.`);
    const text = days === 1 ? 'Tomorrow' : `In ${days} days`;
    /* `.expiry` and not a bare `.warn`: the tone words are modifiers on a
     * dozen components here (a bar segment, a trail dot, a notice rail) and
     * a global `.warn { color }` would tint all of them. */
    return explain(el(`span.expiry${days <= 14 ? '.warn' : ''}`, { text }), `It lapses ${stampFull(at)}.`);
  }

  /*
   * Asked for by name, not by "are you sure". The channel is the only route
   * messages take into this business, and the one thing the person needs to
   * read before confirming is which account they are about to cut off.
   */
  async function requestDisconnect(channel) {
    const hours = CONFIG.channelOffboardHours;
    const ok = await confirmDialog({
      title: `Disconnect ${channel.handle}?`,
      body: [
        `It keeps working for ${hours} hours — messages still arrive and replies still send — and is then taken off.`,
        'You can call the request off at any point before that.',
        'Reconnecting afterwards means signing in to Meta again.',
      ],
      confirmText: 'Request disconnection',
      cancelText: 'Keep it connected',
    });
    if (!ok) return;
    try {
      const updated = await data.enterprise.requestDisconnect(channel.refId);
      toast(`Request submitted. ${channel.handle} is disconnected on ${stamp(updated.offboardsAt)}.`);
      void draw();
    } catch (error) {
      toast(error.message || 'That did not go through.', 'bad');
    }
  }

  async function cancel(channel) {
    const ok = await confirmDialog({
      title: `Keep ${channel.handle} connected?`,
      body: ['The scheduled disconnection is called off and nothing changes.'],
      confirmText: 'Call it off',
      cancelText: 'Leave it scheduled',
      tone: '',
    });
    if (!ok) return;
    try {
      await data.enterprise.cancelDisconnect(channel.refId);
      toast(`${channel.handle} stays connected.`);
      void draw();
    } catch (error) {
      toast(error.message || 'That did not go through.', 'bad');
    }
  }
});
