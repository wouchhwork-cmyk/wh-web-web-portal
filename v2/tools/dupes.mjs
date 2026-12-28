/*
 * THE SAME SELECTOR IN TWO SHEETS, WHERE ONE SILENTLY WINS.
 *
 * shared/styles.css @imports the css/ sheets AT THE TOP, so its own rules
 * come after all of them and beat every one at equal specificity. That is
 * fine as a layering decision and a trap as an accident: a selector defined
 * in both places produces an element built from whichever properties each
 * copy happened to set, which is a design nobody drew.
 *
 * The avatar was exactly this. css/display.css gave it 32px, inline-grid
 * and an inset ring, with a comment explaining the ring. styles.css gave it
 * 34px, inline-flex and a border. What shipped was 34px with the ring, and
 * the comment described a rule that was not in effect. Nothing failed, no
 * checker complained, and both files read as correct on their own.
 *
 *     node tools/dupes.mjs
 *
 * Reports every selector that appears as a WHOLE RULE in styles.css and in
 * an imported sheet. Some overlap is deliberate - a later sheet refining
 * one property on purpose - so this prints what each copy sets and leaves
 * the judgement to a person. A one-property override is usually intended; a
 * copy that sets ten is usually a second definition somebody forgot about.
 *
 * AND THE SAME SELECTOR TWICE IN ONE SHEET, which this tool reported green
 * on for as long as it existed. The reason it matters is the reason the
 * cross-file check exists - two half-definitions make an element nobody
 * drew - and one file is the EASIER place to do it by accident, because
 * nothing about the second copy looks like a second copy.
 *
 * It happened the moment a <style> block staged in a page was lifted into
 * the sheet: every rule in it had been written to override styles.css from
 * a page that loaded afterwards, so eighteen selectors arrived already
 * defined, and the file came back clean from this tool, `css.mjs` and
 * `classes.mjs` alike. Three of the pairs were rules that had been inert
 * since the day the staged block was written, and nothing had said so.
 *
 * A selector refined in pieces - two copies with no property in common -
 * is how this sheet is written throughout and is not reported at all. One
 * property written twice is a note; two or more is the shape of a forgotten
 * definition and is flagged LOOK.
 *
 * ONE LOOK IS EXPECTED AND IS NOT A FAULT: `textarea` in controls.css takes
 * `height` and `padding` from `input, select, textarea` and has to give
 * both back, because a textarea is the one control that is not one line
 * tall. It is named here so that a second LOOK is visibly a second one.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/* fileURLToPath, not .pathname: this repository lives under a directory
   with a space in its name, and .pathname hands back the %20 still in it. */
const DIR = fileURLToPath(new URL('../shared/', import.meta.url));

/* A comma inside :is(), :where() or :not() IS NOT A SELECTOR BOUNDARY, and
 * splitting on it produced entries like `:where(button` and `a)` - which
 * then compared equal to nothing and quietly shrank what this tool covered.
 * Split at depth zero only. */
function arms(sel) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of sel) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur.trim());
  return out.filter(Boolean);
}

/* Selectors, one rule at a time. Not a parser - a stylesheet this size does
 * not need one - but it does have to skip @media and @keyframes bodies,
 * where the same selector legitimately appears again. */
function rules(text) {
  const out = [];
  const stripped = text
    .replace(/\/\*[\s\S]*?\*\//g, '')            // comments
    .replace(/@(media|supports|keyframes|layer)[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
  for (const m of stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim().replace(/\s+/g, ' ');
    if (!sel || sel.startsWith('@')) continue;
    const props = m[2].split(';').map(p => p.split(':')[0].trim()).filter(Boolean);
    for (const one of arms(sel)) {
      if (one) out.push({ sel: one, props });
    }
  }
  return out;
}

const main = readFileSync(join(DIR, 'styles.css'), 'utf8');
const mainRules = new Map();
for (const r of rules(main)) {
  const got = mainRules.get(r.sel) ?? [];
  mainRules.set(r.sel, got.concat([r.props]));
}

const sheets = readdirSync(join(DIR, 'css')).filter(f => f.endsWith('.css'));
const found = [];
for (const file of sheets) {
  for (const r of rules(readFileSync(join(DIR, 'css', file), 'utf8'))) {
    const twin = mainRules.get(r.sel);
    if (!twin) continue;
    const mine = new Set(twin.flat());
    const shared = r.props.filter(p => mine.has(p));
    found.push({ sel: r.sel, file, theirs: r.props.length, mineN: mine.size, shared });
  }
}

found.sort((a, b) => b.shared.length - a.shared.length);
let serious = 0;
for (const f of found) {
  const heavy = f.shared.length >= 3;
  if (heavy) serious++;
  console.log(`${heavy ? 'LOOK' : 'note'}  ${f.sel.padEnd(34)} css/${f.file.padEnd(14)}`
    + ` sets ${String(f.theirs).padStart(2)}, styles.css sets ${String(f.mineN).padStart(2)},`
    + ` ${f.shared.length} of them the same` + (heavy ? `: ${f.shared.join(' ')}` : ''));
}
console.log(found.length
  ? `\n${found.length} selector(s) defined in both places, ${serious} of them overlapping on three or more properties`
  : '\nno selector is defined in two sheets');

/* --- and now the same question inside each sheet on its own --------------- */
const within = [];
for (const [file, text] of [['styles.css', main]]
  .concat(sheets.map(f => [`css/${f}`, readFileSync(join(DIR, 'css', f), 'utf8')]))) {
  const seen = new Map();
  for (const r of rules(text)) {
    const got = seen.get(r.sel) ?? [];
    seen.set(r.sel, got.concat([r.props]));
  }
  for (const [sel, copies] of seen) {
    if (copies.length < 2) continue;
    /* Properties written by more than one copy - the ones where the later
       copy is silently deciding what the earlier one said. */
    const count = new Map();
    for (const c of copies) for (const p of new Set(c)) count.set(p, (count.get(p) ?? 0) + 1);
    const twice = [...count].filter(([, n]) => n > 1).map(([p]) => p);
    /* Two copies that set nothing in common are a selector refined in
       pieces - an arm of a group adding one property later on. That is how
       this sheet is written throughout and it is not the hazard. The hazard
       is a property written twice, where only one of the two is in effect
       and the file reads as though both are. */
    if (!twice.length) continue;
    within.push({ file, sel, copies: copies.length, twice });
  }
}

within.sort((a, b) => b.twice.length - a.twice.length);
let heavyWithin = 0;
for (const w of within) {
  const heavy = w.twice.length >= 2;
  if (heavy) heavyWithin++;
  console.log(`${heavy ? 'LOOK' : 'note'}  ${w.sel.padEnd(34)} ${w.file.padEnd(18)}`
    + ` written ${w.copies} times, ${w.twice.length} propert${w.twice.length === 1 ? 'y' : 'ies'} set twice`
    + (w.twice.length ? `: ${w.twice.join(' ')}` : ''));
}
console.log(within.length
  ? `\n${within.length} selector(s) written more than once inside one sheet,`
    + ` ${heavyWithin} of them setting two or more of the same properties`
  : '\nno selector is written twice inside one sheet');
process.exit(0);
