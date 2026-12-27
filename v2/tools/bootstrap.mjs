/*
 * EVERY PAGE CARRIES THE THEME BOOTSTRAP, AND THIS IS WHAT CHECKS IT.
 *
 * The four lines that apply a stored theme have to run synchronously in the
 * <head>, before the first paint, or every navigation shows one white frame
 * on the way to a dark screen. A module cannot do that — modules are
 * deferred — so the text is duplicated into all forty-six pages.
 *
 * Duplicated text rots. This tool owns it: `node tools/bootstrap.mjs .`
 * reports any page that is missing it or carrying an old copy, and
 * `--write` puts the current one in. The single source of truth is the
 * `bootstrap` export in shared/theme.js, which is read, not re-typed.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.argv[2] || '.';
const write = process.argv.includes('--write');

const theme = await readFile(join(root, 'shared/theme.js'), 'utf8');
const m = theme.match(/export const bootstrap =\s*([\s\S]*?);\n/);
if (!m) throw new Error('shared/theme.js no longer exports a `bootstrap` string');
/* The export is a template-literal concatenation with one ${KEY} in it.
 * Evaluating it is the only way to get the exact bytes the pages must carry
 * without re-typing them here, which is the duplication this tool exists to
 * prevent. */
const KEY = theme.match(/const KEY = '([^']+)'/)[1];
// eslint-disable-next-line no-new-func
const BOOT = Function('KEY', `return ${m[1]};`)(KEY);

const MARK = 'localStorage.getItem(';

function pages(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) pages(full, out);
    else if (name.endsWith('.html')) out.push(full);
  }
  return out;
}

const files = ['enterprise', 'staff']
  .flatMap((d) => pages(join(root, d)))
  /* The tool pages copied into an origin while probes and shots are running
   * are not product pages and have no stylesheet to anchor to. They are
   * deleted before a commit; this list is what keeps them from failing the
   * run in the meantime. */
  .filter((f) => !/^(shot|dbg|contrast|wshot)\d*\.html$|\.probe\.html$/
    .test(relative(root, f).split('/').pop()));

const bad = [];
let fixed = 0;

for (const file of files) {
  const src = await readFile(file, 'utf8');
  const rel = relative(root, file);
  if (src.includes(BOOT)) continue;
  /* A page with no stylesheet is not an app page — leave it alone and say so. */
  const anchor = src.match(/^.*<link rel="stylesheet".*$/m);
  if (!anchor) { bad.push(`${rel}: no stylesheet link to anchor to`); continue; }
  if (!write) {
    bad.push(`${rel}: ${src.includes(MARK) ? 'carries an OLD bootstrap' : 'missing the theme bootstrap'}`);
    continue;
  }
  const stripped = src.replace(/^\s*<script>try\{var t=localStorage[^\n]*\n/m, '');
  const indent = anchor[0].match(/^\s*/)[0];
  await writeFile(file, stripped.replace(anchor[0], `${indent}${BOOT}\n${anchor[0]}`));
  fixed += 1;
}

if (write) console.log(`theme bootstrap written into ${fixed} of ${files.length} pages`);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
if (!write) console.log(`theme bootstrap present and current in all ${files.length} pages`);
