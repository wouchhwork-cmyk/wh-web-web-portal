/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  THE SESSION SHAPE, AND THE KEYS IT IS SUPPOSED TO TRACK.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * `shared/session.js` stores `me` in sessionStorage at sign-in and never
 * reads it again. That is fine until the set of things the chrome DECIDES
 * WITH changes — a new feature key, a new permission code — because then a
 * tab holding an older `me` filters the new surface out and shows a portal
 * with a hole in it. Nothing errors. Refreshing does not help: sessionStorage
 * survives a reload. The only cures are a new tab or signing out, and nobody
 * tries either, because from the inside the feature simply does not exist.
 *
 * `SHAPE` exists to force that stale copy out, and the rule — bump it when a
 * key is added — was written down after Saved replies shipped without it.
 * It was then not followed when Partnerships shipped, with the same result.
 * A rule that has failed twice is not a rule, it is a hope.
 *
 * So this is the rule with teeth. It fingerprints every feature key and
 * permission code and compares the count against what session.js has
 * recorded. Add a key without bumping SHAPE and the suite goes red here,
 * in the same run that checks the stylesheets.
 *
 * WHY A COUNT AND NOT A HASH OF THE NAMES: renaming a key is also a shape
 * change, and a hash would catch that too — but a hash also goes red when
 * somebody edits a description, which is not a shape change, and a checker
 * that cries wolf gets its expected value updated without being read. The
 * count goes red for exactly the thing that strands a session: a key
 * appearing or disappearing.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const fixtures = read('shared/data/fixtures.js');
const session = read('shared/session.js');

/* The two lists the chrome gates on. Read as source rather than imported,
   because importing fixtures.js drags the whole data layer and a DOM with
   it, and this check must run in the same bare node the others do. */
/*
 * SLICED TO THE ARRAY, not matched across the file. The first version of
 * this read every `code:` in fixtures.js and happened to come out right,
 * because the only other ones are country codes and those are uppercase.
 * That is a coincidence, not a rule — one lowercase `code:` anywhere else
 * in a 7000-line file and the count moves for a reason that has nothing to
 * do with a session. A checker nobody can trust gets its expected value
 * bumped without being read, which is the same as not having one.
 */
const arrayNamed = (name) => {
  const open = fixtures.indexOf(`export const ${name} = [`);
  if (open < 0) throw new Error(`fixtures.js no longer exports ${name}`);
  const close = fixtures.indexOf('\n];', open);
  if (close < 0) throw new Error(`${name} is not closed by a line starting "];"`);
  return fixtures.slice(open, close);
};

const featureKeys = [...arrayNamed('FEATURES').matchAll(/\bkey:\s*'([^']+)'/g)].map((m) => m[1]);
const permissionCodes = [...arrayNamed('PERMISSIONS').matchAll(/\bcode:\s*'([^']+)'/g)]
  .map((m) => m[1]);

const shape = Number(/const SHAPE = (\d+);/.exec(session)?.[1]);
const recorded = /SHAPE_KEYS = (\d+);/.exec(session);

const total = featureKeys.length + permissionCodes.length;
const lines = [];
let bad = 0;

lines.push(`SHAPE ${shape} — ${featureKeys.length} feature keys, `
  + `${permissionCodes.length} permission codes, ${total} gating values in all`);

if (!Number.isFinite(shape)) {
  bad += 1;
  lines.push('FAIL  shared/session.js no longer declares `const SHAPE = <n>;`');
} else if (!recorded) {
  bad += 1;
  lines.push(`FAIL  shared/session.js records no key count. Add, beside SHAPE:`);
  lines.push(`        const SHAPE_KEYS = ${total};`);
} else if (Number(recorded[1]) !== total) {
  bad += 1;
  lines.push(`FAIL  the gating values moved ${recorded[1]} → ${total} and SHAPE is still ${shape}.`);
  lines.push('      Every tab holding an older `me` will show a portal with this');
  lines.push('      surface missing, and will not say so. Bump SHAPE, and set');
  lines.push(`        const SHAPE_KEYS = ${total};`);
} else {
  lines.push(`ok    the recorded count matches, so no session is stranded`);
}

console.log(lines.join('\n'));
if (bad) process.exit(1);
