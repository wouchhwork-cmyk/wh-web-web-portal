/**
 * ──────────────────────────────────────────────────────────────────────────
 * WORK THAT IS NOT SAVED YET, AND THE TWO WAYS A PRODUCT LOSES IT.
 *
 * Somebody writes four careful sentences into the saved-reply editor — the
 * wording six colleagues will send under the business's name — and then does
 * one of two ordinary things:
 *
 *   THEY GO SOMEWHERE ELSE IN THE PRODUCT. Every screen here is a real page
 *   behind a real link, so clicking "Inbox" in the sidebar is a navigation
 *   and the form is gone. Nothing asked, nothing said.
 *
 *   THEY PRESS CANCEL, OR OPEN ANOTHER ROW. One editor at a time is the
 *   right rule; silently throwing away what is in the open one to honour it
 *   is not. "Cancel" on a blank form means "never mind" and on a written one
 *   means "delete the last ten minutes", and the button could not tell the
 *   difference.
 *
 * Both are the same fault — the screen knows the form is dirty and says
 * nothing — so both are fixed in one place rather than per screen, because
 * the per-screen version is how one of the six forms ends up without it.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHAT DIRTY MEANS HERE.
 *
 * What is on the screen now, against what was on it when the form was built.
 * Not "has anybody typed": typing a word and deleting it again leaves nothing
 * to lose, and a product that warns about it teaches people to dismiss the
 * warning. Values are compared after the same trim `read()` applies, so
 * trailing whitespace is not a change either.
 *
 * Some state a form holds is not in a `[name]` control — the saved-reply
 * editor's "who can use this" is a radiogroup of buttons, held in a closure.
 * `extra` is the hook for exactly that, and it is a function rather than a
 * value because it is read at comparison time, not at setup time.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE BROWSER'S HALF OF THIS IS DELIBERATELY NOT OURS.
 *
 * `beforeunload` shows the browser's own wording, not ours, and no amount of
 * asking changes it. That is the right trade: it is the only thing that can
 * stop a navigation we do not control — a sidebar link, a typed URL, a closed
 * tab — and a dialog we drew could not. Chrome also only honours it after the
 * person has genuinely interacted with the page, which is a protection
 * against pages that trap you rather than something to work around.
 *
 * In-app discards are ours, and those get our words and the real question.
 * ──────────────────────────────────────────────────────────────────────────
 */
import { confirmDialog } from '/shared/ui.js';

/** Everything the form holds, flattened into one comparable string. */
function stateOf(node, extra) {
  const parts = [];
  for (const control of node.querySelectorAll('[name]')) {
    const value = control.type === 'checkbox'
      ? control.checked
      : typeof control.value === 'string'
        ? control.value.trim()
        : control.value;
    parts.push([control.name, value]);
  }
  /*
   * SORTED, because the order `querySelectorAll` walks is document order and
   * a form that re-renders a section puts its controls back in a different
   * place without anybody changing a value.
   */
  parts.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  return JSON.stringify([parts, extra ? extra() : null]);
}

/**
 * Guards one form against losing what is typed into it.
 *
 * @param {HTMLElement} node   the form, already built and holding its initial values
 * @param {object} [options]
 * @param {() => unknown} [options.extra]  state the form holds outside its named controls
 * @param {string} [options.what]          what is unsaved, for our own dialog: "this reply"
 */
export function unsaved(node, { extra = null, what = 'this' } = {}) {
  let base = stateOf(node, extra);
  let live = true;

  /*
   * A FORM THAT HAS LEFT THE DOCUMENT HAS NOTHING TO LOSE. The screens here
   * redraw by replacing their contents, so a guard whose form was replaced is
   * still holding a `beforeunload` listener over a node nobody can see. It
   * reports clean from that moment, and the listener goes on the next check,
   * so a screen that forgets to release one cannot block the browser forever.
   */
  const dirty = () => live && node.isConnected && stateOf(node, extra) !== base;

  const onLeave = (event) => {
    if (!node.isConnected) { release(); return; }
    if (!dirty()) return;
    event.preventDefault();
    /* Still read by browsers that ignore `preventDefault` here. The string
     * itself is never shown — every browser substitutes its own wording. */
    event.returnValue = '';
  };

  function release() {
    live = false;
    window.removeEventListener('beforeunload', onLeave);
  }

  window.addEventListener('beforeunload', onLeave);

  return {
    dirty,

    /** After a save went through: what is on screen IS what is stored now. */
    settle() { base = stateOf(node, extra); },

    release,

    /**
     * Calls `fn(dirty)` whenever anything in the form changes — for a Save
     * button that should not offer to save what nobody has changed.
     */
    watch(fn) {
      const tell = () => fn(dirty());
      node.addEventListener('input', tell);
      node.addEventListener('change', tell);
      tell();
      return tell;
    },

    /**
     * For a discard we control: Cancel, or opening a different row. Resolves
     * true if it is safe to go on — either nothing was typed, or they said so.
     */
    async confirmDiscard({
      title = 'Leave this without saving?',
      body = null,
      confirmText = 'Discard it',
    } = {}) {
      if (!dirty()) return true;
      const said = await confirmDialog({
        title,
        body: body ?? [
          `You have changes to ${what} that have not been saved.`,
          'Leaving now loses them. Nothing else changes.',
        ],
        confirmText,
        cancelText: 'Keep editing',
        tone: 'danger',
      });
      if (said) release();
      return said;
    },
  };
}
