/**
 * What the assistant actually ran, for this business.
 *
 * An assistant nobody can audit is an assistant nobody can be held to. This is
 * the tenant-visible half of that: which model answered, how long it took, what
 * it cost in tokens, and which thread it was for. The prompt and the wire
 * capture stay behind their own endpoints.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, table, badge, time, loading, count, label } from '/shared/ui.js';

page({ portal: 'enterprise', title: 'Assistant activity', subtitle: 'Every model call made on your behalf.' }, async ({ host }) => {
  await loading(host, () => data.inbox.calls({}), (result) => {
    const failed = result.items.filter((c) => c.status === 'failed').length;
    mount(host, [
      failed ? card(null, null, el('div.note.bad', `${failed} call(s) failed. A failed call means the assistant stayed quiet, not that it guessed.`)) : null,
      card(null, null, table(
        [
          { head: 'Purpose', cell: (c) => label(c.purpose) },
          { head: 'Model', cell: (c) => el('span.mono', `${c.provider}/${c.model}`) },
          { head: 'State', cell: (c) => badge(c.status) },
          { head: 'Prompt', class: 'num', cell: (c) => count(c.promptTokens) },
          { head: 'Reply', class: 'num', cell: (c) => count(c.completionTokens) },
          { head: 'Took', class: 'num', cell: (c) => `${count(c.latencyMs)} ms` },
          { head: 'Thread', cell: (c) => (c.conversationRefId
              ? el('a', { href: `inbox.html?c=${c.conversationRefId}`, text: 'Open' }) : '—') },
          { head: 'When', cell: (c) => time(c.createdAt) },
        ],
        result.items,
        { empty: 'The assistant has not run yet.' },
      )),
    ]);
  });
});
