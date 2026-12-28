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
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/* fileURLToPath, not .pathname: this repository lives under a directory
   with a space in its name, and .pathname hands back the %20 still in it. */
const DIR = fileURLToPath(new URL('../shared/', import.meta.url));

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
    for (const one of sel.split(',').map(s => s.trim())) {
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
process.exit(0);
