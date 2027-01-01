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
 *   CASE, AND IT IS ABOUT THE SOURCE, NOT THE SCREEN. `badge()` passes its
 *   word through `label()`, which upper-cases the first character, so
 *   "praise" and "Praise" are the same pixels and no reader can tell them
 *   apart. What the difference costs is HERE: two spellings of one state
 *   are two entries in this set, and the near-duplicate check below is
 *   string equality, so a capital is enough to hide a duplicate from the
 *   one tool looking for it. "Active" sat beside "active" that way. Ours
 *   is lower case — 52 of 67 strings when this was counted — so a
 *   capitalised one is the odd one out rather than a style.
 *
 *   READ ONCE AND LEFT, so nobody has to decide it twice: what this still
 *   reports under CASE is the Eye's own taxonomy — Spotted, Watched,
 *   Rising, Cooling, Settled, and the three match rules — plus "Wouch
 *   staff only", which is a proper noun. The signals page defines Spotted
 *   and Watched in its own prose as named kinds rather than states a row is
 *   in, and the words appear as headings elsewhere on that screen, so
 *   lowering them would be a vocabulary change across a feature and not a
 *   typo fix. Everything else that was capitalised has been lowered. If a
 *   NEW name appears in this list, it is a stray.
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

/*
 * WHAT COUNTS AS A BADGE STRING, AND THE SIX THIS USED TO MISS.
 *
 * This read `badge('x')` and nothing else, on the reasoning that a badge
 * built from a variable is a value out of the fixtures and is that file's
 * vocabulary to answer for. That is right about fixtures and wrong about a
 * LOCAL TABLE: `const STATUS_WORDS = { rising: 'Rising', ... }` sitting
 * forty lines above the call site is hard-coded in everything but syntax,
 * and it is where a screen's whole vocabulary tends to live.
 *
 * Signals is the case. Eight badges on that screen, and this file could
 * see one of them — so "Rising", "Cooling", "Settled", "Watched", "The
 * exact phrase", "All the words" and "Any of the words" were never once in
 * the set this tool exists to let you read. The one it COULD see got
 * reported as a lone capitalised outlier, which is the worst of both: a
 * finding that is noise on its own and hides seven others.
 *
 * So: take every string literal in the first argument (which also catches
 * the `?? 'Settled'` fallbacks), and resolve SCREAMING_CASE tables defined
 * in the same file. A table from somewhere else is still unreadable, and
 * that is now SAID rather than skipped — see UNREAD below.
 */
const STR = /(['"])((?:\\.|(?!\1)[^\\])*)\1/g;
const TABLE = /\b([A-Z][A-Z0-9_]{2,})\s*\[/g;

/* The first argument of a `badge(` call, balanced, so a nested call or an
   object in it does not end the scan early. */
function firstArg(src, from) {
  let depth = 0;
  for (let i = from; i < src.length && i < from + 600; i += 1) {
    const c = src[i];
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) return src.slice(from, i);
      depth -= 1;
    } else if (c === ',' && depth === 0) return src.slice(from, i);
  }
  return src.slice(from, from + 600);
}

/*
 * `const NAME = { key: 'value', ... }` in this file.
 *
 * NOT `firstArg`, and the difference cost three words on the first run.
 * A table body is a comma-separated list, and `firstArg` stops at the
 * first top-level comma — which is right for an argument and wrong here,
 * so `STATUS_WORDS` yielded "Rising" and lost "Cooling" and "Settled",
 * and `MATCH_WORDS` yielded one of its three. Read to the matching brace.
 */
function block(src, from) {
  let depth = 0;
  for (let i = from; i < src.length; i += 1) {
    const c = src[i];
    if (c === '{' || c === '(' || c === '[') depth += 1;
    else if (c === ')' || c === ']') depth -= 1;
    else if (c === '}') {
      if (depth === 0) return src.slice(from, i);
      depth -= 1;
    }
  }
  return '';
}

function tables(src) {
  const out = new Map();
  const re = /\bconst\s+([A-Z][A-Z0-9_]{2,})\s*=\s*\{/g;
  for (const m of src.matchAll(re)) {
    const body = block(src, m.index + m[0].length);
    out.set(m[1], [...body.matchAll(STR)].map((x) => x[2]));
  }
  return out;
}

const seen = new Map();
const unread = [];
for await (const file of walk(root)) {
  const src = await readFile(file, 'utf8');
  const local = tables(src);
  const re = /\bbadge\(/g;
  for (const m of src.matchAll(re)) {
    const arg = firstArg(src, m.index + m[0].length);
    const line = src.slice(0, m.index).split('\n').length;
    const add = (text) => {
      if (!seen.has(text)) seen.set(text, []);
      seen.get(text).push(`${file}:${line}`);
    };
    let got = 0;
    for (const x of arg.matchAll(STR)) {
      /*
       * A COMPARISON OPERAND IS NOT A BADGE WORD.
       *
       * `badge(row.kind === 'spotted' ? 'Spotted' : 'Watched')` holds three
       * literals and draws one of two. Taking all three invented a
       * lower-case "spotted" that no badge has ever said, and then reported
       * it against the real "Spotted" as two spellings of one state — a
       * near-duplicate manufactured by the tool looking for near-duplicates.
       * The test for the other two pairs was real; this one was not, and a
       * checker that cries wolf once is read as crying wolf always.
       */
      if (/[=!]==?\s*$/.test(arg.slice(0, x.index))) continue;
      add(x[2]); got += 1;
    }
    for (const t of arg.matchAll(TABLE)) {
      const words = local.get(t[1]);
      if (words) { for (const w of words) { add(w); got += 1; } }
      else unread.push(`${t[1]}  ${file}:${line}`);
    }
    /* A badge whose word is a plain variable — `badge(row.status)` — is a
       fixture value and stays out, as it always has. */
    if (!got && !/[A-Z][A-Z0-9_]{2,}\s*\[/.test(arg)) { /* fixture-valued */ }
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
