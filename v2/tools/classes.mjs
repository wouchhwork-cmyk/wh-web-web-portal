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
 *
 * THE UNUSED LIST WAS UNREADABLE, AND THAT IS WHY `.person*` AND
 * `.peopleline*` OUTLIVED THEIR SCREENS BY WEEKS. It reported 149 names and
 * most of them were this tool not being able to read three ordinary forms:
 *
 *   el('td', { class: 'num' })       — the class as an attribute, not in the
 *                                      spec string. Every table column does
 *                                      it; `table()` writes `th.<c.class>`.
 *   button('Keys', fn, 'quiet.sm')   — the variant is the third argument and
 *                                      `button()` dot-joins it onto `button`.
 *   badge('paused', 'warn')          — the tone is the second argument, and
 *                                      when it is omitted TONES picks one
 *                                      from the value.
 *
 * All three are read now, which is what makes the remainder worth reading.
 * A name written only by a probe is listed separately rather than counted
 * as dead, because a probe is the one caller a stylesheet may legitimately
 * have and no product screen does.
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
 *   a name used only by a probe or by querySelector;
 *
 *   a marker on an element whose look is drawn by attributes rather than by
 *   a rule — the missing-icon box is an inline SVG and needs no CSS at all,
 *   but the class is what makes one findable in devtools.
 *
 * Anything added here should be one of those. A class that is MEANT to look
 * like something and has no rule is the bug this file is for.
 */
/* The file extensions this repo serves. A dot and a word is a class chain
 * everywhere in this product except in `server.js` and `extname()` calls. */
const EXTENSIONS = new Set([
  'js', 'mjs', 'css', 'html', 'json', 'md', 'txt', 'map',
  'svg', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'ico', 'woff', 'woff2',
]);

/*
 * IT SUPPRESSES ONE COMPLAINT, NOT THE CLASS.
 *
 * This list used to be consulted where a written class is RECORDED, which
 * quietly did something else entirely: a name on it never entered the
 * written set at all, so if it ever gained a rule, that rule appeared
 * styled-and-written-nowhere and the tool reported it as dead. `emptypane`
 * sat here from the day it had no rule, gained `max-width: 46ch` in the
 * inbox's empty pane some time after, and has been on the dead list ever
 * since — listed under "written only by a probe", because the two probes
 * that query `.emptypane` were the only mentions the tool could still see.
 * A dead-code list with a live rule in it is the kind that stops being
 * read, which is the one failure this file cannot afford.
 *
 * So it is applied to `missing` below and nowhere else. A name here is a
 * promise that the class needs no rule — not a promise that it does not
 * exist, and the day one of them gets a rule, it simply stops being true
 * and belongs out of this list.
 */
const IGNORE = new Set([
  'relpost',       // wrapper; .relpost-caption and .hint carry the look
  'starrow-main',  // first cell of the .starrow grid
  'viewas-list',   // groups .viewas-group, which is styled
  'lc-marks',      // the <g> the hover dots are put in; .lc-dot carries the look
  'listfind',      // a handle for querySelector; the input's look is .field
  'i-missing',     // the no-such-icon box; its dashes are SVG attributes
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
/*
 * THE LEFT HALF OF A CONCATENATION, KEPT RATHER THAN DROPPED.
 *
 * `el(`li.act-${a.kind ?? 'noted'}`)` reads as the literal `act-`, which is
 * never a real class name — but `.act-noted` and `.act-recorded` in the
 * sheet are exactly what it writes, and dropping the fragment put both of
 * them on the dead list. A styled name that begins with a fragment the code
 * builds from is written as far as this tool can tell, and saying so is the
 * difference between a list somebody reads and a list of 149 names nobody
 * does.
 */
const prefixes = new Set();
function note(cls, file) {
  if (!cls) return;
  if (cls.endsWith('-')) { prefixes.add(cls); return; }
  if (!used.has(cls)) used.set(cls, relative(root, file));
}
const builtFrom = (cls) => [...prefixes].some((p) => cls.startsWith(p) && cls !== p);

/*
 * THE COMMENTS COME OUT FIRST, and this file is the reason that matters.
 *
 * Every module here carries long prose, and that prose quotes class names
 * in backticks — "the first draft invented `.tabs`/`.tab`". Once the
 * readers below learned to see a bare chain in a string, three sentences
 * explaining why a class was NOT used became three classes the code
 * supposedly writes, and the run failed on missing rules for all three.
 * A line comment is only stripped when it starts its line, so `https://`
 * inside a string survives.
 */
function strip(file, src) {
  if (extname(file) === '.html') return src.replace(/<!--[\s\S]*?-->/g, '');
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
}

for (const file of code) {
  const src = strip(file, readFileSync(file, 'utf8'));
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
  /*
   * `{ className: 'facets-search' }` — the SAME attribute as an object
   * property rather than an assignment, which the reader above cannot see
   * because it is looking for an `=`. One place in the product writes it
   * this way (`shared/gallery.js`, the search box on every facet bar), and
   * that was enough to put a live rule on the dead list.
   */
  for (const m of src.matchAll(/\bclassName\s*:\s*(['"])([\w\s.-]+)\1/g)) {
    for (const c of m[2].split(/[\s.]+/)) note(c, file);
  }
  /*
   * `{ class: 'num' }` — el()'s second argument, and every `table()` column
   * that asks for one. `table()` turns it into `th.num` / `td.num`, so the
   * name never appears after a dot anywhere in the code and this tool used
   * to call the rule dead.
   */
  for (const m of src.matchAll(/\bclass\s*:\s*(['"])([\w\s.-]+)\1/g)) {
    for (const c of m[2].split(/[\s.]+/)) note(c, file);
  }
  /* The same attribute written as a template, `class: `lc-line ${s.tone}``.
   * Read up to the first ${, the way the el() spec reader does: what comes
   * after is computed and this tool does not run the program. */
  for (const m of src.matchAll(/\bclass\s*:\s*`([\w\s.-]*)/g)) {
    for (const c of m[1].split(/[\s.]+/)) note(c, file);
  }
  /*
   * A BARE CLASS CHAIN IN A STRING, wherever it is: `line('.w-60')` hands
   * one to a helper that appends it to a spec, and a `querySelector('.x')`
   * is a reference the same rule has to survive. Only chains — a selector
   * with a space, a tag or a combinator in it is somebody reading the DOM
   * and tells us nothing about who writes the class.
   */
  for (const m of src.matchAll(/(['"])(\.[_a-zA-Z-][\w-]*(?:\.[\w-]+)*)\1/g)) {
    /* `'.svg'` in the static server is a file extension, not a class, and
     * reading it as one failed the whole run on a missing `.svg` rule. */
    if (EXTENSIONS.has(m[2].slice(1))) continue;
    for (const c of m[2].slice(1).split('.')) note(c, file);
  }
  /*
   * The same chain opening a template, `` `.n-${option.tone}` `` — read up
   * to the ${ like everywhere else, which leaves the prefix `n-`.
   *
   * The lookahead is not optional. A backtick followed by a dot is just as
   * often a template CLOSING and a method being called on it —
   * `` `figure ${cls}`.trim() `` — and without it this reader invented a
   * class called `trim` and failed the run on a missing rule for it.
   */
  for (const m of src.matchAll(/`(\.[_a-zA-Z-][\w-]*(?:\.[\w-]+)*)(?=\$\{|`)/g)) {
    for (const c of m[1].slice(1).split('.')) note(c, file);
  }
  /* setAttribute('class', 'figure ' + cls) — shared/figures.js builds its
   * root that way, and nothing else in the product does. */
  for (const m of src.matchAll(/setAttribute\(\s*['"]class['"]\s*,\s*(['"`])([\w\s.-]*)/g)) {
    for (const c of m[2].split(/[\s.]+/)) note(c, file);
  }
  /* `cls: 'navlink-i'` — icon()'s option for a class on the <svg> it
   * returns. The name is never written after a dot anywhere. */
  for (const m of src.matchAll(/\bcls\s*:\s*(['"`])([\w\s.-]*)/g)) {
    for (const c of m[2].split(/[\s.]+/)) note(c, file);
  }
  /*
   * `el(side ? 'div.postone' : 'div.postcols', …)` — A SPEC THAT IS CHOSEN
   * RATHER THAN WRITTEN.
   *
   * The reader at the top of this loop wants a quote immediately after
   * `el(`, so a first argument that is any expression at all is invisible
   * to it: both `.postone` and `.postcols` were on the dead list, and one
   * of them is the two-column layout of every opened post. The argument is
   * taken through the bracket counter so the ternary's two arms come back
   * whole, and only strings that are ENTIRELY a tag-and-class chain count —
   * which is what keeps `'fixtures.source.js'` from being read as a class
   * called `source` somewhere else in the file.
   */
  for (const call of callsTo(src, 'el')) {
    const spec = (call[0] ?? '').trim();
    if (!spec) continue;
    if (spec.startsWith('`')) {
      /*
       * A TEMPLATE SPEC WHOSE FIRST CHARACTER IS COMPUTED.
       *
       * `` el(`${href ? 'a' : 'div'}.fig${tone ? '.' + tone : ''}`) `` — the
       * reader at the top of this loop wants the chain to follow the quote,
       * and here an interpolation does. That is `fig()` in shared/ui.js,
       * which draws every headline number on every dashboard in the
       * product, and its rule has been on the dead list the whole time.
       *
       * The computed spans come out first and the literal `.name` runs left
       * behind are read — the same bargain as everywhere else in this file:
       * what the program computes stays invisible, what it spells out does
       * not.
       */
      const literal = spec.replace(/\$\{[^}]*\}/g, ' ');
      for (const m of literal.matchAll(/(?:\.[\w-]+)+/g)) {
        for (const c of m[0].slice(1).split('.')) note(c, file);
      }
      continue;
    }
    if (/^['"]/.test(spec)) continue;   // the plain form, read above
    for (const m of spec.matchAll(/(['"`])([a-zA-Z][\w-]*)?((?:\.[\w-]+)+)\1/g)) {
      for (const c of m[3].slice(1).split('.')) note(c, file);
    }
  }
  /* The variant arguments: button(text, onclick, 'quiet.sm') dot-joins its
   * third onto `button`, badge(value, 'warn') its second onto `badge`. */
  for (const [fn, which] of [['button', 2], ['badge', 1]]) {
    for (const call of callsTo(src, fn)) {
      const arg = call[which];
      if (!arg) continue;
      const lit = arg.trim().match(/^(['"])([\w.-]+)\1$/);
      if (lit) for (const c of lit[2].split('.')) note(c, file);
    }
  }
}

/*
 * THE ARGUMENTS OF ONE CALL, AT THE TOP LEVEL ONLY.
 *
 * A regex cannot do this: `button('Delete', () => confirm(x, y), 'quiet')`
 * has commas and parentheses inside its second argument, and the variant is
 * whatever follows the last one that is not nested. So count brackets and
 * quotes by hand. It does not run the program, so a variant that is a
 * variable stays invisible — that is a gap, not a bug, and it fails safe:
 * an unread variant leaves its class in the UNUSED list, which is where
 * somebody looks, rather than silently marking a dead rule live.
 */
function callsTo(src, fn) {
  const out = [];
  const name = new RegExp(`\\b${fn}\\(`, 'g');
  for (const m of src.matchAll(name)) {
    let depth = 1;
    let quote = null;
    let arg = '';
    const args = [];
    for (let i = m.index + m[0].length; i < src.length; i += 1) {
      const ch = src[i];
      if (quote) {
        if (ch === '\\') { arg += ch + src[i + 1]; i += 1; continue; }
        if (ch === quote) quote = null;
        arg += ch;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') { quote = ch; arg += ch; continue; }
      if (ch === '(' || ch === '[' || ch === '{') depth += 1;
      else if (ch === ')' || ch === ']' || ch === '}') {
        depth -= 1;
        if (depth === 0) { args.push(arg); break; }
      }
      if (ch === ',' && depth === 1) { args.push(arg); arg = ''; continue; }
      arg += ch;
      /* A call that never closes is a file this tool cannot parse; stop
       * rather than read the rest of the module into one argument. */
      if (arg.length > 4000) break;
    }
    out.push(args);
  }
  return out;
}

/* ── what the stylesheets style ─────────────────────────────────────────── */
const styled = new Set();
for (const file of sheets) {
  const src = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of src.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) styled.add(m[1]);
}

const missing = [...used].filter(([c]) => !styled.has(c) && !IGNORE.has(c));

/*
 * A PROBE IS A CALLER, AND THE ONLY ONE A RULE MAY HAVE THAT NO SCREEN DOES.
 *
 * The walk above drops `tools/` so a probe's markup can never make a class
 * look live. For the dead list the opposite is wanted: a rule written only
 * by a probe is not a rule for a screen, but it is not an accident either,
 * and mixing the two is how the list stopped being read.
 */
const probeWrites = new Set();
{
  const probes = walk(join(root, 'tools')).filter((f) => ['.js', '.html', '.mjs'].includes(extname(f)));
  for (const file of probes) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/\bclass="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) probeWrites.add(c);
    for (const m of src.matchAll(/querySelector(?:All)?\(\s*([`'"])([^`'"]+)\1/g)) {
      for (const c of m[2].matchAll(/\.([\w-]+)/g)) probeWrites.add(c[1]);
    }
  }
}

const dead = [...styled].filter((c) => !used.has(c) && !builtFrom(c)).sort();
const unused = dead.filter((c) => !probeWrites.has(c));
const probeOnly = dead.filter((c) => probeWrites.has(c));

if (showUnused) {
  console.log(`${unused.length} styled and written nowhere:`);
  console.log('  ' + unused.join(' '));
  console.log(`${probeOnly.length} styled and written only by a probe:`);
  console.log('  ' + probeOnly.join(' '));
  const built = [...styled].filter((c) => !used.has(c) && builtFrom(c)).sort();
  console.log(`${built.length} styled and built from a prefix the code writes:`);
  console.log('  ' + built.join(' '));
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
  const src = strip(file, readFileSync(file, 'utf8'));
  for (const [cls] of used) {
    if (!counts.has(cls)) counts.set(cls, 0);
    /* WHOLE TOKENS ONLY. `src.split('.in')` counts `.index`, `.includes`
     * and `.innerHTML`, which put `.in` in this report at 187 writes when
     * the real number is two. A class name ends where a word character
     * and a dash stop. */
    const n = (src.match(new RegExp(`\\.${cls.replace(/[-]/g, '\\-')}(?![\\w-])`, 'g')) || []).length;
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
  /* The tone and size modifiers, once the count above stopped reading
   * `.index` as a write of `.in`. Every one of these is a word that only
   * means something on the thing it modifies: `.badge.bad`, `.chat.from`,
   * `button.quiet`, `.igc-row.mine`, `.igc-row.us`. A utility that looks
   * like one of these and is not — `.row` was the afternoon this file
   * exists for — still shows up, because a utility is written on things
   * that have nothing else in common. */
  'bad', 'warn', 'good', 'quiet', 'sm', 'md', 'lg', 'from', 'mine', 'us',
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
