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
  el, mount, card, label, loading, form, field, select, toast, note,
} from '/shared/ui.js';
import { facts } from '/shared/shell.js';
import { unsaved } from '/shared/unsaved.js';

page({ portal: 'enterprise', title: 'Settings', subtitle: 'How this business is set up.' },
  async ({ host, me }) => {
    const canEdit = me.permissions.includes('enterprise.manage');

    await loading(host, () => data.settings.get(), (s) => {
      mount(host, [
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
           * AFTER `form()` HAS PUT ITS OWN BUTTON BACK, not before.
           *
           * `form()` disables the submit button while the save is out and
           * re-enables it in a `finally` that runs after this handler
           * returns — so settling here and telling the button here left it
           * alive again, offering to save what it had just saved. A later
           * turn of the loop is the only ordering that holds, and it is one
           * line rather than a change to the shared helper that six other
           * forms are relying on.
           */
          setTimeout(retell, 0);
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
       * So the button offers only what there is: disabled until one of the
       * two values differs from what was loaded, and disabled again the
       * moment a save makes them match. A disabled button with no reason
       * beside it is its own small cruelty, so the line next to it says
       * which of the two states this is \u2014 the words carry it, and the
       * button's own state is the second, redundant signal.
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
        saveButton.disabled = !dirty;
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
