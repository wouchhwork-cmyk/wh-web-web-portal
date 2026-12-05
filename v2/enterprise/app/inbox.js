/**
 * The inbox — lanes on the left, one thread on the right.
 *
 * THIS IS THE BOTTOM OF THE PRODUCT, NOT THE TOP. You are meant to arrive
 * here from a finding on Today or a signal, already knowing why this thread
 * matters. The screen is built so that is possible: every lane, sort and
 * filter is in the URL, so a brief line can hand you a pre-made view rather
 * than a list and an instruction.
 *
 * THE LIST IS A SAMPLE AND THE HEADER SAYS SO. A lane holding 61 complaints
 * shows the ones worth looking at and prints 61. Pretending the sample is
 * the whole is how somebody closes a lane believing they have cleared it.
 *
 * SORTED BY REACH, NOT TIME, BY DEFAULT. Time is what you sort by when you
 * can read everything; when you can read a sample, time is the worst sort
 * available, because it buries the 2.1M account under forty people saying
 * good morning. Newest and longest-waiting are both one click away.
 *
 * Three things here are the server's decisions, honoured rather than
 * re-derived:
 *   - `canReply` and `replyBlockedReason` — whether the platform will accept
 *     a reply at all. A box that takes text and then answers 409 is worse
 *     than a disabled one that says why.
 *   - `canModerateComments` — hide and delete exist only on our own media.
 *   - the assistant switches on the customer, not the thread.
 */
import { page, param } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, table, badge, time, stamp, label, loading, button, note, toast, select,
  compact, count, avatar, confirmDialog,
} from '/shared/ui.js';

const SORTS = [
  { value: 'reach', text: 'Furthest reach first' },
  { value: 'waiting', text: 'Waiting longest first' },
  { value: 'newest', text: 'Newest first' },
];

const MOOD_TONE = { happy: 'good', unhappy: 'bad', neutral: 'flat', unclear: 'unknown' };
const MOOD_LABEL = { happy: 'Happy', unhappy: 'Unhappy', neutral: 'Neutral', unclear: 'Could not tell' };

page({ portal: 'enterprise', title: 'Inbox', subtitle: 'Everything said to you, ordered by what it costs to miss.' },
  async ({ host, me }) => {
    const canAssign = me.permissions.includes('conversations.assign');

    const view = {
      lane: param('lane') || 'needs_you',
      sort: param('sort') || 'reach',
      mood: param('mood') || null,
      unansweredOnly: param('unanswered') === 'true',
    };
    let selected = param('c');
    /* Held across redraws so a tick survives a sort change — otherwise
     * choosing twelve threads and then reordering them loses all twelve. */
    const picked = new Set();

    const laneHost = el('div');
    const listHost = el('div');
    const threadHost = el('div');

    mount(host, [laneHost, el('div.grid.inboxgrid', [listHost, threadHost])]);

    await drawLanes();
    await drawList();
    if (selected) await drawThread(selected);

    /* --- the lane strip --------------------------------------------------- */

    async function drawLanes() {
      const lanes = await data.inbox.lanes();
      mount(laneHost, el('div.lanetabs', lanes.map((lane) => {
        const here = lane.key === view.lane;
        const tab = el(`button.lanetab${here ? '.on' : ''}${lane.tone ? '.' + lane.tone : ''}`, {
          type: 'button',
          'aria-current': here ? 'true' : null,
          title: lane.line || '',
        }, [
          el('span.lanetab-name', lane.name),
          el('span.lanetab-n', count(lane.count)),
        ]);
        tab.onclick = () => {
          view.lane = lane.key;
          picked.clear();
          push();
          void drawLanes();
          void drawList();
        };
        return tab;
      })));
    }

    /* --- the list --------------------------------------------------------- */

    async function drawList() {
      await loading(listHost, () => data.inbox.list(view), (result) => {
        const lane = LANE_COPY[view.lane] || LANE_COPY.all;
        const showing = result.items.length;

        mount(listHost, card(null, null, [
          el('div.listhead', [
            el('div', [el('h2', lane.name), el('p.hint', lane.line)]),
            el('div.listhead-n', [
              el('strong', count(result.total)),
              el('span', `in seven days · showing ${showing}`),
            ]),
          ]),

          /*
           * REACH AT STAKE, PER LANE. The same argument as the first screen,
           * made again where somebody is deciding what to do next.
           */
          result.reachAtStake > 0
            ? note('warn', `${compact(result.reachAtStake)} followers are waiting on a reply in this lane.`)
            : null,

          el('div.row.listcontrols', [sortControl(), moodControl(), unansweredControl()]),

          showing === 0
            ? el('p.empty', 'Nothing here matches.')
            : el('ul.threadlist', result.items.map(threadRow)),

          canAssign && showing > 0 ? bulkBar() : null,

          result.pagination.hasMore
            ? button('Show more of this lane', async () => {
                const more = await data.inbox.list({ ...view, cursor: result.pagination.nextCursor });
                result.items.push(...more.items);
                result.pagination = more.pagination;
                redrawRows(result);
              }, 'quiet')
            : null,
        ].filter(Boolean)));
      });
    }

    /* Only the rows, so "show more" does not reset the controls or lose a
     * half-made selection. */
    function redrawRows(result) {
      const list = listHost.querySelector('.threadlist');
      if (!list) return void drawList();
      mount(list, result.items.map(threadRow));
    }

    /**
     * One thread.
     *
     * The row leads with WHO and HOW FAR THEY CARRY, then what the model made
     * of it in its own words. "Delivery and tracking · third time this year"
     * is read; "complaint" is counted.
     */
    function threadRow(c) {
      const customer = c.customer || {};
      const row = el(`li.thread${selected === c.refId ? '.on' : ''}`, [
        canAssign ? tick(c) : null,
        avatar(customer.handle, customer.displayName),
        el('div.thread-main', [
          el('div.thread-who', [
            el('strong', customer.handle || customer.displayName || 'Unnamed'),
            customer.isVerified ? badge('verified', 'info') : null,
            customer.standing === 'champion' ? badge('champion', 'good') : null,
            customer.standing === 'critic' ? badge('critic', 'warn') : null,
            customer.standing === 'hostile' ? badge('hostile', 'bad') : null,
          ].filter(Boolean)),
          el('p.thread-what', c.topic?.subject || c.subject || '—'),
          el('div.thread-meta', [
            c.reading?.mood
              ? el('span.moodchip', [
                  el(`span.meter-dot.${MOOD_TONE[c.reading.mood] || 'unknown'}`),
                  MOOD_LABEL[c.reading.mood] || c.reading.mood,
                ])
              : null,
            c.reading?.trajectory === 'escalating' ? badge('escalating', 'bad') : null,
            el('span.hint', label(c.conversationKind)),
            c.assignedTo
              ? el('span.hint', `→ ${c.assignedTo.name}`)
              : el('span.hint.unassigned', 'nobody'),
          ].filter(Boolean)),
        ]),
        el('div.thread-right', [
          el('span.thread-reach', compact(customer.followerCount)),
          el('span.hint', 'followers'),
          c.waitingSince ? el('span.thread-wait', waited(c.waitingSince)) : el('span.hint', time(c.lastMessageAt)),
        ]),
      ].filter(Boolean));

      row.onclick = (event) => {
        if (event.target.closest('input[type=checkbox]')) return;
        selected = c.refId;
        push();
        void drawList();
        void drawThread(c.refId);
      };
      return row;
    }

    function tick(c) {
      const box = el('input', {
        type: 'checkbox',
        style: 'width:auto',
        checked: picked.has(c.refId),
        'aria-label': `Select ${c.customer?.handle || c.refId}`,
      });
      box.onchange = () => {
        if (box.checked) picked.add(c.refId); else picked.delete(c.refId);
        const bar = listHost.querySelector('.bulkbar');
        if (bar) mount(bar, bulkContents());
      };
      return box;
    }

    /**
     * BULK ASSIGN — the point of grouping is that you can act on the group.
     *
     * Sixty-one delivery complaints are one problem. Making somebody click
     * sixty-one times to hand that problem to one person charges them for our
     * categorisation instead of paying them with it.
     */
    function bulkBar() {
      const bar = el('div.bulkbar');
      mount(bar, bulkContents());
      return bar;
    }

    function bulkContents() {
      if (picked.size === 0) {
        return el('span.hint', 'Tick a few to hand them to somebody in one go.');
      }
      const who = select('who', [{ value: '', text: 'Hand them to…' }], '');
      void data.team.employees({}).then((people) => {
        for (const person of people.items.filter((p) => p.status === 'active')) {
          who.append(el('option', { value: person.refId, text: person.name }));
        }
      });

      return [
        el('strong', `${picked.size} selected`),
        who,
        button('Assign', async () => {
          if (!who.value) {
            toast('Pick somebody first.', 'warn');
            return;
          }
          const refIds = [...picked];
          const ok = await confirmDialog({
            title: `Hand ${refIds.length} ${refIds.length === 1 ? 'thread' : 'threads'} over?`,
            body: ['They move into that person’s queue now. Nothing is sent to the customer.'],
            confirmText: 'Assign them',
            cancelText: 'Not yet',
            tone: '',
          });
          if (!ok) return;
          try {
            const result = await data.inbox.assignMany(refIds, who.value);
            toast(`${result.assigned} handed to ${result.to}.`);
            picked.clear();
            void drawList();
          } catch (error) {
            toast(error.message || 'That did not go through.', 'bad');
          }
        }),
        button('Clear', () => { picked.clear(); void drawList(); }, 'quiet'),
      ];
    }

    function sortControl() {
      const node = select('sort', SORTS, view.sort);
      node.onchange = () => { view.sort = node.value; push(); void drawList(); };
      return node;
    }

    function moodControl() {
      const node = select('mood', [
        { value: '', text: 'Any mood' },
        { value: 'unhappy', text: 'Unhappy' },
        { value: 'neutral', text: 'Neutral' },
        { value: 'happy', text: 'Happy' },
        { value: 'unclear', text: 'Could not tell' },
      ], view.mood || '');
      node.onchange = () => { view.mood = node.value || null; push(); void drawList(); };
      return node;
    }

    function unansweredControl() {
      const box = el('input', { type: 'checkbox', style: 'width:auto', checked: view.unansweredOnly });
      box.onchange = () => { view.unansweredOnly = box.checked; push(); void drawList(); };
      return el('label', { style: 'display:flex;gap:6px;align-items:center;margin:0;white-space:nowrap' },
        [box, 'Waiting only']);
    }

    /* The view lives in the URL so it can be linked to from a brief line, and
     * so the back button means what somebody expects it to mean. */
    function push() {
      const url = new URL(location.href);
      url.search = '';
      url.searchParams.set('lane', view.lane);
      url.searchParams.set('sort', view.sort);
      if (view.mood) url.searchParams.set('mood', view.mood);
      if (view.unansweredOnly) url.searchParams.set('unanswered', 'true');
      if (selected) url.searchParams.set('c', selected);
      history.replaceState(null, '', url);
    }

    /* --- the thread ------------------------------------------------------- */

    async function drawThread(refId) {
      await loading(threadHost, async () => {
        const [thread, topics, goals] = await Promise.all([
          data.inbox.thread(refId), data.inbox.topics(refId), data.inbox.goals(refId),
        ]);
        return { thread, topics, goals };
      }, ({ thread, topics, goals }) => {
        const c = thread.conversation;
        const customer = c.customer || {};
        const assistant = customer.assistant;

        mount(threadHost, [
          card(
            customer.handle || customer.displayName || 'Unnamed customer',
            `${label(c.conversationKind)} on ${label(c.platform)}`,
            [
              el('div.row', { style: 'flex-wrap:wrap;margin-bottom:12px' }, [
                badge(c.status),
                customer.followerCount ? badge(`${compact(customer.followerCount)} followers`, 'info') : null,
                customer.isVerified ? badge('verified', 'info') : null,
                customer.followsUs ? badge('follows us', 'info') : null,
                c.assignedTo ? badge(`assigned: ${c.assignedTo.name || 'someone'}`, 'info') : badge('unassigned', 'warn'),
                customer.refId && String(customer.refId).startsWith('cus-01')
                  ? el('a.btn-link', { href: `/app/person.html?p=${customer.refId}` }, 'Their history →')
                  : null,
              ].filter(Boolean)),

              assistant?.needsHuman
                ? note('warn', `A person was asked for: ${assistant.needsHumanReason || 'no reason given'}`
                    + (assistant.settledSince ? ` — since then "${assistant.settledSince.subject}" was closed, worth checking.` : ''))
                : null,
              assistant?.paused ? note('warn', `The assistant is quiet here until ${stamp(assistant.resumesAt)}.`) : null,

              c.mentionContext?.post
                ? note('good', `Mentioned under ${c.mentionContext.post.authorName || 'someone'}'s post: "${c.mentionContext.post.caption || 'no caption'}"`
                    + (c.mentionContext.post.permalink ? '' : ' — no link: the post is not ours, so the platform gives us none.'))
                : null,
              c.mentionContext?.note ? note('info', c.mentionContext.note) : null,

              el('div', thread.messages.map(messageBubble)),

              replyBox(c),
            ].filter(Boolean),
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
        ].filter(Boolean));
      });

      /**
       * A message, or the offer of one.
       *
       * ABUSE IS WITHHELD UNTIL ASKED FOR. Somebody opened the abuse lane, so
       * they chose to deal with it; they did not choose to have it in front
       * of their eyes while they scroll past it. One click reveals it, and
       * the click is the consent. The moderator keeps the decision rather
       * than the product making it for them in either direction.
       */
      function messageBubble(m) {
        return el('div', { style: `margin:10px 0;padding:10px 12px;border-radius:8px;background:${m.direction === 'outbound' ? 'var(--accent-soft)' : 'var(--bg)'}` }, [
          el('div', { style: 'font-size:12px;color:var(--ink-faint);display:flex;gap:8px' }, [
            el('span', m.authorName || 'Unknown'),
            time(m.sentAt),
            m.deliveryStatus ? badge(m.deliveryStatus) : null,
          ].filter(Boolean)),
          m.withheld ? withheldBody(m) : el('div', m.body),
          ...(m.attachments || []).map((a) =>
            el('div', { style: 'font-size:12px;color:var(--ink-soft);margin-top:6px' },
              a.describedAs?.summary ? `[${a.kind}] ${a.describedAs.summary}` : `[${a.kind}]`)),
        ]);
      }

      function withheldBody(m) {
        const slot = el('div.withheld');
        const reveal = button(`Show it (${m.withheld})`, () => {
          mount(slot, el('div', m.body ?? 'The platform no longer returns the text of this message.'));
        }, 'quiet');
        mount(slot, [el('span.hint', 'Held back until you ask for it. '), reveal]);
        return slot;
      }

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

/* Lane copy, so the list header says what the tab's tooltip did. */
const LANE_COPY = {
  needs_you: { name: 'Needs you', line: 'The assistant stopped and asked for a person.' },
  opportunities: { name: 'Opportunities', line: 'Collaborations, press and anything that reads like money.' },
  complaints: { name: 'Complaints', line: 'Something went wrong for them. Grouped so you fix it once.' },
  abuse: { name: 'Abuse', line: 'Kept apart on purpose. Nothing here shows up in any other lane.' },
  praise: { name: 'Praise', line: 'People saying good things, in their own words.' },
  all: { name: 'Everything', line: 'Everything except abuse, which stays behind its own door.' },
};

/** "31h waiting". Hours up to two days, then days — nobody counts past 48. */
function waited(since) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(since)) / 60000));
  if (minutes < 60) return `${minutes}m waiting`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h waiting`;
  return `${Math.round(hours / 24)}d waiting`;
}
