/**
 * The badge vocabulary, listed in one place so it can be read as a set.
 *
 * A BADGE IS A CLOSED ENUMERATION PRETENDING TO BE A STRING. Every one of
 * them is written at a call site, in a different file, months apart, and
 * nothing ever shows them side by side — so the product ends up with
 * `Answer written` three screens away from `answered`, and nobody is wrong
 * at the moment they type it. The only way to see it is to collect them.
 *
 * Four things this reports, in the order they matter:
 *
 *   CASE. A product picks one. Ours is lower case — that is what the
 *   overwhelming majority of the badges already say — so a capitalised one
 *   is the odd one out rather than a style.
 *
 *   LENGTH. Over about twenty characters a badge has stopped being a label
 *   and become a sentence set in 11px semibold, which is the one size and
 *   weight a sentence must never be.
 *
 *   SHAPE. A badge names a state, so it is a word or two: a verb phrase with
 *   an object ("gone from Instagram · we kept it") belongs in the row, not
 *   in the chip.
 *
 *   NEAR-DUPLICATES. Two spellings of one state is the bug this file exists
 *   to find.
 *
 * Reporting only, by design. It cannot know that `critic` and `champion` are
 * two values of one axis and not a duplicate pair, so it hands you the set
 * and you read it.
 *
 *   node tools/badges.mjs [root]
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const root = process.argv[2] || '.';
const MAX = 20;

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.name.endsWith('.js')) yield p;
  }
}

/* `badge('x')` and `badge("x")`, first argument only, literals only: a badge
   built from a variable is a value out of the fixtures and is that file's
   vocabulary to answer for, not this one's. */
const CALL = /\bbadge\(\s*(['"])([^'"]+)\1/g;

const seen = new Map();
for await (const file of walk(root)) {
  const src = await readFile(file, 'utf8');
  for (const m of src.matchAll(CALL)) {
    const text = m[2];
    const line = src.slice(0, m.index).split('\n').length;
    if (!seen.has(text)) seen.set(text, []);
    seen.get(text).push(`${file}:${line}`);
  }
}

const words = (t) => t.trim().split(/\s+/).length;
const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '');

const all = [...seen.keys()].sort();
const capitalised = all.filter((t) => /^[A-Z]/.test(t) && !/^[A-Z]{2,}/.test(t));
const long = all.filter((t) => t.length > MAX);
const wordy = all.filter((t) => words(t) > 2);

const byNorm = new Map();
for (const t of all) {
  const k = norm(t);
  if (!byNorm.has(k)) byNorm.set(k, []);
  byNorm.get(k).push(t);
}
const dupes = [...byNorm.values()].filter((g) => g.length > 1);

const show = (title, list, fmt = (t) => t) => {
  if (!list.length) return 0;
  console.log(`\n${title}`);
  for (const t of list) console.log(`  ${fmt(t)}`);
  return list.length;
};

console.log(`${all.length} distinct badge strings, ${[...seen.values()].flat().length} call sites`);
let flagged = 0;
flagged += show(`capitalised, where the vocabulary is lower case:`, capitalised,
  (t) => `"${t}"  ${seen.get(t).join(', ')}`);
flagged += show(`longer than ${MAX} characters — a sentence in 11px semibold:`, long,
  (t) => `"${t}" (${t.length})  ${seen.get(t).join(', ')}`);
flagged += show(`more than two words — a state, or a row's worth of text?`, wordy,
  (t) => `"${t}"  ${seen.get(t).join(', ')}`);
flagged += show(`two spellings of one state:`, dupes, (g) => g.map((t) => `"${t}"`).join('  vs  '));

console.log(`\nthe whole vocabulary, to be read as a set:`);
for (const t of all) console.log(`  ${String(t.length).padStart(2)}  ${t}`);
console.log(flagged ? `\n${flagged} to look at` : `\nnothing to look at`);
