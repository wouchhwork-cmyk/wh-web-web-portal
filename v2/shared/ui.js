/**
 * DOM helpers. Not a framework and not on the way to becoming one.
 *
 * v1 built its screens with template strings and innerHTML, which worked until
 * a customer's display name contained a '<'. Everything here sets `textContent`,
 * so page data can never become page markup — the one correctness property
 * worth having in a prototype, because the data it will eventually render is
 * written by members of the public.
 */

/**
 * el('tr.clickable', { onclick }, [ el('td', 'text') ])
 *
 * The tag string carries classes so call sites read like the markup they make.
 */
export function el(spec, attrs, children) {
  const [tag, ...classes] = String(spec).split('.');
  const node = document.createElement(tag || 'div');
  if (classes.length) node.className = classes.join(' ');

  /*
   * el('td', 'text'), el('td', [kids]) and el('table', tbody) are all common
   * enough to allow. The Node case is not a nicety: without it a single child
   * node lands where the attributes belong, Object.entries finds nothing on it
   * and the child is DROPPED — a whole block vanishing with no error anywhere.
   */
  if (typeof attrs === 'string' || typeof attrs === 'number') {
    node.textContent = String(attrs);
    attrs = undefined;
  } else if (Array.isArray(attrs) || attrs instanceof Node) {
    children = attrs;
    attrs = undefined;
  }

  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'text') node.textContent = String(value);
    else if (key === 'html') node.innerHTML = value; // only for literals we wrote
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2), value);
    } else if (key === 'class') node.className = [node.className, value].filter(Boolean).join(' ');
    else node.setAttribute(key, value === true ? '' : String(value));
  }

  for (const child of [].concat(children || [])) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function mount(target, ...nodes) {
  const host = typeof target === 'string' ? document.querySelector(target) : target;
  host.replaceChildren(...nodes.flat().filter(Boolean));
  return host;
}

/* --- formatting ---------------------------------------------------------- */

/*
 * Every timestamp the API returns is UTC. Rendering it in the browser's zone is
 * correct; rendering it without saying which zone is how a support call goes
 * wrong, so the full value stays in the title attribute.
 */
export function when(value) {
  if (!value) return '—';
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return String(value);
  const minutes = Math.round((Date.now() - at.getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)}h ago`;
  if (minutes < 60 * 24 * 7) return `${Math.round(minutes / 1440)}d ago`;
  return at.toLocaleDateString();
}

export function stamp(value) {
  if (!value) return '—';
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? String(value) : at.toLocaleString();
}

export function time(value) {
  const node = el('span', { text: when(value) });
  if (value) node.title = stamp(value);
  return node;
}

/** 'needs_human' -> 'Needs human'. The API speaks snake_case; people do not. */
export function label(value) {
  if (value === null || value === undefined || value === '') return '—';
  const words = String(value).replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function count(n) {
  return typeof n === 'number' ? n.toLocaleString() : '—';
}

/* --- primitives ---------------------------------------------------------- */

/*
 * One place that decides what a status looks like. Scattering this is how
 * 'active' ends up green on one screen and grey on the next.
 */
const TONES = {
  good: ['active', 'connected', 'done', 'resolved', 'sent', 'live', 'enabled', 'healthy', 'ok'],
  warn: ['pending', 'queued', 'in_progress', 'processing', 'paused', 'draft', 'needs_human'],
  bad: ['failed', 'error', 'disabled', 'revoked', 'suspended', 'disconnected', 'expired'],
};

export function badge(value, tone) {
  const key = String(value ?? '').toLowerCase();
  const resolved =
    tone || Object.keys(TONES).find((name) => TONES[name].includes(key)) || '';
  return el(`span.badge${resolved ? '.' + resolved : ''}`, label(value));
}

/**
 * columns: [{ head, cell(row), class }]
 * A column's `cell` may return a string or a node; both are appended safely.
 */
export function table(columns, rows, options = {}) {
  const head = el('thead', [
    el(
      'tr',
      columns.map((c) => el(`th${c.class ? '.' + c.class : ''}`, c.head)),
    ),
  ]);

  if (!rows.length) {
    return el('div', [
      el('table', [head]),
      el('div.empty', options.empty || 'Nothing here yet.'),
    ]);
  }

  const body = el(
    'tbody',
    rows.map((row) => {
      const tr = el(`tr${options.onRow ? '.clickable' : ''}`, {
        onclick: options.onRow ? () => options.onRow(row) : undefined,
      });
      for (const c of columns) {
        const value = c.cell(row);
        tr.append(el(`td${c.class ? '.' + c.class : ''}`, value instanceof Node ? [value] : String(value ?? '—')));
      }
      return tr;
    }),
  );
  return el('table', [head, body]);
}

export function card(title, hint, body) {
  return el('section.card', [
    title ? el('h2', title) : null,
    hint ? el('p.hint', hint) : null,
    ...[].concat(body || []),
  ]);
}

export function stat(key, value) {
  return el('div.stat', [el('div.n', count(value)), el('div.k', key)]);
}

export function note(tone, text) {
  return el(`div.note.${tone}`, text);
}

export function field(labelText, control, help) {
  const id = control.id || `f${Math.random().toString(36).slice(2, 8)}`;
  control.id = id;
  return el('div.field', [
    el('label', { for: id, text: labelText }),
    control,
    help ? el('div.help', help) : null,
  ]);
}

export function input(name, attrs = {}) {
  return el('input', { name, ...attrs });
}

export function select(name, options, value) {
  const node = el('select', { name });
  for (const option of options) {
    const { value: v, text } = typeof option === 'string' ? { value: option, text: label(option) } : option;
    node.append(el('option', { value: v, text, selected: v === value }));
  }
  if (value !== undefined) node.value = value;
  return node;
}

export function button(text, onclick, variant) {
  return el(`button${variant ? '.' + variant : ''}`, { text, onclick, type: 'button' });
}

/**
 * A form whose submit handler gets a plain object of its named fields.
 *
 * Trimmed on the way out. The API trims too — this is so the screen agrees
 * with it about whether a field is empty before it asks.
 */
export function form(children, onSubmit) {
  const node = el('form', { onsubmit: (e) => { e.preventDefault(); onSubmit(read(node), node); } }, children);
  return node;
}

export function read(formNode) {
  const out = {};
  for (const control of formNode.querySelectorAll('[name]')) {
    out[control.name] =
      control.type === 'checkbox'
        ? control.checked
        : typeof control.value === 'string'
          ? control.value.trim()
          : control.value;
  }
  return out;
}

/* --- feedback ------------------------------------------------------------ */

export function toast(text, tone = 'good') {
  const node = el(`div.note.${tone}`, text);
  Object.assign(node.style, {
    position: 'fixed', top: '14px', left: '50%', transform: 'translateX(-50%)',
    zIndex: '100', boxShadow: '0 4px 16px rgba(0,0,0,.12)',
  });
  document.body.append(node);
  setTimeout(() => node.remove(), 3200);
}

/**
 * Ask before doing something that cannot be taken back.
 *
 * A REAL DIALOG, NOT `confirm()`. The native one is a grey browser chrome bar
 * that cannot hold a sentence worth reading, renders differently on every
 * platform, and — the part that matters — blocks the whole tab, so nothing
 * behind it can finish rendering while it is open. `<dialog>` gives the two
 * things that made `confirm()` worth using anyway, focus trapping and Escape,
 * without any of that.
 *
 * Resolves true only on the confirm button. Escape, the backdrop and Cancel
 * all resolve false, because every route out of a dialog that is not the
 * button must mean no.
 */
export function confirmDialog({ title, body, confirmText = 'Confirm', cancelText = 'Cancel', tone = 'danger' }) {
  return new Promise((resolve) => {
    const lines = [].concat(body || []);
    const confirmButton = el(`button${tone ? '.' + tone : ''}`, { type: 'button', text: confirmText });
    const cancelButton = el('button.quiet', { type: 'button', text: cancelText });

    const dialog = el('dialog.modal', [
      el('h2', title),
      ...lines.map((line) => (line instanceof Node ? line : el('p', line))),
      el('div.row.modal-actions', [confirmButton, cancelButton]),
    ]);

    /*
     * EVERY WAY OUT GOES THROUGH ONE FUNCTION, and none of them waits on the
     * `close` event. Hanging the promise off `close` alone looked tidier and
     * silently never resolved under a headless Chrome — leaving the caller
     * awaiting forever and the dialog stuck on screen. A promise that may
     * never settle is a worse bug than a line of repetition, so the paths
     * resolve themselves and `close` is only a backstop for a route out that
     * is not one of them.
     */
    let settled = false;
    const finish = (answer) => {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(answer);
    };

    confirmButton.onclick = () => finish(true);
    cancelButton.onclick = () => finish(false);
    /* Clicking the backdrop lands on the dialog element itself, never on its
     * children — so this is a backdrop click and not a stray one inside. */
    dialog.onclick = (event) => { if (event.target === dialog) finish(false); };
    /* Escape. Cancelled so the browser does not also close it from under the
     * handler, which would run `finish` twice on two different paths. */
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); finish(false); });
    dialog.addEventListener('close', () => finish(false));

    document.body.append(dialog);
    dialog.showModal();
    /* The safe button, not the dangerous one, holds the focus a stray Enter
     * would land on. */
    cancelButton.focus();
  });
}

/**
 * Renders a loader, awaits the promise, then renders the result — or the error.
 *
 * Failure is a first-class state here because of what this prototype is for:
 * when the fixtures are swapped for the API, most of what we will be looking at
 * IS the failure, and a screen that renders a blank div on a 403 teaches us
 * nothing.
 */
export async function loading(host, work, render) {
  mount(host, el('div.empty', 'Loading…'));
  try {
    render(await work());
  } catch (err) {
    mount(host, note('bad', err?.message || 'Something went wrong.'));
    console.error(err);
  }
}

/* --- proportion meter ----------------------------------------------------- */

/**
 * A part-to-whole bar: one row of segments, one row of named counts.
 *
 * COLOUR IS NEVER THE ONLY ENCODING. Every segment is named and counted in the
 * legend beneath it, so the bar is a shape you can scan and the legend is the
 * answer. That matters here beyond principle: the two colours that carry the
 * most weight are the good green and the bad red, and under deuteranopia they
 * separate by ΔE 6.2 — legible only because the labels, the 2px gaps and the
 * texture on `unclear` are doing the work alongside the hue.
 *
 * `tone` is a STATUS, not a series index: good / bad / warn / flat / unknown /
 * accent. Status colours are reserved and never recycled as "the fourth
 * colour", which is why this takes a tone name rather than a palette slot.
 *
 * Zero-count segments are dropped from the bar and kept in the legend. A
 * sliver one pixel wide is a lie about a category that has nothing in it, but
 * "unhappy 0" is worth reading.
 */
export function meter(segments) {
  const total = segments.reduce((sum, s) => sum + s.count, 0);

  return el('div.meter', [
    el('div.meter-bar', { role: 'img', 'aria-label': segments.map((s) => `${s.label} ${s.count}`).join(', ') },
      total === 0
        ? [el('div.meter-seg.flat', { style: 'flex:1' })]
        : segments.filter((s) => s.count > 0).map((s) =>
            el(`div.meter-seg.${s.tone || 'flat'}`, {
              style: `flex:${s.count}`,
              title: `${s.label}: ${s.count} of ${total}`,
            }))),

    el('ul.meter-key', segments.map((s) =>
      el('li', [
        el(`span.meter-dot.${s.tone || 'flat'}`, { 'aria-hidden': 'true' }),
        el('span.meter-label', s.label),
        el('span.meter-count', String(s.count)),
      ]))),
  ]);
}
