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
 * entirely is to send one at 3am that nobody could have acted on — and any
 * rule that ignores them says so on its face, because a silent exception is
 * worse than no exception.
 *
 * THAT FOOTNOTE IS COUNTED, NOT TYPED. It used to read "two rules ignore
 * them on purpose — there is no second chance on a reply window, and abuse
 * at 3am is still abuse at 3am." Then the reply-window rule was deleted for
 * being our constraint rather than the customer's problem, and the footnote
 * went on asserting both the count and the reasoning we had just rejected.
 * A number written by hand beside a list that changes is wrong eventually,
 * and the only question is who notices first.
 *
 * THE CUSTOMER CAN WRITE THEIR OWN SENTENCE, which they could not before.
 * Four rules shipped and no way to add a fifth is an odd shape for a product
 * whose pitch is "a sentence that arrives" — the sentences were all ours.
 * `ALERT_METRICS` is the vocabulary: a closed menu of things the backend
 * already computes per message, each owning its own phrasing, so a rule
 * somebody writes reads exactly like a rule we shipped. A free expression
 * builder would have been easier and would have produced rules nobody could
 * evaluate and a product that quietly never fired them.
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
/* The same composer the fixture uses, so a written rule reads exactly
 * like a shipped one. See the note beside it for why it is not a
 * method on the metric. */
import { alertSentence, WINDOW_WORDS } from '/shared/data/eye.js';
import {
  el, mount, card, loading, badge, button, note, time, count, label,
  form, field, input, toast, confirmDialog, table,
} from '/shared/ui.js';

page(
  { portal: 'enterprise', title: 'Alerts and replies', subtitle: 'What comes and finds you, and what you say back.' },
  async ({ host, me }) => {
    const canEdit = me.permissions.includes('conversations.view');
    /* Hidden until asked for: four rules and a button reads as a finished
     * product; four rules and an open form reads as a wizard. */
    let writing = false;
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
              el('p.hint', { style: 'margin:14px 0 0' }, quietLine(items, quiet)),
              canEdit
                ? (writing
                    ? ruleWriter(channels)
                    : el('div.row', { style: 'margin-top:14px' },
                        button('Write a rule', () => { writing = true; void drawAlerts(); })))
                : null,
            ].filter(Boolean))),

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

    /**
     * The quiet-hours footnote, COUNTED FROM THE RULES rather than typed.
     *
     * See the note at the top of this file: the hand-written version
     * outlived the rule it described and went on arguing for it.
     */
    function quietLine(items, quiet) {
      const loud = items.filter((r) => r.on && !r.quiet);
      const base = `Quiet hours are ${quiet.from} to ${quiet.to}, ${quiet.timezone.replace('_', ' ')}. `;
      if (!loud.length) return `${base}Nothing overrides them \u2014 everything waits until morning.`;
      const named = loud.map((r) => `\u201c${r.name}\u201d`).join(' and ');
      return `${base}${loud.length === 1 ? 'One rule ignores them' : `${count(loud.length)} rules ignore them`} `
        + `on purpose and says so on its face: ${named}. `
        + 'A silent exception is worse than no exception.';
    }

    /**
     * Writing a rule.
     *
     * THE SENTENCE IS SHOWN AS IT IS BUILT, because the test this card
     * prints at the top \u2014 read it aloud and tell whether it is right \u2014 is
     * only a test somebody can apply if they can see the sentence before
     * they save it. Dropdowns that compose a rule you only read afterwards
     * are how alerting products end up full of rules nobody trusts.
     */
    function ruleWriter(channels) {
      let metrics = [];
      const host = el('div.card', { style: 'margin-top:14px' });

      const draw = () => {
        const metricSelect = el('select', { name: 'metric', 'aria-label': 'What to watch' },
          metrics.map((m) => el('option', { value: m.key, text: m.what })));
        const spec = () => metrics.find((m) => m.key === metricSelect.value) ?? metrics[0];

        const threshold = input('threshold', {
          type: 'number', required: true, value: spec()?.min ?? 1,
          min: spec()?.min, max: spec()?.max, style: 'max-width:140px',
        });
        const windowSelect = el('select', { name: 'window', 'aria-label': 'Over what period' },
          (spec()?.windows ?? []).map((w) => el('option', { value: w, text: WINDOW_WORDS[w] ?? w })));

        const to = channels.map((c) => {
          const box = el('input', { type: 'checkbox', style: 'width:auto', checked: c.key === 'email' ? '' : null });
          box.checked = c.key === 'email';
          box.value = c.key;
          return { key: c.key, box, node: el('label.inline', [box, el('span', c.label)]) };
        });
        const quietBox = el('input', { type: 'checkbox', style: 'width:auto' });
        quietBox.checked = true;

        const preview = el('p.rule-sentence', { style: 'margin:0' });
        const say = () => {
          const m = spec();
          preview.textContent = m
            ? alertSentence(m, Number(threshold.value) || m.min, windowSelect.value || m.windows?.[0])
            : '';
        };

        metricSelect.onchange = draw;
        threshold.oninput = say;
        windowSelect.onchange = say;
        say();

        mount(host, [
          el('h3', { text: 'Write a rule', style: 'margin:0 0 4px;font-size:14px' }),
          el('p.hint', { style: 'margin:0 0 14px' },
            'Read the sentence underneath before you save it. If it does not say what you meant, '
            + 'it will not fire when you meant.'),
          form([
            field('Tell me about', metricSelect),
            el('div.row', [
              field(spec()?.noun ?? 'The count', threshold,
                spec() ? `Between ${count(spec().min)} and ${count(spec().max)} ${spec().unit}.` : null),
              (spec()?.windows ?? []).length ? field('Over', windowSelect) : null,
            ].filter(Boolean)),
            el('div.field', [el('label', 'Send it to'), el('div.row', to.map((t) => t.node))]),
            el('div.field', [el('label', 'Quiet hours'),
              el('label.inline', [quietBox, el('span', 'Hold it until morning')]),
              el('div.help', 'Leave this on unless somebody would genuinely act at 3am. '
                + 'The fastest way to get alerts switched off is to send one nobody could have used.')]),
            el('div.note.info', [el('strong', 'It will say: '), preview]),
            el('div.row', [
              el('button', { type: 'submit', text: 'Save the rule' }),
              button('Cancel', () => { writing = false; void drawAlerts(); }, 'quiet'),
            ]),
          ], async () => {
            try {
              await data.alerts.create({
                metric: metricSelect.value,
                threshold: Number(threshold.value),
                window: windowSelect.value || null,
                to: to.filter((t) => t.box.checked).map((t) => t.key),
                quiet: quietBox.checked,
              });
              writing = false;
              toast('Written. It is on.');
              void drawAlerts();
            } catch (error) {
              toast(error.message || 'That did not save.', 'bad');
            }
          }),
        ]);
      };

      void data.alerts.metrics().then((rows) => { metrics = rows; draw(); });
      return host;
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
        el('div.rule-fired', [
          rule.lastFired
            ? el('div', [el('div', `fired ${rule.firedCount}×`), el('div', ['last ', time(rule.lastFired)])])
            : el('div', 'never fired'),
          /* Deletable, including the four we shipped. They are the
           * customer's alerts, not our settings, and a rule somebody keeps
           * switching off is a rule they should be able to be rid of. */
          editable ? button('Delete', () => removeRule(rule), 'quiet') : null,
        ].filter(Boolean)),
      ]);
    }

    async function removeRule(rule) {
      const ok = await confirmDialog({
        title: `Delete “${rule.name}”?`,
        body: [
          rule.sentence,
          'Nothing that already fired is affected. You can write it again at any point.',
        ],
        confirmText: 'Delete it',
        cancelText: 'Keep it',
      });
      if (!ok) return;
      try {
        await data.alerts.remove(rule.refId);
        toast('Deleted.');
        void drawAlerts();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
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
