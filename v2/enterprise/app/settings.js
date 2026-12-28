/**
 * Business settings.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHICH AI KEY ANSWERS FOR THIS BUSINESS IS NOT ON THIS SCREEN, AND THAT IS
 * THE POINT. It is ours to decide. A business bought the Eye; which provider
 * and which model satisfy that is an implementation we may change without
 * asking, and the moment a customer can see "gemini-2.5-flash" it becomes a
 * thing they have opinions about, compare on, and expect notice before we
 * change. The staff console sets it per business — that screen stays.
 *
 * The one case this cost us: a business whose chosen key had been disabled
 * could see that its assistant had quietly fallen back to the platform
 * default. Nobody outside this building needs to know that, and staff can
 * already see it on the business's own page.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THIS SCREEN USED TO BE THREE READ-ONLY ROWS AND A NOTE SAYING "ASK US".
 *
 * It held a slot in the nav and was the only screen in the portal with no
 * verb on it, which is the clearest definition there is of a feature that is
 * not one. The defence written here was that it is "thin on purpose rather
 * than padded", and half of that was right: the fix is not to invent
 * switches, it is to put on it the decisions that are genuinely the
 * customer's AND that genuinely change what the product does.
 *
 * Exactly two qualify today:
 *
 *   TIME ZONE sits underneath every clock in the product — when quiet hours
 *   begin, which day a reading belongs to, what "waiting 2 days" means. It
 *   was hard-coded to Europe/London in a fixture, which is wrong for every
 *   business we onboard outside it, and it is unambiguously theirs to set.
 *
 *   WHO UNOWNED THREADS GO TO answers the complaint Today raises on its own
 *   second tile: a thread with nobody's name against it is the one that
 *   falls through. "Nobody" stays the default, because some teams genuinely
 *   want a queue picked up rather than handed out, and because switching
 *   auto-assignment on by itself would be a silent change of behaviour.
 *
 * The identity rows stay, read-only, and are now honest about why: a
 * business name on an invoice is not a field to let somebody edit on a
 * Tuesday. What they gained is a line saying who to ask.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, label, loading, form, field, select, toast, note, blockWhen,
} from '/shared/ui.js';
import { facts } from '/shared/shell.js';
import { unsaved } from '/shared/unsaved.js';

page({ portal: 'enterprise', title: 'Settings', subtitle: 'How this business is set up.' },
  async ({ host, me }) => {
    const canEdit = me.permissions.includes('enterprise.manage');

    await loading(host, () => data.settings.get(), (s) => {
      mount(host, [
        /*
         * ──────────────────────────────────────────────────────────────────
         * TWO CARDS SIDE BY SIDE, BECAUSE NEITHER OF THEM IS 1,136px WIDE.
         *
         * Measured rather than guessed, with `a6-measure.probe.html`: the
         * ink in the first card reached 501px of a 1,094px content box and
         * the ink in the second reached 378px — 45% and 34%. The widths were
         * not a decision; they were what a block element does when nothing
         * stops it, and the thing a reader sees is six hundred pixels of
         * nothing to the right of every sentence on the screen.
         *
         * The fix is not to narrow the cards and leave the column half
         * empty. It is to put something in the space: the verbs on the left,
         * the identity that explains them on the right, which is the shape
         * of every settings screen that was designed rather than stacked.
         *
         * `align-items: start` because the two are not the same height and
         * never will be — a stretched three-row fact list with a hundred and
         * eighty pixels of blank under it reads as a card that failed to
         * load. The gap is the page stack's own `--space-12`, so two cards
         * beside each other sit the same distance apart as two cards above
         * and below each other; `--gap` would have made the pair read as one
         * card split in half.
         *
         * `.split` AND NOT `.cols-2`, measured both ways. Two equal columns
         * left the form at 95% of its half and the three facts at 57% of
         * theirs — the same lopsidedness as before, only smaller. The 1.6:1
         * ratio puts both at about three quarters full, which is what the
         * ratio is for: these two are not peers, and a layout that pretends
         * they are has to leave the difference somewhere.
         *
         * `.grid.split` collapses to one column at 860px on its own.
         * ──────────────────────────────────────────────────────────────────
         */
        el('div.grid.split', { style: 'gap: var(--space-12); align-items: start' }, [
          card('How this business works',
            'Two settings, both of them underneath something you have already seen.',
            canEdit ? settingsForm(s) : readOnly(s)),

          card('This business', 'Set when you were onboarded. Ask Help if any of it is wrong.', facts([
            ['Name', me.enterprise.name],
            /* Kept, and renamed. This is not an internal id leaking onto a
             * screen — it is the first thing support asks for, and somebody
             * who cannot find it is somebody who cannot be helped quickly. */
            ['Reference for support', el('span.mono', me.enterprise.refId)],
            ['Status', label(me.enterprise.status)],
          ])),
        ]),
      ]);
    });

    function settingsForm(s) {
      const says = el('span.hint');
      const owners = [
        { value: '', text: 'Nobody — they wait to be picked up' },
        ...s.assignable.map((p) => ({ value: p.refId, text: p.name })),
      ];

      const node = form([
        field('Time zone',
          select('timezone', s.timezones.map((z) => ({ value: z, text: z.replace('_', ' ') })), s.timezone),
          'Every clock in the product reads this: when quiet hours start, which day a reading '
          + 'belongs to, and what “waiting two days” means.'),

        field('New conversations with nobody on them go to',
          select('defaultOwnerRefId', owners, s.defaultOwnerRefId ?? ''),
          'Today counts these on its second tile, because a conversation with no name against it is the '
          + 'one that falls through. Anyone can reassign afterwards, and it is recorded either way.'),

        el('div.row', [
          el('button', { type: 'submit', text: 'Save' }),
          says,
        ]),
      ], async (values) => {
        try {
          await data.settings.save({
            timezone: values.timezone,
            defaultOwnerRefId: values.defaultOwnerRefId || null,
          });
          toast('Saved.');
          /* What is on screen IS what is stored now, so the button goes back
           * to offering nothing and the line stops claiming there is
           * something outstanding. */
          guard.settle();
          /*
           * THE ORDERING TRAP THAT USED TO BE HERE IS GONE WITH `disabled`.
           *
           * `form()` disables its own submit button while the save is out
           * and re-enables it in a `finally` that runs after this handler
           * returns, so telling the button here — when telling it meant
           * setting `.disabled` — was immediately undone, and it sat there
           * offering to save what it had just saved. That needed a
           * `setTimeout(retell, 0)` to land on a later turn of the loop.
           *
           * `blockWhen` writes `aria-disabled` and a class, which `form()`
           * never touches, so the two no longer argue and the hop through
           * the task queue is not needed. One less piece of timing nobody
           * could have guessed at from the call site.
           */
          retell();
        } catch (error) {
          toast(error.message || 'That did not save.', 'bad');
        }
      });

      /*
       * \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
       * A SAVE BUTTON THAT WAS ALWAYS OFFERING TO SAVE NOTHING.
       *
       * Two selects and a permanently live Save: pressing it on an untouched
       * screen wrote the same two values back, said \u201cSaved.\u201d, and put a row
       * in the activity log saying somebody changed the business settings.
       * That is a record of something that did not happen, on the one screen
       * whose whole job is to be the record of what the business chose.
       *
       * So the button offers only what there is.
       *
       * BUT NOT BY BEING DISABLED, which is how it was first written and is
       * the thing this rewrite is about. `button.disabled = !dirty` takes
       * the control out of the tab order, out of hover, and out of the
       * accessibility tree's reach for anything that would explain it — so
       * the one question a grey Save provokes, "why not?", is the one
       * question it has made itself incapable of answering. A keyboard
       * operator tabbing through this form does not even find the button to
       * ask.
       *
       * `blockWhen` is the replacement: `aria-disabled`, still focusable,
       * still hoverable, the handler stopped before it runs, and the reason
       * said out loud when somebody presses it anyway. The reason names the
       * MOVE rather than the fault — "change one of these two" is something
       * a person can go and do; "nothing has changed" is a description of
       * their own screen handed back to them.
       *
       * The line beside the button still carries the state in words, and
       * that ordering is deliberate: the sentence is the signal, the
       * button's own de-emphasis is the second and redundant one.
       *
       * THE SAME COMPARISON GUARDS THE EXIT. Changing a time zone and then
       * clicking Inbox used to take the change with it, silently; now the
       * browser asks, from the same `dirty` the button reads, so the two
       * can never disagree about whether there is anything outstanding.
       * \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
       */
      const guard = unsaved(node, { what: 'these settings' });
      const saveButton = node.querySelector('button[type=submit]');
      const retell = guard.watch((dirty) => {
        blockWhen(saveButton, dirty ? null
          : 'Change the time zone, or who unowned conversations go to, and then save.');
        says.textContent = dirty
          ? 'Not saved yet.'
          : 'Nothing changed yet.';
      });
      return node;
    }

    /* Somebody without the permission still needs to know what the settings
     * ARE. "You cannot change this" and "you cannot see this" are different
     * answers, and showing the blank one is how people end up asking support
     * what their own time zone is. */
    function readOnly(s) {
      const owner = s.assignable.find((p) => p.refId === s.defaultOwnerRefId);
      return el('div', [
        facts([
          ['Time zone', s.timezone.replace('_', ' ')],
          ['Unowned conversations go to', owner ? owner.name : 'Nobody — they wait to be picked up'],
        ]),
        note('info', 'Changing these needs the business-settings permission. An owner can give it to you.'),
      ]);
    }
  });
