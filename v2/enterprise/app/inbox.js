/**
 * The inbox: a list, and a thread beside it.
 *
 * Three things here are the server's decisions, honoured rather than
 * re-derived:
 *   - `canReply` and `replyBlockedReason` — whether the platform will accept a
 *     reply at all. A box that takes text and then answers 409 is worse than a
 *     disabled one that says why.
 *   - `canModerateComments` — hide and delete exist only on our own media.
 *   - the assistant switches on the customer, not the thread.
 */
import { page, param } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, table, badge, time, stamp, label, loading, button, note, toast, select,
} from '/shared/ui.js';

page({ portal: 'enterprise', title: 'Inbox', subtitle: 'Everything being said to you.' }, async ({ host, me }) => {
  const filters = { status: null, kind: null, assignedToMe: false };
  let selected = param('c');

  const listHost = el('div');
  const threadHost = el('div');
  mount(host, el('div.grid', { style: 'grid-template-columns: minmax(0,1fr) minmax(0,1.2fr)' }, [listHost, threadHost]));

  const controls = el('div.row', { style: 'margin-bottom:12px' }, [
    select('status', [{ value: '', text: 'Any status' }, 'open', 'resolved'], ''),
    select('kind', [{ value: '', text: 'Any kind' }, { value: 'direct_message', text: 'Direct message' }, { value: 'comment_thread', text: 'Comment' }], ''),
    el('label', { style: 'display:flex;gap:6px;align-items:center;margin:0;white-space:nowrap' }, [
      el('input', { type: 'checkbox', style: 'width:auto' }), 'Mine only',
    ]),
  ]);
  controls.querySelector('[name=status]').onchange = (e) => { filters.status = e.target.value || null; void drawList(); };
  controls.querySelector('[name=kind]').onchange = (e) => { filters.kind = e.target.value || null; void drawList(); };
  controls.querySelector('input[type=checkbox]').onchange = (e) => { filters.assignedToMe = e.target.checked; void drawList(); };

  await drawList();
  if (selected) await drawThread(selected);

  async function drawList() {
    await loading(listHost, () => data.inbox.list(filters), (result) => {
      mount(listHost, card('Conversations', null, [
        controls,
        table(
          [
            { head: 'Who', cell: (c) => el('div', [
                el('div', { text: c.customer?.displayName || 'Unnamed', style: 'font-weight:550' }),
                el('div', { text: c.subject || '', style: 'color:var(--ink-faint);font-size:13px' }),
              ]) },
            { head: 'State', cell: (c) => el('div', [
                badge(c.status),
                c.customer?.assistant?.needsHuman ? badge('needs human', 'warn') : null,
                c.customer?.assistant?.paused ? badge('paused', 'warn') : null,
              ].filter(Boolean)) },
            { head: 'Unread', class: 'num', cell: (c) => (c.unreadCount ? String(c.unreadCount) : '—') },
            { head: 'Last', cell: (c) => time(c.lastMessageAt) },
          ],
          result.items,
          {
            empty: 'No conversations match.',
            onRow: (c) => { selected = c.refId; history.replaceState(null, '', `?c=${c.refId}`); void drawThread(c.refId); },
          },
        ),
        /* The cursor is the server's; the client never invents the next page. */
        result.pagination.hasMore
          ? button('Load more', async () => {
              const more = await data.inbox.list({ ...filters, cursor: result.pagination.nextCursor });
              result.items.push(...more.items);
              result.pagination = more.pagination;
              void drawList();
            }, 'quiet')
          : null,
      ]));
    });
  }

  async function drawThread(refId) {
    await loading(threadHost, async () => {
      const [thread, topics, goals] = await Promise.all([
        data.inbox.thread(refId), data.inbox.topics(refId), data.inbox.goals(refId),
      ]);
      return { thread, topics, goals };
    }, ({ thread, topics, goals }) => {
      const c = thread.conversation;
      const assistant = c.customer?.assistant;

      mount(threadHost, [
        card(
          c.customer?.displayName || 'Unnamed customer',
          `${label(c.conversationKind)} on ${label(c.platform)}`,
          [
            el('div.row', { style: 'flex-wrap:wrap;margin-bottom:12px' }, [
              badge(c.status),
              c.customer?.isVerified ? badge('verified', 'info') : null,
              c.customer?.followsUs ? badge('follows us', 'info') : null,
              c.assignedTo ? badge(`assigned: ${c.assignedTo.name || 'someone'}`, 'info') : badge('unassigned', 'warn'),
            ].filter(Boolean)),

            assistant?.needsHuman
              ? note('warn', `A person was asked for: ${assistant.needsHumanReason || 'no reason given'}` +
                  (assistant.settledSince ? ` — since then "${assistant.settledSince.subject}" was closed, worth checking.` : ''))
              : null,
            assistant?.paused ? note('warn', `The assistant is quiet here until ${stamp(assistant.resumesAt)}.`) : null,

            /* The mention's post: a tagged comment is meaningless without it. */
            c.mentionContext?.post
              ? note('good', `Mentioned under ${c.mentionContext.post.authorName || 'someone'}'s post: "${c.mentionContext.post.caption || 'no caption'}"` +
                  (c.mentionContext.post.permalink ? '' : ' — no link: the post is not ours, so the platform gives us none.'))
              : null,

            el('div', thread.messages.map((m) =>
              el('div', { style: `margin:10px 0;padding:10px 12px;border-radius:8px;background:${m.direction === 'outbound' ? 'var(--accent-soft)' : 'var(--bg)'}` }, [
                el('div', { style: 'font-size:12px;color:var(--ink-faint);display:flex;gap:8px' }, [
                  el('span', m.authorName || 'Unknown'),
                  time(m.sentAt),
                  m.deliveryStatus ? badge(m.deliveryStatus) : null,
                ].filter(Boolean)),
                el('div', m.body),
                ...(m.attachments || []).map((a) =>
                  el('div', { style: 'font-size:12px;color:var(--ink-soft);margin-top:6px' },
                    a.describedAs?.summary ? `[${a.kind}] ${a.describedAs.summary}` : `[${a.kind}]`)),
              ]))),

            replyBox(c),
          ],
        ),
        card('What the assistant understood', 'Topics it opened, and how they ended.',
          table(
            [
              { head: 'Subject', cell: (t) => t.subject },
              { head: 'Category', cell: (t) => label(t.category) },
              { head: 'State', cell: (t) => badge(t.status) },
              { head: 'Outcome', cell: (t) => label(t.outcome) },
              { head: 'Opened', cell: (t) => time(t.openedAt) },
            ],
            topics,
            { empty: 'Nothing recorded for this thread.' },
          )),
        goals.length
          ? card('What it was trying to do', null,
              table(
                [
                  { head: 'Goal', cell: (g) => g.label },
                  { head: 'State', cell: (g) => badge(g.status === 'satisfied' ? 'done' : 'pending') },
                  { head: 'Evidence', cell: (g) => g.evidence || '—' },
                ],
                goals,
              ))
          : null,
      ]);
    });

    function replyBox(c) {
      if (!c.canReply) {
        return note('warn', `You cannot reply here — ${label(c.replyBlockedReason) || 'the platform will not accept it'}.`);
      }
      const box = el('textarea', { rows: 3, placeholder: 'Write a reply…' });
      return el('div', [
        box,
        el('div.row', { style: 'margin-top:8px' }, [
          button('Send', async () => {
            try {
              await data.inbox.reply(c.refId, { body: box.value.trim() });
              toast('Sent.');
              void drawThread(c.refId);
              void drawList();
            } catch (err) {
              toast(err.message, 'bad');
            }
          }),
          button(c.status === 'open' ? 'Mark resolved' : 'Reopen', async () => {
            await data.inbox.setStatus(c.refId, c.status === 'open' ? 'resolved' : 'open');
            void drawThread(c.refId);
            void drawList();
          }, 'quiet'),
          c.canModerateComments ? button('Hide comment', () => toast('Not wired in the prototype.', 'warn'), 'quiet') : null,
        ].filter(Boolean)),
      ]);
    }
  }
});
