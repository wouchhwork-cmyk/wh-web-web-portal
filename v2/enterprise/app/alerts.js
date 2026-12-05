/**
 * Alerts and saved replies — the two things that make the rest of this
 * portal work when nobody is looking at it.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * ALERTS ARE THE CORRECTION TO THE WHOLE DASHBOARD GENRE.
 *
 * A product you have to REMEMBER to open is a product you stop opening, and
 * the write-ups on this category are unanimous that this is how listening
 * tools die: the reports "sit in executive inboxes unused". Everything else
 * here is a screen you visit. This is the part that comes and finds you.
 *
 * The customer's own words for what they wanted were "you've been tagged N
 * times in the last two days" — which is a SENTENCE THAT ARRIVES, not a chart
 * you go and look at. So every rule is written as that sentence, in full, in
 * plain words, rather than as a row of dropdowns reading
 * [metric][operator][value]. A rule you can read aloud is a rule somebody
 * will notice is wrong.
 *
 * Quiet hours exist because the fastest way to get alerting switched off
 * entirely is to send one at 3am that nobody could have acted on — and the
 * two rules that ignore quiet hours say so on their face, because a silent
 * exception is worse than no exception.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * SAVED REPLIES ARE THE CHEAPEST FIX FOR THE BIGGEST FINDING IN THE PORTAL.
 *
 * Price, shipping, hours, allergens: 608 asks this week, every one of them a
 * fact somebody already knows and nobody wrote down. That is not a staffing
 * problem, it is a twenty-minute problem, and this is where the twenty
 * minutes goes. `usedCount` is on every row so dead phrasings get deleted
 * rather than accumulating until the list is too long to scan, which is
 * exactly how these libraries die everywhere else.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, loading, badge, button, note, time, count, label,
  form, field, input, toast, confirmDialog, table,
} from '/shared/ui.js';

page(
  { portal: 'enterprise', title: 'Alerts and replies', subtitle: 'What comes and finds you, and what you say back.' },
  async ({ host, me }) => {
    const canEdit = me.permissions.includes('conversations.view');
    const alertHost = el('div');
    const replyHost = el('div');
    mount(host, [alertHost, replyHost]);
    await Promise.all([drawAlerts(), drawReplies()]);

    /* ---- alerts ---------------------------------------------------------- */
    async function drawAlerts() {
      await loading(alertHost, () => data.alerts.list(), ({ items, channels, quiet }) => {
        mount(alertHost, [
          card('Tell me when…',
            'Each one is a sentence. If you cannot read it aloud and tell whether it is right, it is written wrong.',
            el('div', [
              el('ul.rules', items.map((rule) => ruleRow(rule, canEdit))),
              el('p.hint', { style: 'margin:14px 0 0' },
                `Quiet hours are ${quiet.from} to ${quiet.to}, ${quiet.timezone.replace('_', ' ')}. `
                + 'Two rules ignore them on purpose and say so — there is no second chance on a reply window, '
                + 'and abuse at 3am is still abuse at 3am.'),
            ])),

          card('Where they go', null, table(
            [
              { head: 'Channel', cell: (c) => el('strong', c.label) },
              { head: 'What it means', cell: (c) => c.detail },
            ],
            channels,
          )),
        ]);
      });
    }

    function ruleRow(rule, editable) {
      const box = el('input', {
        type: 'checkbox', checked: rule.on ? '' : null,
        'aria-label': `${rule.name}: ${rule.sentence}`,
        disabled: editable ? null : '',
      });
      box.checked = rule.on;
      box.onchange = async () => {
        try {
          await data.alerts.toggle(rule.refId, box.checked);
          toast(box.checked ? `On: ${rule.name}.` : `Off: ${rule.name}.`);
          void drawAlerts();
        } catch (error) {
          box.checked = rule.on;
          toast(error.message || 'That did not save.', 'bad');
        }
      };

      return el(`li.rule${rule.on ? '' : '.off'}`, [
        el('label.switch', [box, el('span.track')]),
        el('div.rule-main', [
          el('strong', rule.name),
          el('p.rule-sentence', rule.sentence),
          rule.note ? el('p.note', rule.note) : null,
          el('div.rule-to', [
            ...rule.to.map((t) => badge(t === 'slack' ? 'Slack' : 'Email', null)),
            rule.quiet ? badge('respects quiet hours', null) : badge('ignores quiet hours', 'warn'),
          ]),
        ].filter(Boolean)),
        el('div.rule-fired', rule.lastFired
          ? [el('div', `fired ${rule.firedCount}×`), el('div', ['last ', time(rule.lastFired)])]
          : el('div', 'never fired')),
      ]);
    }

    /* ---- saved replies --------------------------------------------------- */
    async function drawReplies() {
      await loading(replyHost, () => data.replies.list(), ({ items }) => {
        mount(replyHost, card('Saved replies',
          'Written once, used whenever the same question comes round again. Your team sends them — nothing here sends itself.',
          el('div', { id: 'replies' }, [
            items.length
              ? el('ul.replies', items.map((r) => replyRow(r, canEdit)))
              : note('info', 'Nothing saved yet. Start with whatever is top of the unanswered-questions list.'),
            canEdit ? newReplyForm() : null,
          ].filter(Boolean))));
      });
    }

    function replyRow(reply, editable) {
      return el('li.replyrow', [
        el('div.replyrow-head', [
          el('strong', reply.title),
          el('div.row', { style: 'gap:8px' }, [
            reply.answers ? badge(`answers “${reply.answers}”`, 'good') : null,
            editable ? button('Delete', () => remove(reply), 'quiet') : null,
          ].filter(Boolean)),
        ]),
        el('p.replyrow-body', reply.body),
        el('div.replyrow-foot', [
          el('span', `used ${count(reply.usedCount)}×`),
          reply.lastUsed ? el('span', ['last ', time(reply.lastUsed)]) : el('span', 'never used'),
          el('span', `by ${reply.author}`),
        ]),
      ]);
    }

    function newReplyForm() {
      const body = el('textarea', {
        name: 'body', rows: '4', maxlength: '900', required: true,
        placeholder: 'Write it the way somebody on your team would actually say it.',
      });
      return form([
        el('h3', { style: 'margin:22px 0 10px;font-size:15px' }, 'Write a new one'),
        field('A name you will recognise in a list',
          input('title', { placeholder: 'Delivery is running late', maxlength: 80, required: true })),
        field('The reply itself', body,
          'Plain words. It gets sent as written, by a person, with their name against it in the activity log.'),
        el('div.row', el('button', { type: 'submit', text: 'Save it' })),
      ], async (values, formNode) => {
        try {
          await data.replies.create({ title: values.title, body: values.body });
          toast('Saved.');
          formNode.reset();
          void drawReplies();
        } catch (error) {
          toast(error.message || 'That did not save.', 'bad');
        }
      });
    }

    async function remove(reply) {
      const ok = await confirmDialog({
        title: `Delete “${reply.title}”?`,
        body: [
          `It has been used ${reply.usedCount} times.`,
          'Replies already sent are untouched. This only removes it from the list.',
        ],
        confirmText: 'Delete it',
        cancelText: 'Keep it',
      });
      if (!ok) return;
      try {
        await data.replies.remove(reply.refId);
        toast('Deleted.');
        void drawReplies();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }
  },
);
