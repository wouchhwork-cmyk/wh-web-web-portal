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
  confirmDialog, explain, stampFull, blockWhen,
} from '/shared/ui.js';

/*
 * ───────────────────────────────────────────────────────────────────────
 * WHAT SOMEBODY WITHOUT THE PERMISSION IS TOLD, written once.
 *
 * Said in two places — on the blocked Connect button and under the table —
 * because they are two different questions ("why will this not press?" and
 * "why has this list no actions?") with one answer, and two hand-written
 * copies of one answer is two chances to drift.
 *
 * It names the permission the way the Permissions screen names it, so
 * somebody can repeat the sentence to an owner and the owner can find the
 * tick box without a translation step.
 */
const NEEDS_PERMISSION = 'Connecting and disconnecting accounts needs the '
  + 'connected-accounts permission. An owner can give it to you on the Team screen.';

/*
 * ───────────────────────────────────────────────────────────────────────
 * ONE SENTENCE FOR THE FLOW NOBODY HAS WIRED YET, written once.
 *
 * It was three copies of the same string on this screen, which is three
 * chances for them to drift into saying slightly different things about the
 * same missing step.
 */
const OAUTH_PENDING = 'Starts the Meta OAuth flow — not wired in the prototype.';

/** Whole days left on a permission. Negative once it has lapsed. */
function daysLeft(at) {
  return Math.ceil((new Date(at) - Date.now()) / 86400000);
}

/** "a", "a and b", "a, b and c" — handles are read, not counted. */
function andList(words) {
  if (words.length <= 1) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

page({ portal: 'enterprise', title: 'Connected accounts', subtitle: 'The accounts people reach you on.' }, async ({ host, me }) => {
  const canManage = me.permissions.includes('connections.manage');
  const warnDays = CONFIG.channelExpiryWarningDays;

  /*
   * A CHANNEL ON ITS WAY OUT IS NOT ONE TO RENEW. It was in the expiring
   * count, so a business that had asked to disconnect an account was warned
   * that the account it is deliberately losing is about to lapse.
   *
   * A PAUSED ONE IS. Pausing stops us pulling and replying; it does nothing
   * to `tokenExpiresAt`, which belongs to Meta. A business that paused an
   * account for a fortnight and came back to find the permission gone would
   * have been told nothing, by the one screen whose job it is to tell them.
   */
  const live = (c) => c.status === 'connected' || c.status === 'paused';
  const expiringSoon = (c) => live(c)
    && !c.offboardsAt
    && c.tokenExpiresAt
    && daysLeft(c.tokenExpiresAt) <= warnDays;
  await draw();

  async function draw() {
    await loading(host, async () => {
      const [channels, providers] = await Promise.all([data.enterprise.channels(), data.enterprise.providers()]);
      return { channels, providers };
    }, ({ channels, providers }) => {
      const expiring = channels.filter(expiringSoon);
      const leaving = channels.filter((c) => c.offboardsAt);

      mount(host, [
        expiring.length ? expiringNote(expiring) : null,

        /* The pending disconnect is called out above the table as well as in
         * it: somebody who asked for it yesterday is not necessarily the
         * person looking at this screen today. */
        leaving.length ? note('warn', `${leaving.length === 1 ? 'An account is' : `${leaving.length} accounts are`} scheduled to be disconnected. Until then everything still works, and the request can be called off.`) : null,

        card('Connected', null, [
          table(
            [
              { head: 'Account', cell: (c) => c.handle },
              { head: 'Platform', cell: (c) => badge(c.platform) },
              { head: 'State', class: 'tight', cell: (c) => stateCell(c) },
              /*
               * TIME LEFT, NOT A TIMESTAMP. This printed
               * "15/01/2027, 03:24:47" — seconds of precision on something
               * nobody can act on to the second, and it made the reader do
               * the subtraction that is the entire point of the column. The
               * exact moment stays on hover, where precision belongs.
               */
              { head: 'Permission expires', cell: (c) => (c.tokenExpiresAt ? expiryCell(c.tokenExpiresAt) : '—') },
              { head: 'Connected', cell: (c) => time(c.connectedAt) },
              /*
               * NO COLUMN AT ALL RATHER THAN A COLUMN OF DASHES.
               *
               * A reader without the permission used to get an unlabelled
               * sixth column holding one em dash per row — a thing that
               * looks like missing data on a screen whose whole subject is
               * whether something is working. The honest shapes are a
               * column of actions or no column, and the sentence underneath
               * says which of the two this is and what to ask for.
               */
              /*
               * `tight` SO THE COLUMN TAKES ITS CONTENT AND NOTHING MORE.
               * The rule is `td.tight` in display.css, whose comment names
               * this exact bug — and it had thirteen call sites in the staff
               * console and none in this half of the product, so every
               * unlabelled action column here was taking an equal share of
               * the table and squeezing the columns people actually read.
               */
              canManage ? { head: '', class: 'tight', cell: (c) => actionCell(c) } : null,
            ].filter(Boolean),
            channels,
            { empty: 'No accounts connected yet.' },
          ),
          canManage ? null : note('info', NEEDS_PERMISSION),
        ].filter(Boolean)),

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
          /*
           * THE ROW IS AS WIDE AS THE THING IT IS ABOUT, NOT AS WIDE AS THE
           * PAGE.
           *
           * One provider, two words of it, and a button a metre away at the
           * right edge of a 1,090px row: the eye has to travel the width of
           * the screen to connect "Meta" to the control that connects Meta,
           * and on the way it passes nothing. `--field-prose-w` is the
           * token that already means "as wide as one thing you read and act
           * on gets" — the same cap the write-into-it fields use — so this
           * is the existing decision applied rather than a new number.
           */
          el('ul.providers', { style: 'max-width: var(--field-prose-w)' },
            providers.map((p) => el('li.provider', [
              el('div.provider-mark', icon('plug', { size: 18 })),
              el('div', [
                el('div.provider-n', p.name),
                el('div.provider-p', p.platforms.map(label).join(', ')),
              ]),
              el('div.spacer'),
              /*
               * BLOCKED, NOT ABSENT, and not disabled either (I0.11).
               *
               * The hint that used to stand here instead of the button said
               * the same words, but it said them where a button belongs, so
               * the row read as one that had never had an action. Keeping
               * the control and letting it answer for itself is the whole
               * point of `blockWhen`: it stays in the tab order, it still
               * hovers, and pressing it says what to ask an owner for.
               */
              blockWhen(
                button('Connect', () => toast(OAUTH_PENDING, 'warn'), 'quiet'),
                canManage ? null : NEEDS_PERMISSION,
              ),
            ]))),
        ),
      ]);
    });
  }

  /*
   * ──────────────────────────────────────────────────────────────────────
   * A WARNING WITH NOTHING TO DO ABOUT IT.
   *
   * “An account's permission expires within a fortnight. When that lapses,
   * messages stop arriving and nothing else says so.” — true, frightening,
   * and the screen then offered exactly one button on the row it was about:
   * Disconnect. The only way to renew was to disconnect the account and
   * connect it again, which is the opposite of what the sentence is asking
   * for and costs the business its channel for a day on the way.
   *
   * So: Renew sits on the row, in front of Disconnect, and only while there
   * is something to renew. And the banner names the accounts and says when
   * the soonest of them goes, because “an account” is not something anybody
   * can act on when two are connected.
   * ──────────────────────────────────────────────────────────────────────
   */
  function expiringNote(expiring) {
    const soonest = expiring
      .map((c) => daysLeft(c.tokenExpiresAt))
      .reduce((a, b) => Math.min(a, b));
    const when = soonest <= 0 ? 'has lapsed'
      : soonest === 1 ? 'goes tomorrow'
        : `goes in ${soonest} days`;
    const names = andList(expiring.map((c) => c.handle));
    const head = expiring.length === 1
      ? `The permission on ${names} ${when}.`
      : `Permissions on ${names} are running out — the first ${when}.`;
    return note('warn', `${head} When ${expiring.length === 1 ? 'it' : 'one'} lapses, `
      + `messages stop arriving and nothing else says so. ${canManage
        ? 'Renew it from the list below — nothing is disconnected and nothing is lost.'
        : 'Renewing needs the connected-accounts permission.'}`);
  }

  /* A channel on its way out is still connected, and the screen has to say
   * both things at once — "Disconnecting" alone reads as already broken. */
  function stateCell(channel) {
    if (channel.offboardsAt) {
      return el('div', [
        badge('disconnecting', 'warn'),
        el('div.statewhy', `Works until ${stamp(channel.offboardsAt)}`),
      ]);
    }
    /*
     * PAUSED IS NOT BROKEN, AND THE WORD ALONE DOES NOT SAY WHICH.
     *
     * "Paused" beside an account that people are still messaging reads as
     * "something is wrong here" unless the row says what is actually
     * happening — which is that nothing is lost, it is just not being
     * fetched. One line, under the badge, in the same slot the disconnect
     * countdown uses.
     */
    if (channel.status === 'paused') {
      return el('div', [
        badge('paused', 'warn'),
        el('div.statewhy', 'Nothing is being fetched or sent. Nothing is lost.'),
      ]);
    }
    return badge(channel.status);
  }

  /*
   * ──────────────────────────────────────────────────────────────────────
   * THE REVERSIBLE SIBLING, AND WHY A ROW NEEDS ONE.
   *
   * Every irreversible act in the product is supposed to stand beside a
   * reversible one that reaches the same goal — the watch list has done it
   * right from the start (`watching -pause-> paused -resume-> watching`).
   * This row shipped the irreversible half alone: Disconnect surrenders the
   * Meta permission, and getting it back means somebody with the Instagram
   * login going through OAuth again, which is not a path this portal can
   * offer. So the only way to stop a channel was the way that cannot be
   * undone from here.
   *
   * Pause is the same goal reached a way back: we stop pulling and replying,
   * the permission stays valid, Resume is one press. It is a real state in
   * the data layer (`pauseChannel`/`resumeChannel`), not a local flag — the
   * one thing a business must be able to trust about this screen is that
   * what it says about a channel is what the channel is doing.
   *
   * ORDER: Pause before Disconnect, and both quiet. Weight is a
   * recommendation and we are not recommending either; what the order says
   * is that the reversible one is the one to reach for first.
   * ──────────────────────────────────────────────────────────────────────
   */
  function actionCell(channel) {
    if (channel.offboardsAt) return button('Call it off', () => cancel(channel), 'quiet');
    /*
     * RESUME IS THE SOLID ONE. A paused channel is a channel somebody
     * stopped on purpose and means to start again; it is the only row state
     * where this screen has a recommendation to make.
     */
    if (channel.status === 'paused') {
      return el('div.row.tight', [
        el('button', { type: 'button', text: 'Resume', onclick: () => resume(channel) }),
        button('Disconnect', () => requestDisconnect(channel), 'quiet'),
      ]);
    }
    if (channel.status !== 'connected') {
      return button('Reconnect', () => toast(OAUTH_PENDING, 'warn'), 'quiet');
    }
    /*
     * RENEW FIRST, and it is the solid one of the two. Weight is a
     * recommendation, and on a row whose permission runs out in ten days
     * this is the thing we are recommending — the same argument that made
     * Disconnect quiet, pointing the other way.
     */
    if (expiringSoon(channel)) {
      return el('div.row.tight', [
        el('button', {
          type: 'button',
          text: 'Renew permission',
          onclick: () => toast(OAUTH_PENDING, 'warn'),
        }),
        button('Pause', () => pause(channel), 'quiet'),
        button('Disconnect', () => requestDisconnect(channel), 'quiet'),
      ]);
    }
    /*
     * QUIET, NOT DANGER-RED. It was the loudest thing on the page: a solid
     * red primary button for the one action nobody comes here to perform,
     * sitting beside the account it would cut off. Weight on a control is a
     * recommendation, and we were recommending it. The confirm dialog below
     * is where the gravity belongs.
     */
    return el('div.row.tight', [
      button('Pause', () => pause(channel), 'quiet'),
      button('Disconnect', () => requestDisconnect(channel), 'quiet'),
    ]);
  }

  /**
   * How long a permission has left, with the exact moment on hover.
   *
   * Tone carries the urgency, and the word carries it too — a column read by
   * colour alone is a column some people cannot read.
   */
  function expiryCell(at) {
    const days = daysLeft(at);
    if (days <= 0) return explain(el('span.expiry.bad', { text: 'Lapsed' }), `It lapsed ${stampFull(at)}.`);
    const text = days === 1 ? 'Tomorrow' : `In ${days} days`;
    /* `.expiry` and not a bare `.warn`: the tone words are modifiers on a
     * dozen components here (a bar segment, a trail dot, a notice rail) and
     * a global `.warn { color }` would tint all of them. */
    return explain(el(`span.expiry${days <= warnDays ? '.warn' : ''}`, { text }), `It lapses ${stampFull(at)}.`);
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

  /*
   * PAUSE ASKS, AND RESUME DOES NOT.
   *
   * Pausing is reversible in one press, so a dialog would be the kind of
   * confirmation that stops being read — but the consequence lands on people
   * who did not choose it, and silently: somebody messages the account and
   * nothing comes back and nothing anywhere says why. So the dialog's job is
   * not "are you sure", it is to say what goes quiet. Resuming takes nothing
   * away from anybody and asks nothing.
   */
  async function pause(channel) {
    const ok = await confirmDialog({
      title: `Pause ${channel.handle}?`,
      body: [
        'Messages and comments stop being fetched, and nothing can be sent from here, until somebody resumes it.',
        'Nothing is lost: everything already here stays, and what arrives while it is paused is waiting when it comes back.',
        'The permission is not given up, so this is not a reconnection — but it does still run out on its own clock, and this screen keeps warning about that.',
      ],
      confirmText: 'Pause it',
      cancelText: 'Leave it running',
      tone: '',
    });
    if (!ok) return;
    try {
      await data.enterprise.pauseChannel(channel.refId);
      toast(`${channel.handle} is paused. Nothing is being fetched or sent.`);
      void draw();
    } catch (error) {
      toast(error.message || 'That did not go through.', 'bad');
    }
  }

  async function resume(channel) {
    try {
      await data.enterprise.resumeChannel(channel.refId);
      toast(`${channel.handle} is running again.`);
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
