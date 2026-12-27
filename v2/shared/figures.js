/**
 * ──────────────────────────────────────────────────────────────────────────
 * THE DIAGRAMS ON THE PUBLIC PAGES.
 *
 * INLINE SVG, NOT AN <img>. The landing page's four banners are files,
 * because they sit on their own ink ground and never change colour. These do
 * not: they sit on the page, beside the words, in whichever theme the reader
 * chose. An `<img>` cannot read `--ink` or `--accent`, so a file would mean
 * two files per figure and a third the day a token moves. Written into the
 * document, the same markup draws grey-on-white and grey-on-black, and the
 * accent is the accent.
 *
 * EVERY FIGURE IS THE SENTENCE BESIDE IT, DRAWN. Not decoration: the Eye
 * figure is one message with three readings hanging off it, which is exactly
 * what the paragraph claims, and the Pass figure is one account with four
 * keys of which one is turned. If the copy changed and the drawing did not,
 * the drawing would be lying, which is worse than a blank column.
 *
 * `aria-hidden`, always. Each one restates its own paragraph; read aloud it
 * would be the paragraph twice. The words carry it \u2014 see the house rule at
 * the head of icons.js.
 * ──────────────────────────────────────────────────────────────────────────
 */

const NS = 'http://www.w3.org/2000/svg';

/*
 * Stroke weights, as a set rather than as numbers sprinkled through the
 * paths. 1.5 is the line everything is drawn in; 2 is the one line in each
 * figure that is being pointed at.
 */
const THIN = 1.25;
const LINE = 1.5;
const MARK = 2;

function svg(viewBox, body, cls) {
  const node = document.createElementNS(NS, 'svg');
  node.setAttribute('viewBox', viewBox);
  node.setAttribute('fill', 'none');
  node.setAttribute('class', `figure ${cls}`.trim());
  node.setAttribute('aria-hidden', 'true');
  node.setAttribute('focusable', 'false');
  node.innerHTML = body;
  return node;
}

/*
 * THE EYE: one message, read three ways.
 *
 * A bubble on the left, three labelled readings on the right, and a bracket
 * joining them \u2014 the point being that the three come off ONE message rather
 * than being three separate things somebody has to look up. The middle
 * reading is the accented one because the middle one is the example: a mood
 * belongs to a message, at a moment.
 */
function eyeFigure() {
  const row = (y, w, on) => {
    const ink = on ? 'var(--accent)' : 'var(--line-strong)';
    return `
    <rect x="236" y="${y}" width="${w}" height="30" rx="8"
      stroke="${ink}" stroke-width="${on ? MARK : LINE}" />
    <line x1="252" y1="${y + 15}" x2="${236 + w - 46}" y2="${y + 15}"
      stroke="${ink}" stroke-width="${THIN}" stroke-linecap="round" />
    <circle cx="${236 + w - 28}" cy="${y + 15}" r="4"
      stroke="${ink}" stroke-width="${THIN}" />`;
  };

  return svg('0 0 420 300', `
    <!-- the message -->
    <rect x="18" y="104" width="150" height="86" rx="14"
      stroke="var(--ink-faint)" stroke-width="${MARK}" />
    <line x1="40" y1="130" x2="146" y2="130" stroke="var(--ink-faint)" stroke-width="${LINE}" stroke-linecap="round" />
    <line x1="40" y1="148" x2="128" y2="148" stroke="var(--ink-faint)" stroke-width="${LINE}" stroke-linecap="round" />
    <line x1="40" y1="166" x2="100" y2="166" stroke="var(--ink-faint)" stroke-width="${LINE}" stroke-linecap="round" />
    <path d="M44 190 L44 206 L62 190" stroke="var(--ink-faint)" stroke-width="${MARK}" stroke-linejoin="round" />

    <!-- the bracket: three readings, one message -->
    <path d="M168 147 H200 M200 80 V214 M200 80 H224 M200 147 H224 M200 214 H224"
      stroke="var(--line-strong)" stroke-width="${THIN}" stroke-linecap="round" />

    ${row(65, 166, false)}
    ${row(132, 166, true)}
    ${row(199, 166, false)}
  `, 'figure-eye');
}

/*
 * THE PASS: one account, four doors, one key.
 *
 * The account is the ring at the left; the four bars are the four surfaces
 * (messages, comments, posting, the profile). One is open and three are shut,
 * which is the whole product in one picture \u2014 a pass is per surface, so
 * handing somebody the messages does not hand them the account.
 */
function passFigure() {
  const door = (y, open) => `
    <rect x="212" y="${y}" width="186" height="40" rx="10"
      stroke="${open ? 'var(--accent)' : 'var(--line-strong)'}" stroke-width="${open ? MARK : LINE}" />
    <line x1="236" y1="${y + 20}" x2="${open ? 330 : 300}" y2="${y + 20}"
      stroke="${open ? 'var(--accent)' : 'var(--line-strong)'}" stroke-width="${THIN}" stroke-linecap="round" />
    ${open
      ? `<path d="M352 ${y + 14} l7 7 l-7 7" stroke="var(--accent)" stroke-width="${MARK}" stroke-linecap="round" stroke-linejoin="round" />`
      : `<rect x="352" y="${y + 13}" width="14" height="14" rx="3" stroke="var(--line-strong)" stroke-width="${THIN}" />
         <path d="M355.5 ${y + 13} v-4 a3.5 3.5 0 0 1 7 0 v4" stroke="var(--line-strong)" stroke-width="${THIN}" />`}`;

  return svg('0 0 420 300', `
    <!-- the account -->
    <circle cx="62" cy="150" r="34" stroke="var(--ink-faint)" stroke-width="${MARK}" />
    <circle cx="62" cy="140" r="11" stroke="var(--ink-faint)" stroke-width="${LINE}" />
    <path d="M44 170 a18 18 0 0 1 36 0" stroke="var(--ink-faint)" stroke-width="${LINE}" stroke-linecap="round" />

    <!-- one line out per surface -->
    <path d="M96 150 H150 M150 48 V252 M150 48 H206 M150 116 H206 M150 184 H206 M150 252 H206"
      stroke="var(--line-strong)" stroke-width="${THIN}" stroke-linecap="round" />

    ${door(28, true)}
    ${door(96, false)}
    ${door(164, false)}
    ${door(232, false)}
  `, 'figure-pass');
}

const FIGURES = { eye: eyeFigure, pass: passFigure };

/**
 * @param {'eye'|'pass'} name
 */
export function figure(name) {
  const make = FIGURES[name];
  /* Same rule as a missing icon: a hole you can see beats a hole you cannot.
   * An empty column on a marketing page is the kind of thing that ships. */
  if (!make) return svg('0 0 420 300', `<rect x="2" y="2" width="416" height="296" rx="12"
    stroke="var(--bad)" stroke-width="2" stroke-dasharray="6 4" />`, 'figure-missing');
  return make();
}
