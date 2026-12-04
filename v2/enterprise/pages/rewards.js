/**
 * Rewards.
 *
 * A reward is an OBLIGATION, never money: we hold no funds and settle nothing.
 * The dashboard says "outstanding obligations" for that reason, and the screen
 * never shows a currency symbol.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, stat, table, badge, time, loading, note } from '/shared/ui.js';

page({ portal: 'enterprise', title: 'Rewards', subtitle: 'What you have promised, and to whom.' }, async ({ host }) => {
  await loading(host, async () => {
    const [dashboard, programs] = await Promise.all([data.rewards.dashboard(), data.rewards.programs({})]);
    return { dashboard, programs };
  }, ({ dashboard, programs }) => {
    mount(host, [
      el('div.grid.cols-3', [
        stat('Active programs', dashboard.activePrograms),
        stat('People enrolled', dashboard.beneficiaries),
        stat('Awarded this month', dashboard.awardedThisMonth),
      ]),
      note('warn', `${dashboard.outstandingObligations} benefits are promised and unclaimed. These are obligations you owe, not a balance we hold.`),
      card('Programs', null, table(
        [
          { head: 'Program', cell: (p) => p.name },
          { head: 'State', cell: (p) => badge(p.status) },
          { head: 'Trigger', cell: (p) => el('span.mono', p.triggerKey) },
          { head: 'Benefits', class: 'num', cell: (p) => String(p.benefitCount) },
          { head: 'Enrolled', class: 'num', cell: (p) => String(p.beneficiaryCount) },
          { head: 'Version', class: 'num', cell: (p) => `v${p.version}` },
          { head: 'Updated', cell: (p) => time(p.updatedAt) },
        ],
        programs.items,
        { empty: 'No programs yet.' },
      )),
    ]);
  });
});
