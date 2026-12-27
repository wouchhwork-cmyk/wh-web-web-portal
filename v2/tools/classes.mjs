/*
 * EVERY CLASS THE JAVASCRIPT WRITES, AND WHETHER ANY STYLESHEET STYLES IT.
 *
 * This exists because of a specific afternoon. Moving the shell, the forms
 * and the surfaces out of styles.css into css/ was done by deleting a block
 * once it had been re-written in the new file — and `.row`, a four-line flex
 * utility used two hundred and eleven times across the product, lived in the
 * middle of the forms block and was not one of the things re-written. Every
 * toolbar in the product silently became a column of stacked controls. All
 * three existing checkers passed, because `.row` is a string in JS and a
 * selector in CSS and neither file is wrong on its own.
 *
 * Reports two things, and the first is the one that matters:
 *
 *   MISSING  a class the JS writes that no stylesheet mentions. Usually a
 *            deleted rule; sometimes a typo; occasionally deliberate, which
 *            is what the ignore list at the top is for.
 *   UNUSED   a rule no JS or HTML writes. Not an error — a lot of them are
 *            state classes set by hand or markup in a probe — so it is
 *            printed only with --unused and never fails the run.
 */
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const root = process.argv[2] || '.';
const showUnused = process.argv.includes('--unused');

/*
 * CLASSES WITH NO RULE ON PURPOSE. Two kinds, and both are legitimate:
 *
 *   a bare wrapper that exists to occupy one cell of a grid its parent
 *   defines, or to group children the parent selects through — giving it a
 *   rule would be inventing a reason for it to have one;
 *
 *   a name used only by a probe or by querySelector.
 *
 * Anything added here should be one of those. A class that is MEANT to look
 * like something and has no rule is the bug this file is for.
 */
const IGNORE = new Set([
  'emptypane',     // holds two already-styled paragraphs in the inbox's empty pane
  'relpost',       // wrapper; .relpost-caption and .hint carry the look
  'starrow-main',  // first cell of the .starrow grid
  'viewas-list',   // groups .viewas-group, which is styled
]);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk(root).filter((f) => !relative(root, f).startsWith('tools/'));
const code = files.filter((f) => ['.js', '.html'].includes(extname(f)) && !f.includes('.probe.'));
const sheets = files.filter((f) => extname(f) === '.css');

/* ── what the code writes ───────────────────────────────────────────────── */
const used = new Map(); // class -> first file that writes it
function note(cls, file) {
  /* `el('div.act-' + kind)` matches as the literal `act-`. A trailing dash is
   * never a real class name and always the left half of a concatenation. */
  if (!cls || cls.endsWith('-') || IGNORE.has(cls)) return;
  if (!used.has(cls)) used.set(cls, relative(root, file));
}

for (const file of code) {
  const src = readFileSync(file, 'utf8');
  /* el('div.row.listcontrols', …) and el(`button.lanetab${…}`, …) — the
   * template-literal form is read up to the first ${, because what follows
   * is computed and this tool does not run the program. */
  for (const m of src.matchAll(/\bel\(\s*([`'"])([a-zA-Z][\w-]*)?((?:\.[\w-]+)+)/g)) {
    for (const c of m[3].slice(1).split('.')) note(c, file);
  }
  /* classList.add('going'), classList.toggle('open', …), remove, replace */
  for (const m of src.matchAll(/classList\.(?:add|remove|toggle|replace)\(([^)]*)\)/g)) {
    for (const q of m[1].matchAll(/['"]([\w-]+)['"]/g)) note(q[1], file);
  }
  /* class="a b c" in the HTML pages */
  for (const m of src.matchAll(/\bclass="([^"]+)"/g)) {
    for (const c of m[1].split(/\s+/)) note(c, file);
  }
  /* className = 'a b' and the `.classed` helper, if one turns up */
  for (const m of src.matchAll(/className\s*=\s*['"]([^'"]+)['"]/g)) {
    for (const c of m[1].split(/\s+/)) note(c, file);
  }
}

/* ── what the stylesheets style ─────────────────────────────────────────── */
const styled = new Set();
for (const file of sheets) {
  const src = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of src.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) styled.add(m[1]);
}

const missing = [...used].filter(([c]) => !styled.has(c));
const unused = [...styled].filter((c) => !used.has(c)).sort();

if (showUnused) {
  console.log(`${unused.length} styled but never written by the code:`);
  console.log('  ' + unused.join(' '));
}

/*
 * THE NEAR MISS. `.row` survived the first version of this check because one
 * rule somewhere said `.pipecard .row`, which is enough for "mentioned in a
 * stylesheet" and nothing like enough for "styled". A class the code writes
 * a lot, which no rule ever styles on its own, is that same shape: it is
 * doing nothing almost everywhere it appears.
 */
const counts = new Map();
for (const file of code) {
  const src = readFileSync(file, 'utf8');
  for (const [cls] of used) {
    if (!counts.has(cls)) counts.set(cls, 0);
    const n = src.split(`.${cls}`).length - 1;
    if (n) counts.set(cls, counts.get(cls) + n);
  }
}
const standalone = new Set();
for (const file of sheets) {
  const src = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of src.matchAll(/([^{}]+)\{/g)) {
    for (const part of m[1].split(',')) {
      const sel = part.trim();
      if (!sel || sel.startsWith('@')) continue;
      const only = sel.match(/^\.([\w-]+)(?::[\w-]+(?:\([^)]*\))?)*$/);
      if (only) standalone.add(only[1]);
    }
  }
}
/*
 * Modifiers and scoped children are SUPPOSED to be parent-scoped: `.on` only
 * ever means something on the thing it modifies, and `.n` is the number
 * inside a stat, not a utility. Listing them is how the report stays worth
 * reading — the signal is a class that looks like a utility and is not one.
 */
const SCOPED = new Set([
  'on', 'open', 'last', 'flat', 'tall', 'prev', 'next', 'ours', 'gone',
  'k', 'n', 'ref', 'sub', 'line', 'who', 'post', 'values', 'total',
]);
const thin = [...used.keys()]
  .filter((c) => styled.has(c) && !standalone.has(c) && !SCOPED.has(c)
    && (counts.get(c) || 0) >= 10)
  .sort();
if (thin.length) {
  console.warn(`${thin.length} class${thin.length === 1 ? '' : 'es'} written often but never styled on their own:`);
  for (const c of thin) console.warn(`  .${c}  — written ${counts.get(c)} times, only ever styled under a parent`);
}

if (missing.length) {
  console.error(`${missing.length} class${missing.length === 1 ? '' : 'es'} written by the code with no rule anywhere:`);
  for (const [cls, where] of missing.sort()) console.error(`  .${cls}  — first written in ${where}`);
  process.exit(1);
}
console.log(`every class the code writes has a rule (${used.size} classes, ${sheets.length} stylesheets)`);
