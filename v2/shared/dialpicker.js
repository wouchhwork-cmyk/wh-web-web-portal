/**
 * A country picker you can type into.
 *
 * WHY NOT A `<select>`. A native select cannot hold a search box, and with 245
 * countries in it the only way to reach Zimbabwe is to scroll or to know that
 * type-ahead matches the start of the name. Somebody looking for "UK" never
 * finds "United Kingdom" that way, and somebody who knows their dial code and
 * not their country's English name never finds it at all. So this matches on
 * name, ISO code and dial digits at once.
 *
 * WHAT IT SUBMITS IS A HIDDEN INPUT, not the text box. The text box is a
 * filter and holds whatever somebody typed, including nonsense; the hidden
 * input holds an ISO code that came from the list and nothing else. That
 * separation is what makes it impossible to submit a country that does not
 * exist — the usual bug in a hand-rolled combobox is reading the search field.
 *
 * The search field deliberately has NO `name`: `read()` collects every named
 * control in a form, and a filter string is not part of the answer.
 */

import { el } from './ui.js';
import { DIAL_CODES } from './data/dial-codes.js';

const byCode = new Map(DIAL_CODES.map((c) => [c.code, c]));

/** "+91 India", the one label used in the button and the list alike. */
function labelOf(country) {
  return `${country.dial} ${country.name}`;
}

/**
 * What the closed button shows — and the caret is the load-bearing part.
 *
 * Without it this reads as a label, not a control. The first person to see it
 * asked why there was only one country: a native `<select>` carries an arrow
 * the platform draws for free, and a button styled like a field has to draw
 * its own or nothing says it opens.
 */
function face(country) {
  return [
    el('span.dial-code', country.dial),
    el('span.dial-name', country.name),
    el('span.dial-caret', { 'aria-hidden': 'true' }, '▾'),
  ];
}

export function dialPicker({ name = 'countryCode', value = 'IN' } = {}) {
  const chosen = byCode.get(value) || DIAL_CODES[0];

  const hidden = el('input', { type: 'hidden', name, value: chosen.code });
  const toggle = el('button.dial-toggle', {
    type: 'button',
    'aria-haspopup': 'listbox',
    'aria-expanded': 'false',
    title: 'Choose a country',
  }, face(chosen));

  const search = el('input.dial-search', {
    type: 'text',
    placeholder: 'Search country or code',
    autocomplete: 'off',
    'aria-label': 'Search countries',
  });
  const list = el('ul.dial-list', { role: 'listbox' });
  const panel = el('div.dial-panel', { hidden: true }, [search, list]);
  const root = el('div.dialpick', [hidden, toggle, panel]);

  let shown = DIAL_CODES;
  let active = 0;

  function paint() {
    list.replaceChildren(
      ...shown.map((country, index) =>
        el(`li.dial-option${index === active ? '.on' : ''}`, {
          role: 'option',
          'aria-selected': country.code === hidden.value ? 'true' : 'false',
          'data-code': country.code,
          onmousedown: (event) => {
            /* mousedown, not click: the panel closes on blur, and a click
             * fires after blur has already torn the list down. */
            event.preventDefault();
            choose(country);
          },
          onmousemove: () => {
            if (active === index) return;
            active = index;
            paint();
          },
        }, labelOf(country)),
      ),
    );
    if (shown.length === 0) list.append(el('li.dial-empty', 'No country matches that.'));
    list.children[active]?.scrollIntoView({ block: 'nearest' });
  }

  function filter(term) {
    const q = term.trim().toLowerCase();
    const digits = q.replace(/[^0-9]/g, '');
    shown = !q
      ? DIAL_CODES
      : DIAL_CODES.filter((country) =>
          country.name.toLowerCase().includes(q) ||
          country.code.toLowerCase() === q ||
          (digits && country.dial.slice(1).startsWith(digits)));
    active = 0;
    paint();
  }

  function open() {
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    search.value = '';
    filter('');
    active = Math.max(0, shown.findIndex((c) => c.code === hidden.value));
    paint();
    search.focus();
  }

  function close() {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }

  function choose(country) {
    hidden.value = country.code;
    toggle.replaceChildren(...face(country));
    close();
    toggle.focus();
  }

  /*
   * OPENS ON mousedown, LIKE A NATIVE SELECT — and `preventDefault` keeps the
   * focus off the button, because the thing that should have focus once it is
   * open is the search box.
   *
   * `click` stays as a fallback for anything that delivers one without a
   * mousedown first, guarded by a timestamp so a normal press does not run
   * both handlers and toggle the panel twice — open, then shut, which looks
   * exactly like a control that does not work.
   */
  let handledAt = 0;

  function toggleOpen() {
    handledAt = Date.now();
    if (panel.hidden) open();
    else close();
  }

  toggle.onmousedown = (event) => {
    event.preventDefault();
    toggleOpen();
  };
  toggle.onclick = (event) => {
    event.preventDefault();
    if (Date.now() - handledAt > 400) toggleOpen();
  };
  /* Tab lands on the button; Enter, Space or Down opens it from there. */
  toggle.onkeydown = (event) => {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    if (panel.hidden) open();
  };

  search.oninput = () => filter(search.value);

  search.onkeydown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!shown.length) return;
      active = (active + (event.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length;
      paint();
      return;
    }
    if (event.key === 'Enter') {
      /* The panel sits inside a form. Without this, Enter submits it with
       * whatever is in the search box treated as a decision nobody made. */
      event.preventDefault();
      if (shown[active]) choose(shown[active]);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      toggle.focus();
    }
  };

  /*
   * Closing on focusout rather than on a document click: it covers tabbing
   * away as well as clicking away, and cannot be defeated by a click that
   * stops propagation.
   *
   * `relatedTarget` AND NOT `document.activeElement`. During a focusout the
   * active element is frequently `body` — focus has left one node and not yet
   * landed on the next — so the activeElement test reads "focus went outside"
   * for a move INSIDE the picker and shuts the panel the instant somebody
   * clicks the search box. `relatedTarget` is the node receiving focus, which
   * is the question actually being asked.
   */
  root.addEventListener('focusout', (event) => {
    if (!root.contains(event.relatedTarget)) close();
  });

  return root;
}
