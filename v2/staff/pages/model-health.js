import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { mount, card, table, badge, time, loading, count, el } from '/shared/ui.js';

page({ portal: 'staff', title: 'Model health', subtitle: 'What the providers are actually doing.' }, async ({ host }) => {
  await loading(host, () => data.platform.modelHealth(), (rows) => {
    mount(host, card(null, 'A failed call means an assistant stayed quiet. It never means it guessed.', table(
      [
        { head: 'Model', cell: (r) => el('span.mono', `${r.provider}/${r.model}`) },
        { head: 'Calls (1h)', class: 'num', cell: (r) => count(r.callsLastHour) },
        { head: 'Failures', class: 'num', cell: (r) => count(r.failures) },
        { head: 'p50', class: 'num', cell: (r) => (r.p50Ms === null ? '—' : `${count(r.p50Ms)} ms`) },
        { head: 'p95', class: 'num', cell: (r) => (r.p95Ms === null ? '—' : `${count(r.p95Ms)} ms`) },
        { head: 'State', cell: (r) => badge(r.failures > 0 ? 'degraded' : r.callsLastHour === 0 ? 'idle' : 'healthy', r.failures > 0 ? 'warn' : undefined) },
        { head: 'Last failure', cell: (r) => time(r.lastFailureAt) },
      ],
      rows,
    )));
  });
});
