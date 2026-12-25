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
 * No selector may contain either, which makes it a cheap and exact test.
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

let bad = 0;
for (const file of files) {
  const css = decomment(await readFile(file, 'utf8'));
  for (const { at, prelude } of orphans(css)) {
    const line = css.slice(0, at).split('\n').length;
    console.log(`${file}:${line}  a rule's selector holds ; or } — the rule after it is being eaten`);
    console.log(`    ${prelude.replace(/\s+/g, ' ').slice(0, 100)}`);
    bad += 1;
  }
}
console.log(bad
  ? `${bad} orphaned declaration block(s) across ${files.length} stylesheet(s)`
  : `no orphaned declaration blocks (${files.length} stylesheet${files.length === 1 ? '' : 's'})`);
process.exit(bad ? 1 : 0);
