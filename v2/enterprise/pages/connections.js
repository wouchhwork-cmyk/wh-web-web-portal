/**
 * Connected channels.
 *
 * A token's expiry is shown because an expired one is silent: messages simply
 * stop arriving, and nothing on any other screen says why.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, table, badge, time, stamp, loading, button, toast, note, label } from '/shared/ui.js';

page({ portal: 'enterprise', title: 'Channels', subtitle: 'Where your conversations come from.' }, async ({ host, me }) => {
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
      mount(host, [
        expiring.length ? note('warn', `${expiring.length} channel token expires within a fortnight. When it lapses, messages stop arriving and nothing else says so.`) : null,
        card('Connected', null, [
          table(
            [
              { head: 'Channel', cell: (c) => c.handle },
              { head: 'Platform', cell: (c) => badge(c.platform) },
              { head: 'State', cell: (c) => badge(c.status) },
              { head: 'Permissions', cell: (c) => (c.scopes.length ? el('span.mono', { text: c.scopes.join(', '), style: 'font-size:12px' }) : '—') },
              { head: 'Token expires', cell: (c) => (c.tokenExpiresAt ? el('span', { text: stamp(c.tokenExpiresAt) }) : '—') },
              { head: 'Connected', cell: (c) => time(c.connectedAt) },
              {
                head: '',
                cell: (c) => (!canManage ? '—' : c.status === 'connected'
                  ? button('Disconnect', async () => { await data.enterprise.disconnect(c.refId); toast('Disconnected.'); void draw(); }, 'danger')
                  : button('Reconnect', () => toast('Starts the Meta OAuth flow — not wired in the prototype.', 'warn'), 'quiet')),
              },
            ],
            channels,
            { empty: 'Nothing connected yet.' },
          ),
        ]),
        card('Available', null, el('div', providers.map((p) =>
          el('p', [el('strong', p.name), ' — ', p.platforms.map(label).join(', '),
            canManage ? ' ' : null,
            canManage ? button('Connect', () => toast('Starts the Meta OAuth flow — not wired in the prototype.', 'warn'), 'quiet') : null,
          ].filter(Boolean))))),
      ]);
    });
  }
});
