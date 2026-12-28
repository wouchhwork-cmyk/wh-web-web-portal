/* Smoke check: imports, refs, data methods and nav all resolve on the right origin. */
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, dirname, resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.argv[2];
const problems = [];

async function walk(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path, out);
    else out.push(path);
  }
  return out;
}
const files = await walk(ROOT);
const exists = async (p) => { try { await stat(p); return true; } catch { return false; } };

/*
 * Each portal is its own origin root, so an absolute ref resolves against that
 * portal's directory — except /shared/, which both origins mount explicitly.
 */
function originRoot(file) {
  const rel = relative(ROOT, file);
  return join(ROOT, rel.split('/')[0]);
}
function target(file, ref) {
  if (ref.startsWith('/shared/')) return join(ROOT, ref);
  if (ref.startsWith('/')) return join(originRoot(file), ref);
  return resolve(dirname(file), ref);
}

for (const file of files.filter((f) => f.endsWith('.js'))) {
  const text = await readFile(file, 'utf8');
  for (const m of text.matchAll(/from\s+'([^']+)'/g)) {
    const ref = m[1];
    if (!ref.startsWith('.') && !ref.startsWith('/')) continue;
    if (!(await exists(target(file, ref)))) problems.push(`${relative(ROOT, file)}: import '${ref}' does not resolve`);
  }
}

for (const file of files.filter((f) => f.endsWith('.html'))) {
  const text = await readFile(file, 'utf8');
  for (const m of text.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const ref = m[1];
    /* A scheme that does not name a file in this checkout: nothing here can
       resolve it and its absence is not a fault. `mailto:` cost us fourteen
       false failures and a page shipped a plain-text address where a link
       belonged, because the only way past the checker was to not write the
       link. */
    if (/^(https?:|#|mailto:|tel:|data:)/.test(ref)) continue;
    if (!(await exists(target(file, ref.split('?')[0])))) problems.push(`${relative(ROOT, file)}: ref '${ref}' does not resolve`);
  }
}

/* every data.<group>.<method>() a page calls exists on the fixture source */
const { source } = await import(pathToFileURL(resolve(ROOT, 'shared/data/fixtures.source.js')).href);
for (const file of files.filter((f) => f.endsWith('.js') && !f.includes('/data/'))) {
  const text = await readFile(file, 'utf8');
  for (const m of text.matchAll(/\bdata\.(\w+)\.(\w+)\s*\(/g)) {
    const [, group, method] = m;
    if (typeof source?.[group]?.[method] !== 'function') {
      problems.push(`${relative(ROOT, file)}: data.${group}.${method}() is not on the fixture source`);
    }
  }
}

/* every nav entry points at a file on its own origin */
const shell = await readFile(join(ROOT, 'shared/shell.js'), 'utf8');
for (const [portal, block] of [['enterprise', 'ENTERPRISE_NAV'], ['staff', 'STAFF_NAV']]) {
  const section = shell.split(`export const ${block}`)[1].split('];')[0];
  for (const m of section.matchAll(/href:\s*'([^']+)'/g)) {
    if (!(await exists(join(ROOT, portal, m[1])))) problems.push(`${block}: ${m[1]} is in the nav but has no file`);
  }
}

/* no page on one origin may link to the other portal's directory */
for (const file of files.filter((f) => f.endsWith('.js') || f.endsWith('.html'))) {
  const rel = relative(ROOT, file);
  const mine = rel.split('/')[0];
  const other = mine === 'enterprise' ? 'staff' : mine === 'staff' ? 'enterprise' : null;
  if (!other) continue;
  const text = await readFile(file, 'utf8');
  if (new RegExp(`['"\`/]${other}/`).test(text)) problems.push(`${rel}: links into /${other}/, which is a different origin`);
}

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`checked ${files.length} files — imports, refs, data methods, nav and cross-origin links all clean`);
