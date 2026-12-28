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
import { emojiButton } from '/shared/gallery.js';
import { unsaved } from '/shared/unsaved.js';
import {
  el, mount, panel, loading, badge, button, note, time, count,
  form, field, input, toast, confirmDialog, searchBox,
} from '/shared/ui.js';

page(
  {
    portal: 'enterprise',
    title: 'Saved replies',
    subtitle: 'Answers written once, filled in for whoever you are answering, sent by a person.',
  },
  async ({ host, me }) => {
    const canWrite = me.permissions.includes('replies.manage');
    /*
     * THE SAME RHYTHM AS THE PAGE ABOVE IT. Everything this screen draws
     * goes into one container so a redraw can replace the lot, and the
     * container was a bare div — which was invisible while both sections
     * were bordered cards and stops being invisible the moment they are
     * panels, because then the space between them is the only thing
     * separating them and a bare div has none. `.page-stack` is the gap the
     * page gives its own children; this is the same screen continuing, so
     * it gets the same gap.
     */
    const host2 = el('div.page-stack');
    mount(host, host2);

    /* The row being edited, or 'new', or null. One at a time: two open
     * editors on one screen is two drafts nobody can tell apart. */
    let editing = null;

    /*
     * THE OPEN EDITOR'S GUARD, and the one gate everything that would
     * destroy it goes through.
     *
     * Four ordinary actions on this screen replace the editor with a fresh
     * one or with nothing: Cancel, Edit on another row, "Write a new one",
     * and typing in the search box (the list redraws, and the editor is
     * drawn inside the list). Each of them used to throw away whatever was
     * typed without a word. Deleting a different row does the same, so it
     * asks here too \u2014 before its own confirmation rather than after,
     * because being asked to confirm a delete and then losing an unrelated
     * draft is the worse order of the two.
     *
     * Nothing is asked when nothing was typed: `confirmDiscard` resolves
     * true straight away on a clean form, so the common case is unchanged.
     */
    let guard = null;

    async function leaveEditor() {
      if (!guard) return true;
      const ok = await guard.confirmDiscard({
        title: editing === 'new' ? 'Throw this reply away?' : 'Leave your changes unsaved?',
        body: [
          editing === 'new'
            ? 'This reply has not been saved yet. Leaving now loses what you wrote.'
            : 'Your changes to this reply have not been saved. Leaving now loses them \u2014 '
              + 'the saved version stays as it is.',
        ],
        confirmText: editing === 'new' ? 'Throw it away' : 'Discard them',
      });
      if (ok) guard = null;
      return ok;
    }

    /*
     * THE ONE A LINK NAMED. The activity log records "Changed a saved reply
     * \u00b7 Delivery is running late" and used to open the library, leaving
     * somebody to find the row by its title in a list ordered by use. It is
     * marked, not opened for editing: the log is a read-only record and the
     * link out of it should not put somebody in a form.
     */
    const wanted = param('r');
    let brought = false;

    /*
     * A LIBRARY IS A THING YOU LOOK SOMETHING UP IN.
     *
     * Ordered by use, which is the right default and the wrong answer to
     * "where is the one about the courier". Forty templates ordered by a
     * number is forty titles to read, every time, and the screen was the
     * one place in the product where the words somebody wants are literally
     * written down.
     */
    let term = null;

    await draw();

    async function draw() {
      await loading(host2, () => data.replies.list({ term }), ({ items, vocabulary, total }) => {
        mount(host2, [
          /*
           * ═════════════════════════════════════════════════════════════
           * A PANEL, NOT A CARD, AND THE SEARCH RIDES ON ITS RULE.
           *
           * Two faults, one edit.
           *
           * THE BOXES WERE NESTED. Every saved reply is a bordered row, and
           * the whole library sat inside a bordered card: a border drawn
           * around a stack of borders, which is F5's "three nested bordered
           * boxes look like a spreadsheet" with two of the three. `card` is
           * for a thing a person would call one item; the library is a
           * section of a page, which is what `panel` is for — a heading, a
           * rule, and space. The rows keep their hairline, because a row IS
           * the thing a hairline is for.
           *
           * THE SEARCH BOX WAS 1,083px WIDE. Measured. It sat in a bare
           * `.row` with `max-width: none` set on it explicitly, so a box
           * for typing one word ran the full width of the page column —
           * against a house rule that caps a one-line control at 30rem and
           * against the sibling screen (Our posts), which puts exactly this
           * control in exactly this slot and gets 15rem for it. One slot,
           * no new CSS, and the two list screens stop disagreeing.
           *
           * WHAT THE NUMBER DOES NOW. "N, most used first" was prose; the
           * count is a figure and belongs in the slot `panel` keeps for one
           * — right of the rule, in tabular numerals, where it can also say
           * "2 of 4" while a search is on without rewriting the sentence.
           * ═════════════════════════════════════════════════════════════
           */
          panel(
            'The library',
            {
              /* WHAT THE RULE ACTUALLY IS. This said "anyone with the
               * permission can change these", which stopped being true the
               * moment only an author could: an Owner holding all seventeen
               * permissions reads that line and then finds no Edit on half
               * the list. */
              hint: total
                ? `Most used first. ${canWrite
                  ? 'Everyone\u2019s shared ones are here, and your own. You can change the ones '
                    + 'you wrote \u2014 every change is in the activity log.'
                  : 'You can use these when answering. Writing or changing one needs a '
                    + 'permission you do not hold.'}`
                : null,
              /* THE LIBRARY'S SIZE, NOT THE SEARCH'S — and both, while a
               * search is on. It counted the rows on screen, which was
               * every row until the screen learned to search, at which
               * point "2 saved" would be describing a filtered view as
               * though it were the shelf. */
              note: total
                ? (items.length < total
                  ? `${count(items.length)} of ${count(total)}`
                  : `${count(total)} saved`)
                : null,
              /* The box stays on screen when a search finds nothing — it
                 is the only way back. */
              action: total > 0 ? findBox() : null,
            },
            el('div', [
              items.length
                ? el('ul.replies', items.map((row) => rowNode(row, vocabulary)))
                : note('info', term
                    ? `Nothing saved here says “${term}”. ${count(total)} saved in all.`
                    : 'Nothing saved yet. Start with whatever is at the top of the '
                      + 'unanswered-questions list on the Dashboard — that is where the hours go.'),
              canWrite && editing !== 'new'
                ? el('div.row', { style: 'margin-top:var(--space-8)' },
                    button('Write a new one', async () => {
                      if (!(await leaveEditor())) return;
                      editing = 'new';
                      await draw();
                    }))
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

    /*
     * THE SEARCH BOX, BUILT WITH A HANDLE ON ITSELF.
     *
     * Typing here redraws the list, and the open editor is drawn inside the
     * list — so a search is a discard. When somebody declines it, the term
     * has to go back into the box as well as into the variable: a box
     * reading “courier” above a list that is not filtered by it is a screen
     * lying about its own state.
     */
    function findBox() {
      const node = searchBox({
        value: term,
        placeholder: 'Search titles and wording…',
        label: 'Search the saved replies',
        onChange: async (next) => {
          if (!(await leaveEditor())) { node.value = term ?? ''; return; }
          term = next;
          await draw();
        },
      });
      return node;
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
      /*
       * THE ROW'S OWN NAME, SO THE CONTROLS ON IT CAN BORROW IT.
       *
       * Four rows, four buttons reading "Edit" and four reading "Delete".
       * To anybody reading the page through the controls rather than down
       * it, that is eight identically named buttons and no way to tell
       * which reply any of them belongs to. `aria-labelledby` pointing at
       * the button and then the title composes "Edit Delivery is running
       * late" without putting a second copy of the title on screen.
       */
      const titleId = `rep-t-${row.refId}`;
      const title = el('strong', { id: titleId }, row.title);
      const named = (node, ownId) => {
        node.id = ownId;
        node.setAttribute('aria-labelledby', `${ownId} ${titleId}`);
        return node;
      };
      return el(`li.replyrow${row.refId === wanted ? '.here' : ''}`, { 'data-reply': row.refId }, [
        row.refId === wanted ? el('span.igc-flag', 'the one you opened') : null,
        /*
         * AND THE HEAD KEEPS THE HEIGHT ITS BUTTONS WOULD HAVE GIVEN IT.
         *
         * With the body clamped, the last thing moving was this: a reply
         * written by somebody else carries no Edit and no Delete, so its
         * title line was 21px where every other row's was a 32px control.
         * Measured, that was the whole of the remaining 12px spread. The
         * row has no business getting shorter because of who wrote it.
         */
        el('div.replyrow-head', { style: 'min-height:var(--control-md)' }, [
          title,
          el('div.row', { style: 'gap:var(--space-4)' }, [
            /*
             * WHOSE IT IS, said on the row that is not everybody's.
             *
             * Shared is the norm and gets no chip \u2014 a mark on every row is
             * a mark that stops being read. The author's name is already in
             * the foot, so \u201conly you\u201d plus \u201cby Alex Mehta\u201d is the whole
             * sentence without either of them repeating the other.
             *
             * AND IT IS NO LONGER AMBER. Amber is this product's alarm —
             * "nobody has it", "waiting 12h+" — and spending it on a scope
             * that is neither wrong nor urgent is how a warning colour
             * stops meaning anything. The word carries the fact; the chip
             * only has to be a chip.
             */
            row.scope === 'private' ? badge('only you', null) : null,
            /*
             * EDIT AND DELETE ONLY ON YOUR OWN, AND NO PERMISSION CHANGES
             * THAT. `replies.manage` says whether somebody may keep saved
             * replies at all; it does not make them the editor of everybody
             * else's words. The Owner reading this holds all 17 permissions
             * and still gets no Edit on Jo's.
             *
             * Absent rather than disabled: a greyed button somebody can
             * never earn is a promise of a permission that does not exist.
             */
            canWrite && row.mine
              ? named(button('Edit', async () => {
                  if (!(await leaveEditor())) return;
                  editing = row.refId;
                  await draw();
                }, 'quiet'), `rep-e-${row.refId}`)
              : null,
            canWrite && row.mine
              ? named(button('Delete', () => remove(row), 'quiet'), `rep-d-${row.refId}`)
              : null,
          ].filter(Boolean)),
        ]),
        /*
         * THREE LINES, AND EVERY ROW THE SAME HEIGHT.
         *
         * Measured on the four seeded replies: rows of 170, 165, 105 and
         * 145px, which is four heights in a list of four — I0.8's "one row
         * height per surface" failing on the smallest list in the product.
         * The body is the only thing moving, and it is allowed 900
         * characters, so on a real library it is nine lines on one row and
         * two on the next.
         *
         * A library is a thing you look something up in: the title names
         * it, three lines say whether it is the one, and the whole text is
         * what the composer inserts and what Edit opens. `title` carries
         * the rest for a pointer, as the second layer under a preview that
         * already works rather than the first layer under one that does
         * not.
         */
        el('p.replyrow-body', {
          style: 'display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;'
            + 'overflow:hidden;min-height:calc(3em * var(--leading-normal))',
          title: bodyText(row.body, vocabulary),
        }, bodyParts(row.body, vocabulary)),
        el('div.replyrow-foot', [
          el('span', `used ${count(row.usedCount)}\u00d7`),
          row.lastUsed ? el('span', ['last ', time(row.lastUsed)]) : el('span', 'never used'),
          el('span', row.mine ? 'yours' : `by ${row.author}`),
          /* Why there is no Edit here, where somebody would look for one. */
          canWrite && !row.mine ? el('span', `only ${row.author} can change it`) : null,
        ].filter(Boolean)),
      ].filter(Boolean));
    }

    /**
     * THE SAME SENTENCE AS PLAIN TEXT, for the places a chip cannot go.
     *
     * One substitution rule written twice is one that drifts, so this is
     * the only other reader of it and it is three lines long. It exists
     * because the row's preview is clamped and a pointer has to be able to
     * reach the rest — a `title` cannot hold nodes, and raw `{{first_name}}`
     * in a tooltip would be the brace the whole screen exists to prevent
     * anybody ever seeing.
     */
    function bodyText(body, vocabulary) {
      return String(body).replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, key) => {
        const spec = vocabulary.find((v) => v.key === key);
        return spec ? spec.label.toLowerCase() : key;
      });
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

      /*
       * THE SAME STRIP AS EVERY COMPOSER, attached to the same kind of box.
       * A template is written in the words a customer will read, so the
       * things you put into a reply belong here too \u2014 and somebody who has
       * learned where they are in the Inbox should not have to learn again.
       */
      const writing = el('div.composer-box', [
        body,
        el('div.ctools', [emojiButton({ box: body, onInsert: () => paint() })].filter(Boolean)),
      ]);

      /*
       * WHERE THE CARET WAS, REMEMBERED RATHER THAN READ BACK.
       *
       * Asking the textarea at click time looks equivalent and is not: one
       * that has never been focused reports a caret at 0, so the first thing
       * anybody does to an existing reply \u2014 click a variable without
       * clicking into the words first \u2014 landed it in front of their first
       * word instead of after their last. Tracked here instead, and left
       * null until they have genuinely put a caret somewhere, because null
       * is the only state that can honestly mean \u201cthe end\u201d.
       */
      let caret = null;
      const remember = () => { caret = [body.selectionStart, body.selectionEnd]; };
      for (const event of ['focus', 'click', 'keyup', 'select']) {
        body.addEventListener(event, remember);
      }
      const flashes = new Map();

      /*
       * INSERT AT THE CARET, NOT AT THE END. Somebody adds a greeting to a
       * reply they have already written, and a variable that always lands at
       * the end would make them cut and paste it back to the front every
       * time.
       */
      function insert(spec, chip, state) {
        const token = `{{${spec.key}}}`;
        const length = body.value.length;
        const [at, to] = caret ?? [length, length];
        const from = Math.min(at, length);
        const until = Math.min(Math.max(to, from), length);
        body.value = body.value.slice(0, from) + token + body.value.slice(until);
        const after = from + token.length;
        caret = [after, after];
        body.focus();
        body.setSelectionRange(after, after);
        paint();

        /*
         * AND SAY THAT IT LANDED.
         *
         * The token goes in somewhere the eye is not \u2014 the caret may be four
         * lines up, or scrolled out of the box entirely \u2014 so clicking felt
         * like nothing happening, and the second click came before the first
         * one had been believed. The chip answers for itself for a moment,
         * and then goes back to saying what is true for good: that it is in
         * the message, and how many times.
         */
        chip.classList.add('just');
        state.textContent = 'added';
        clearTimeout(flashes.get(chip));
        flashes.set(chip, setTimeout(() => {
          chip.classList.remove('just');
          refreshChips();
        }, 1100));
      }

      /*
       * WHICH OF THEM ARE ALREADY IN IT, kept true as somebody types and not
       * only when they click. The vocabulary and the words were two separate
       * things on this screen: you could read the body, read the list, and be
       * told by neither that {{first_name}} was in the sentence twice \u2014
       * which is the one mistake in a template that reads fine in the editor
       * and badly to the customer.
       */
      let scope = row?.scope ?? 'team';
      const scopeRow = el('div.targets');
      const SCOPES = [
        {
          key: 'team', label: 'Everyone on the team',
          line: 'Anybody who answers messages can pick it from their composer.',
        },
        {
          key: 'private', label: 'Only you',
          line: 'Nobody else sees it, in the library or in their composer.',
        },
      ];
      /* THE RADIO IS MARKED, NOT REBUILT. Re-mounting the group on every
       * press destroys the radio that was pressed, so the keyboard falls to
       * <body> — and a radiogroup is the one control where that hurts most,
       * since the arrow keys are how it is meant to be used. The click still
       * fires, which is why this was invisible. */
      const picks = SCOPES.map((option) => {
        const pick = el('button.targetpick', { type: 'button', role: 'radio' }, [
          el('span.targetdot'),
          el('strong', option.label),
          el('span.hint', option.line),
        ]);
        pick.onclick = () => { scope = option.key; drawScope(); };
        return { key: option.key, pick };
      });
      const drawScope = () => {
        for (const { key, pick } of picks) {
          const picked = scope === key;
          pick.classList.toggle('on', picked);
          pick.setAttribute('aria-checked', picked ? 'true' : 'false');
        }
        if (!scopeRow.firstChild) {
          mount(scopeRow, [
            el('p.targets-ask', 'Who can use this?'),
            el('div.targets-row', { role: 'radiogroup', 'aria-label': 'Who can use this' },
              picks.map(({ pick }) => pick)),
          ]);
        }
      };
      drawScope();

      const chips = vocabulary.map((spec) => {
        const state = el('span.varpick-state');
        const chip = el('button.varpick', { type: 'button', title: spec.line }, [
          el('span.varpick-add', '+'),
          el('span.varpick-text', [
            el('strong', spec.label),
            el('span.hint', spec.fallbackLine),
            state,
          ]),
        ]);
        chip.onclick = () => insert(spec, chip, state);
        return { spec, chip, state };
      });

      function refreshChips() {
        for (const { spec, chip, state } of chips) {
          const used = (body.value.match(new RegExp(`\\{\\{\\s*${spec.key}\\s*\\}\\}`, 'g')) || []).length;
          chip.classList.toggle('on', used > 0);
          /* THE WORD SETTLES IT and the tint is the second, redundant signal:
           * a chip that is only tinted says nothing to somebody who cannot
           * see the tint, and nothing at all in a screenshot. */
          state.textContent = used === 0 ? ''
            : used === 1 ? 'in the message' : `in the message ${used}\u00d7`;
        }
      }

      const paint = () => {
        mount(preview, previewOf(body.value, vocabulary));
        refreshChips();
      };
      body.oninput = paint;

      const node = form([
        /* THE SCALE, NOT A NUMBER SOMEBODY TYPED. 18px and 10px are not on
         * the 4px space ramp and 15px was a raw size beside a token for the
         * same thing four lines down. `--text-lg` IS 15px, so nothing moves
         * — but the next person who changes the ramp now changes this too,
         * which is the whole reason the ramp exists. */
        el('h3', {
          style: 'margin:var(--space-9) 0 var(--space-5);font-size:var(--text-lg)',
        }, row ? `Change \u201c${row.title}\u201d` : 'Write a new one'),
        field('A name you will recognise in a list',
          input('title', {
            placeholder: 'Delivery is running late', maxlength: 80, required: true,
            value: row ? row.title : '',
          })),
        /*
         * WHO MAY USE IT, ASKED SECOND.
         *
         * It sat below the body, the variable list and the preview, which is
         * the order the form was built in rather than the order the decision
         * is made in. Somebody writing a private note to themselves writes it
         * differently from one six colleagues will send under the business's
         * name, so asking after the words are written is asking after it
         * matters \u2014 and on a long form it was below the fold, where it read
         * as a setting rather than a question. It is the second of two short
         * questions about the reply, before the reply itself.
         *
         * The same control and the same words as the composer's "who should
         * see this?", because it is the same kind of decision and nobody
         * should have to recognise two shapes for it.
         *
         * SHARED IS THE DEFAULT and that is the safe one rather than the
         * loose one: a library that starts private stays empty, because
         * nobody promotes anything twice. Private is a deliberate act, asked
         * for in words, so nothing is shared by surprise either.
         */
        scopeRow,
        field('The reply itself', writing,
          'Plain words. It gets sent as written, by a person, with their name against it '
          + 'in the activity log.'),
        /*
         * THE VOCABULARY, WITH WHAT EACH ONE FILLS FROM AND WHAT IT READS AS
         * WHEN IT CANNOT. A list of five tokens with no second line would
         * send somebody to the documentation that does not exist.
         */
        /*
         * NOTHING HERE ABOUT WHICH QUESTION THIS ANSWERS, AND NOTHING ON THE
         * ROW EITHER \u2014 DELIBERATELY, FOR NOW.
         *
         * A reply can be the designated answer to one of the questions the
         * Dashboard counts. The control for setting it went first; the chip
         * that reported it has now gone too, and the second half is the
         * clearer deletion of the two. An attribute nobody can set, read
         * back on a row as though somebody had decided it, is a screen
         * reporting a fixture to the person who would have made the choice
         * \u2014 and the one place it would have been acted on is the Dashboard,
         * not this list, so it was being shown where it could not be used.
         *
         * What the feature still needs, when it comes: a question list a
         * business recognises rather than our five seeded keys, and the
         * approach from the other end \u2014 the Dashboard offering to write the
         * answer and landing you in this editor with the question already
         * chosen.
         *
         * Written down rather than dropped: see `docs/future-implementations.md`
         * in the API repo. What survives here is the part that had to: the
         * field is validated, it is unique, an edit no longer silently
         * clears it, and the Dashboard still reads it \u2014 the three faults
         * that made it decay, and the one caller that was using it.
         */
        el('div.varbar', [
          el('p.varbar-ask', 'Drop in something we know about them \u2014 click one and it goes in at the cursor'),
          el('div.varbar-row', chips.map((c) => c.chip)),
        ]),
        preview,
        el('div.row', { style: 'gap:8px' }, [
          el('button', { type: 'submit', text: row ? 'Save the change' : 'Save it' }),
          button('Cancel', async () => {
            if (!(await leaveEditor())) return;
            editing = null;
            await draw();
          }, 'quiet'),
        ]),
      ], async (values) => {
        try {
          /* `answers` is not sent, which is not the same as sending null:
           * omitted leaves whatever the reply already answers alone. */
          if (row) await data.replies.update(row.refId, { title: values.title, body: values.body, scope });
          else await data.replies.create({ title: values.title, body: values.body, scope });
          toast(row ? 'Changed.' : 'Saved.');
          /* Saved IS the clean state, and the editor is about to go. Release
           * before the redraw so nothing is asked on the way out. */
          guard?.release();
          guard = null;
          editing = null;
          await draw();
        } catch (error) {
          toast(error.message || 'That did not save.', 'bad');
        }
      });
      paint();
      /*
       * ONE GUARD PER OPEN EDITOR, and the previous one let go here rather
       * than hoped about: `editor()` runs on every redraw, so a screen that
       * only ever added them would end up holding a listener per redraw.
       * `scope` is passed as `extra` because the “who can use this” choice
       * is three buttons and a closure variable rather than a named control
       * — changing only that and walking away is still a change worth
       * asking about.
       */
      guard?.release();
      guard = unsaved(node, { extra: () => scope, what: 'this reply' });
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
            me: me.person.name.split(' ')[0],
          })),
        ]),
        used.length
          ? el('div.replyprev-one.thin', [
              el('span.replyprev-who', 'to a handle and nothing else'),
              el('p', fill(value, {
                handle: '@slowbrewdaily',
                me: me.person.name.split(' ')[0],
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
      /* A PANEL, for the same reason the library is one: this is the page
       * continuing, not a thing anybody would call an item. It was the
       * second bordered box on a screen whose first one held four more. */
      return panel('Where these show up',
        'Pick one from the composer and it arrives filled in, ready to read before you send it.',
        /* ON THE MEASURE, like the sentence above it. Each of these rows is
         * a destination and a short sentence about it — measured at 1,125px
         * wide, with the sentence ending at about 400 and seven hundred
         * pixels of nothing after it. The longest line here is 44
         * characters, so the measure holds every one of them without
         * wrapping and the four rows become a block instead of four stripes
         * across the page. */
        el('ul.wherelist', { style: 'max-width:var(--measure)' }, [
          ['/app/inbox.html', 'Inbox', 'Under every direct-message conversation.'],
          ['/app/mentions.html', 'Mentions', 'When you reply to a tag, on your post or theirs.'],
          ['/app/posts.html', 'Our posts', 'Under any comment on something you published.'],
          ['/app/story-mentions.html', 'Story mentions', 'In the direct message a story tag arrives in.'],
        ].map(([href, name, line]) => el('li', [
          el('a.btn-link', { href }, `${name} \u2192`),
          el('span.hint', line),
        ]))));
    }

    async function remove(row) {
      if (!(await leaveEditor())) return;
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
        /*
         * THE DIALOG ASKS BEFORE; THE UNDO CATCHES THE ONE IT CANNOT.
         *
         * A confirm dialog guards against pressing Delete without meaning
         * to. It does nothing about the mistake people actually make, which
         * is answering it correctly about the wrong row — four replies in a
         * list, two of them about delivery, and the title at the top of the
         * dialog is the only thing that says which. A toast carrying an
         * action never times out, so the way back is there for as long as it
         * takes to notice.
         *
         * The reply is named, because "Deleted." told you nothing and the
         * one word that would have shown the mistake is its title.
         */
        toast(`Deleted “${row.title}”.`, 'good', {
          action: { text: 'Undo', onclick: () => undoRemove(row) },
        });
        await draw();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }

    async function undoRemove(row) {
      try {
        await data.replies.restore(row.refId);
        toast(`“${row.title}” is back.`);
        await draw();
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
      }
    }
  },
);
