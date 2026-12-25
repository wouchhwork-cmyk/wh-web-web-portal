/**
 * SAVED REPLIES — the cheapest fix for the biggest finding on this portal.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHY THIS SCREEN EXISTS AT ALL.
 *
 * Look at the unanswered list: price, shipping, hours, allergens. Six hundred
 * and eight asks this week, and not one of them is a hard question. They are
 * facts somebody on the team already knows and nobody wrote down. That is not
 * a staffing problem, it is a twenty-minute problem, and this is where the
 * twenty minutes goes.
 *
 * `usedCount` is on every row because a reply library dies the same way
 * everywhere: nobody deletes the phrasings that stopped being true, the list
 * grows past what anybody will scan, and the team goes back to typing. A
 * count beside each one makes the dead ones obvious.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * AND WHY IT IS NOT A CLIPBOARD.
 *
 * A template with a hole in it is only worth having if the hole is filled
 * every time, by the product, from what it knows. "Hi {{first_name}}" that
 * goes out as "Hi {{first_name}}" is worse than no greeting at all — it tells
 * the customer, under the business's name, in public, that they are being
 * processed.
 *
 * So three things are true here and each one is load-bearing:
 *
 *   THE VOCABULARY IS CLOSED. Five variables, every one of them something
 *   this product genuinely holds about the person being answered. Typing
 *   {{order_id}} is refused on save, not discovered in a customer's DMs.
 *
 *   EVERY VARIABLE HAS A FALLBACK AND YOU SEE IT BEFORE YOU SAVE. Half the
 *   people answered here are a handle and nothing more. The preview below
 *   the editor shows the sentence both ways — filled, and filled when we
 *   know nothing — because the second one is the one that will embarrass
 *   somebody.
 *
 *   THE FILL HAPPENS IN THE DATA LAYER, not here. This screen writes
 *   templates; the Inbox and the reply panels resolve them against the
 *   actual person. If three screens each did their own substitution, one of
 *   them would eventually publish a brace.
 *
 * NOTHING ON THIS SCREEN SENDS ANYTHING. A saved reply that posted itself
 * would be an assistant, and the assistant is a different product with a
 * different budget and its own restraints.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE TWO PERMISSIONS, AND WHY THEY ARE TWO.
 *
 * `replies.view` is what an agent uses forty times a day. `replies.manage`
 * changes the words that go out under the business's name from everybody's
 * keyboard at once. One code for both would have meant either agents cannot
 * use the library or every agent can rewrite the refund wording for the whole
 * team, and nobody would choose either on purpose.
 */
import { page, param } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, loading, badge, button, note, time, count,
  form, field, input, toast, confirmDialog,
} from '/shared/ui.js';

page(
  {
    portal: 'enterprise',
    title: 'Saved replies',
    subtitle: 'Answers written once, filled in for whoever you are answering, sent by a person.',
  },
  async ({ host, me }) => {
    const canWrite = me.permissions.includes('replies.manage');
    const host2 = el('div');
    mount(host, host2);

    /* The row being edited, or 'new', or null. One at a time: two open
     * editors on one screen is two drafts nobody can tell apart. */
    let editing = null;

    /*
     * THE ONE A LINK NAMED. The activity log records "Changed a saved reply
     * \u00b7 Delivery is running late" and used to open the library, leaving
     * somebody to find the row by its title in a list ordered by use. It is
     * marked, not opened for editing: the log is a read-only record and the
     * link out of it should not put somebody in a form.
     */
    const wanted = param('r');
    let brought = false;

    await draw();

    async function draw() {
      await loading(host2, () => data.replies.list(), ({ items, vocabulary }) => {
        mount(host2, [
          card(
            'The library',
            items.length
              ? `${count(items.length)}, most used first. ${canWrite
                ? 'Anyone with the permission can change these \u2014 every change is in the activity log.'
                : 'You can use these when answering. Changing them needs a permission you do not hold.'}`
              : null,
            el('div', [
              items.length
                ? el('ul.replies', items.map((row) => rowNode(row, vocabulary)))
                : note('info', 'Nothing saved yet. Start with whatever is at the top of the '
                    + 'unanswered-questions list on the Dashboard \u2014 that is where the hours go.'),
              canWrite && editing !== 'new'
                ? el('div.row', { style: 'margin-top:16px' },
                    button('Write a new one', () => { editing = 'new'; void draw(); }))
                : null,
              canWrite && editing === 'new' ? editor(null, vocabulary) : null,
            ].filter(Boolean)),
          ),
          whereTheyAre(),
        ]);

        if (wanted && !brought) {
          brought = true;
          setTimeout(() => {
            document.querySelector(`[data-reply="${wanted}"]`)?.scrollIntoView({ block: 'center' });
          }, 0);
        }
      });
    }

    /* ──────────────────────────────────────────────────────────────────────
       ONE SAVED REPLY, READ THE WAY IT WILL BE USED.

       The body is shown with its variables drawn as what they are rather
       than as raw braces. Somebody scanning this list is deciding whether a
       template fits the person in front of them, and "Hi {{first_name}}" is
       a worse answer to that question than "Hi [their first name]".
       ────────────────────────────────────────────────────────────────────── */
    function rowNode(row, vocabulary) {
      if (editing === row.refId) {
        return el('li.replyrow.editing', editor(row, vocabulary));
      }
      return el(`li.replyrow${row.refId === wanted ? '.here' : ''}`, { 'data-reply': row.refId }, [
        row.refId === wanted ? el('span.igc-flag', 'the one you opened') : null,
        el('div.replyrow-head', [
          el('strong', row.title),
          el('div.row', { style: 'gap:8px' }, [
            row.answers ? badge(`answers \u201c${row.answers}\u201d`, 'good') : null,
            canWrite ? button('Edit', () => { editing = row.refId; void draw(); }, 'quiet') : null,
            canWrite ? button('Delete', () => remove(row), 'quiet') : null,
          ].filter(Boolean)),
        ]),
        el('p.replyrow-body', bodyParts(row.body, vocabulary)),
        el('div.replyrow-foot', [
          el('span', `used ${count(row.usedCount)}\u00d7`),
          row.lastUsed ? el('span', ['last ', time(row.lastUsed)]) : el('span', 'never used'),
          el('span', `by ${row.author}`),
        ]),
      ].filter(Boolean));
    }

    /** The body with each `{{key}}` swapped for the chip that names it. */
    function bodyParts(body, vocabulary) {
      const parts = [];
      let at = 0;
      for (const match of String(body).matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)) {
        if (match.index > at) parts.push(body.slice(at, match.index));
        const spec = vocabulary.find((v) => v.key === match[1]);
        parts.push(el('span.varchip', spec ? spec.label.toLowerCase() : match[1]));
        at = match.index + match[0].length;
      }
      if (at < body.length) parts.push(body.slice(at));
      return parts;
    }

    /* ──────────────────────────────────────────────────────────────────────
       THE EDITOR.

       Three things stacked, in the order somebody writes them: a name they
       will recognise in a list, the words, and — the part that makes this
       more than a text box — what those words come out as.

       THE PREVIEW SHOWS BOTH ENDS OF THE RANGE. One line for a thread where
       we know who we are talking to, one for a comment where we have nothing
       but a handle. The second is the line nobody writes a template against
       and the one that goes out at 2am, so it is not hidden behind a toggle.
       ────────────────────────────────────────────────────────────────────── */
    function editor(row, vocabulary) {
      const body = el('textarea', {
        name: 'body', rows: '5', maxlength: '900', required: true,
        placeholder: 'Write it the way somebody on your team would actually say it.',
      });
      if (row) body.value = row.body;

      const preview = el('div.replyprev');
      const paint = () => mount(preview, previewOf(body.value, vocabulary));
      body.oninput = paint;

      /*
       * INSERT AT THE CURSOR, NOT AT THE END. Somebody adds a greeting to a
       * reply they have already written, and a variable that always lands at
       * the end would make them cut and paste it back to the front every
       * time.
       */
      const insert = (key) => {
        const token = `{{${key}}}`;
        const start = body.selectionStart ?? body.value.length;
        const end = body.selectionEnd ?? start;
        body.value = body.value.slice(0, start) + token + body.value.slice(end);
        const to = start + token.length;
        body.focus();
        body.setSelectionRange(to, to);
        paint();
      };

      const node = form([
        el('h3', { style: 'margin:18px 0 10px;font-size:15px' },
          row ? `Change \u201c${row.title}\u201d` : 'Write a new one'),
        field('A name you will recognise in a list',
          input('title', {
            placeholder: 'Delivery is running late', maxlength: 80, required: true,
            value: row ? row.title : '',
          })),
        field('The reply itself', body,
          'Plain words. It gets sent as written, by a person, with their name against it '
          + 'in the activity log.'),
        /*
         * THE VOCABULARY, WITH WHAT EACH ONE FILLS FROM AND WHAT IT READS AS
         * WHEN IT CANNOT. A list of five tokens with no second line would
         * send somebody to the documentation that does not exist.
         */
        el('div.varbar', [
          el('p.varbar-ask', 'Drop in something we know about them'),
          el('div.varbar-row', vocabulary.map((spec) => {
            const chip = el('button.varpick', { type: 'button' }, [
              el('strong', spec.label),
              el('span.hint', spec.fallbackLine),
            ]);
            chip.onclick = () => insert(spec.key);
            return chip;
          })),
        ]),
        preview,
        el('div.row', { style: 'gap:8px' }, [
          el('button', { type: 'submit', text: row ? 'Save the change' : 'Save it' }),
          button('Cancel', () => { editing = null; void draw(); }, 'quiet'),
        ]),
      ], async (values) => {
        try {
          if (row) await data.replies.update(row.refId, { title: values.title, body: values.body });
          else await data.replies.create({ title: values.title, body: values.body });
          toast(row ? 'Changed.' : 'Saved.');
          editing = null;
          await draw();
        } catch (error) {
          toast(error.message || 'That did not save.', 'bad');
        }
      });
      paint();
      return node;
    }

    /**
     * WHAT IT READS AS, BOTH WAYS.
     *
     * The filled line uses a real-looking person because an abstract one
     * ("Firstname Lastname") lets a clumsy sentence past. The bare line uses
     * nothing at all, because that is the commonest case on comments and the
     * only one that can go wrong in public.
     */
    function previewOf(text, vocabulary) {
      const value = String(text || '').trim();
      if (!value) {
        return note('info', 'Write something and you will see it here as the customer will read it.');
      }
      const used = vocabulary.filter((v) => value.includes(`{{${v.key}}}`));
      return [
        el('p.replyprev-ask', 'What this sends'),
        el('div.replyprev-one', [
          el('span.replyprev-who', 'to someone we know'),
          el('p', fill(value, {
            first_name: 'Priya', name: 'Priya Raman', handle: '@priya.r',
            me: me.person.name.split(' ')[0], business: me.enterprise?.name || 'this business',
          })),
        ]),
        used.length
          ? el('div.replyprev-one.thin', [
              el('span.replyprev-who', 'to a handle and nothing else'),
              el('p', fill(value, {
                handle: '@slowbrewdaily',
                me: me.person.name.split(' ')[0], business: me.enterprise?.name || 'this business',
              })),
            ])
          : null,
      ].filter(Boolean);
    }

    /* The same rule the data layer applies, run locally for the preview only.
     * It never decides what is sent — `forContext` does that, against the real
     * person — so this cannot drift into being a second implementation. */
    function fill(text, context) {
      return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, key) => {
        if (context[key]) return context[key];
        return key === 'first_name' ? 'there' : (context.handle || '');
      }).replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
    }

    /* ──────────────────────────────────────────────────────────────────────
       AND WHERE THEY TURN UP, said on the screen that makes them.

       A library nobody can find from the place they are needed is a library
       nobody uses. These are not decoration: somebody who has just written
       their first template should be one click from the screen where it is
       about to save them typing.
       ────────────────────────────────────────────────────────────────────── */
    function whereTheyAre() {
      return card('Where these show up',
        'Pick one from the composer and it arrives filled in, ready to read before you send it.',
        el('ul.wherelist', [
          ['/app/inbox.html', 'Inbox', 'Under every direct-message thread.'],
          ['/app/mentions.html', 'Mentions', 'When you reply to a tag, on your post or theirs.'],
          ['/app/posts.html', 'Our posts', 'Under any comment on something you published.'],
          ['/app/story-mentions.html', 'Story mentions', 'In the direct message a story tag arrives in.'],
        ].map(([href, name, line]) => el('li', [
          el('a.btn-link', { href }, `${name} \u2192`),
          el('span.hint', line),
        ]))));
    }

    async function remove(row) {
      const ok = await confirmDialog({
        title: `Delete \u201c${row.title}\u201d?`,
        body: [
          row.usedCount
            ? `It has been used ${row.usedCount} times, most recently by whoever sent it.`
            : 'It has never been used.',
          'Replies already sent are untouched. This only takes it out of the list.',
        ],
        confirmText: 'Delete it',
        cancelText: 'Keep it',
      });
      if (!ok) return;
      try {
        await data.replies.remove(row.refId);
        toast('Deleted.');
        await draw();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }
  },
);
