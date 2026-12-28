/**
 * The stylesheet, checked for one specific shape of wreckage.
 *
 * DELETE A SELECTOR AND LEAVE ITS BODY, and nothing anywhere complains. The
 * braces still balance. The file still loads. Every rule before it still
 * works. What happens is this: the CSS parser, finding declarations where a
 * selector should be, consumes them as a prelude and keeps reading until it
 * meets a `{` — which belongs to the NEXT rule. It takes that rule's block as
 * the body of the broken one, decides the prelude is not a valid selector,
 * and throws the whole thing away. The rule that is lost is not the one you
 * damaged. It is the one after it, and it vanishes in silence.
 *
 * That is how `.chat` — the DM thread container, a screen that had been
 * reviewed and screenshotted — lost its padding and its gap without a single
 * check noticing, for one commit, because a rule twenty lines above it had
 * had its selector removed.
 *
 * So: walk the file, and flag any rule whose prelude contains a `;` or a `}`.
 * No selector may contain either, which makes it a cheap and exact test. The
 * one exception is a statement at-rule — `@import …;` — which is a whole rule
 * with no block, and is skipped.
 *
 *   node tools/css.mjs v2
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const root = process.argv[2] || '.';

/* Comments blanked rather than cut, so reported line numbers stay true. */
const decomment = (text) => text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));

function orphans(css) {
  const found = [];
  let depth = 0;
  let prelude = '';
  let start = 0;
  for (let i = 0; i < css.length; i += 1) {
    const c = css[i];
    if (depth === 0) {
      if (c === '{') {
        if (/[;}]/.test(prelude)) found.push({ at: start, prelude: prelude.trim() });
        prelude = '';
        depth = 1;
      } else if (c === ';' && /^\s*@/.test(prelude)) {
        /*
         * A STATEMENT AT-RULE ENDS IN A SEMICOLON AND HAS NO BLOCK.
         *
         * `@import url('./css/tokens.css');` and `@charset` are complete
         * rules on their own. Counting their `;` as part of the NEXT rule's
         * selector reported the file's first real rule as eaten, every run,
         * which is exactly the kind of permanent false alarm that teaches
         * people to stop reading a checker's output.
         */
        prelude = '';
        start = i + 1;
      } else {
        if (!prelude.trim() && !/\s/.test(c)) start = i;
        prelude += c;
      }
    } else if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) { prelude = ''; start = i + 1; }
    }
  }
  return found;
}

const files = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (entry.name.endsWith('.css')) files.push(path);
  }
}
await walk(root);

/*
 * ═══ A RAMP'S SOLID STEP IS NOT A TEXT COLOUR ═══════════════════════════
 *
 * `--bad`, `--warn`, `--good`, `--accent` and `--staff` are step 9 of their
 * ramp: the fill of a button, solved so that WHITE text on top of it clears
 * 4.5:1. Against a page or a card they are a 3.8:1 — enough for a border or
 * a dot, and below AA for anything anybody has to read.
 *
 * The product had 118 rules painting text with them: every status chip,
 * every tally, every notice tag, the big number on a hero card. All of them
 * were a shade too light to read and all of them looked deliberate, which is
 * why nobody caught it by eye. Step 11, `--bad-ink`, is the same hue solved
 * for text, and this check is here so the next person who reaches for the
 * solid finds out in a second rather than in an audit.
 */
const SOLIDS = ['accent', 'staff', 'good', 'warn', 'bad'];
const SOLID_AS_TEXT = new RegExp(
  `(^|[^-\\w])color\\s*:\\s*var\\(\\s*--(${SOLIDS.join('|')})\\s*\\)`, 'g',
);

/*
 * ═══ EVERY var() RESOLVES ═══════════════════════════════════════════════
 *
 * `var(--page)` with no fallback had been sitting in a hover rule since the
 * day it was written. CSS does not complain about an unknown custom
 * property — the declaration is simply thrown away — so the hover did
 * nothing, forever, and looked like a design decision.
 *
 * A `var(--x, something)` with a fallback is fine and is not reported: that
 * is the one case where an undefined name is deliberate.
 */
/*
 * ═══ NO LITERAL IN A VALUE THAT A TOKEN ALREADY NAMES ═══
 *
 * Two literals, one check, because both fail the same way: silently, in the
 * theme nobody was looking at.
 *
 * A RAW HEX does not know about dark mode. `color: #30323a` on the avatar
 * in a conversation row is near-black text on a wash that `wash()` renders
 * at 90% lightness in light mode and 15% in dark — so the initials were
 * legible in one theme and invisible in the other, and the sweep that found
 * it turned up nineteen more: four beige borders around a --warn-soft fill,
 * a pale-blue bar inside a selected tint, light-grey hatching over a dark
 * track, and five scrims written five different ways at .55, .45, .42, .38
 * and .32, which meant the modal, the command bar, the opened post, the
 * view-as sheet and the mobile drawer each dimmed the page by a different
 * amount for no reason anybody chose.
 *
 * A RAW FONT SIZE does not know about the scale. The product had twenty-one
 * distinct sizes against an eleven-step scale — 11.5, 12.5, 13.5 and 14.5
 * among them, each one somebody splitting the difference between two steps
 * in a file where the step above and the step below were not visible.
 *
 * `--text-*` and the colour tokens are generated, so tokens.css is exempt.
 * Anything else that genuinely wants a literal says so on the line or in
 * the comment above it: `raw-ok: <why>`. One of those exists today — the
 * switch knob, which is white in both themes because it is a knob.
 */
const RAW_OK_LINE = /raw-ok:/;
const RAW_OK_RULE = /raw-ok\(([^)]+)\)/g;
const HEX = /#[0-9a-fA-F]{3,8}\b/;
const RAW_PX_SIZE = /^\s*[0-9.]+px\s*$/;

/*
 * A WAIVER HAS TO NAME WHAT IT WAIVES, or it is a mute button.
 *
 * Two forms. `raw-ok: why` in a comment above a declaration waives that one
 * line — the switch knob is the only one today. `raw-ok(.shot)` anywhere in
 * the file waives every declaration inside a rule whose selector mentions
 * that string, which is the form for a whole component that is genuinely
 * not made of tokens: the hero mockup is a picture of the product drawn at
 * about four fifths scale, so its type is an illustration and snapping it
 * to the reading scale would be snapping a drawing to a ruler.
 *
 * Both forms are greppable, which is the point: `grep raw-ok` lists every
 * place the product has agreed to go off-token, with the reason beside it.
 */
function rulesOf(css) {
  const out = [];
  let depth = 0;
  let prelude = '';
  let open = 0;
  for (let i = 0; i < css.length; i += 1) {
    const c = css[i];
    if (c === '{') {
      depth += 1;
      if (depth === 1) { open = i; out.push({ sel: prelude.trim(), from: i, to: css.length }); }
      prelude = '';
    } else if (c === '}') {
      depth -= 1;
      if (depth === 0 && out.length) out[out.length - 1].to = i;
      prelude = '';
    } else if (depth === 0) {
      prelude += c;
    }
  }
  return out;
}

function literals(file, source) {
  if (file.endsWith('tokens.css')) return [];
  const lines = source.split('\n');
  /* Against the ORIGINAL text, not the decommented copy: a waiver lives in
     the comment above the line it waives. */
  const waivedLine = (n) => lines.slice(Math.max(0, n - 5), n).some((l) => RAW_OK_LINE.test(l));
  const prefixes = [...source.matchAll(RAW_OK_RULE)].map((m) => m[1].trim());
  const css = decomment(source);
  const rules = rulesOf(css);
  const selectorAt = (i) => (rules.find((r) => i > r.from && i < r.to) || { sel: '' }).sel;

  const out = [];
  for (const m of css.matchAll(/([\w-]+)\s*:\s*([^;{}]*)/g)) {
    const [prop, value] = [m[1], m[2]];
    const line = css.slice(0, m.index).split('\n').length;
    if (waivedLine(line)) continue;
    const sel = selectorAt(m.index);
    if (prefixes.some((pre) => sel.includes(pre))) continue;
    if (HEX.test(value)) {
      out.push(`${file}:${line}  ${prop}: ${value.trim().slice(0, 48)} — a raw hex has no dark mode. Use a token, or say raw-ok.`);
    }
    if (prop === 'font-size' && RAW_PX_SIZE.test(value)) {
      out.push(`${file}:${line}  font-size: ${value.trim()} — off the scale. Use var(--text-*), or say raw-ok.`);
    }
  }
  return out;
}

const declared = new Set();
for (const file of files) {
  const css = decomment(await readFile(file, 'utf8'));
  for (const m of css.matchAll(/(--[\w-]+)\s*:/g)) declared.add(m[1]);
}

let bad = 0;
for (const file of files) {
  const css = decomment(await readFile(file, 'utf8'));
  for (const { at, prelude } of orphans(css)) {
    const line = css.slice(0, at).split('\n').length;
    console.log(`${file}:${line}  a rule's selector holds ; or } — the rule after it is being eaten`);
    console.log(`    ${prelude.replace(/\s+/g, ' ').slice(0, 100)}`);
    bad += 1;
  }
  for (const m of css.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) {
    if (declared.has(m[1])) continue;
    const line = css.slice(0, m.index).split('\n').length;
    console.log(`${file}:${line}  var(${m[1]}) is never defined — the declaration is discarded`);
    bad += 1;
  }
  for (const m of css.matchAll(SOLID_AS_TEXT)) {
    const line = css.slice(0, m.index).split('\n').length;
    console.log(`${file}:${line}  text painted with --${m[2]}, the solid step (3.8:1). Use --${m[2]}-ink.`);
    bad += 1;
  }
  for (const line of literals(file, await readFile(file, 'utf8'))) {
    console.log(line);
    bad += 1;
  }
}
console.log(bad
  ? `${bad} problem${bad === 1 ? '' : 's'} across ${files.length} stylesheet(s)`
  : `no orphaned blocks, no solid-step text, no raw hex or off-scale size, no unresolved var() (${files.length} stylesheet${files.length === 1 ? '' : 's'})`);
process.exit(bad ? 1 : 0);
