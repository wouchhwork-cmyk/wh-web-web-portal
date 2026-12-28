/* Named imports must actually be exported. The browser only says so at runtime. */
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve, dirname, relative } from 'node:path';

const ROOT = process.argv[2];
const problems = [];

async function walk(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) await walk(p, out); else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

const files = await walk(ROOT);
const exportsOf = new Map();

for (const file of files) {
  const src = await readFile(file, 'utf8');
  const names = new Set();
  for (const m of src.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z0-9_$]+)/gm)) names.add(m[1]);
  for (const m of src.matchAll(/^export\s*\{([^}]*)\}/gm)) {
    for (const part of m[1].split(',')) {
      const as = part.split(/\s+as\s+/);
      const name = (as[1] ?? as[0]).trim();
      if (name) names.add(name);
    }
  }
  if (/^export \* from/m.test(src)) names.add('*');
  exportsOf.set(resolve(file), names);
}

for (const file of files) {
  const src = await readFile(file, 'utf8');
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    const spec = m[2];
    if (!spec.startsWith('.') && !spec.startsWith('/shared/')) continue;
    const target = spec.startsWith('/shared/') ? join(ROOT, spec) : resolve(dirname(file), spec);
    const have = exportsOf.get(resolve(target));
    if (!have) { problems.push(`${file}: cannot resolve ${spec}`); continue; }
    if (have.has('*')) continue;
    for (const part of m[1].split(',')) {
      const name = part.split(/\s+as\s+/)[0].trim();
      if (!name || name.startsWith('type ')) continue;
      if (!have.has(name)) problems.push(`${file.replace(ROOT, '')}: '${name}' is not exported by ${spec}`);
    }
  }
}

/*
 * THE OTHER DIRECTION: a helper CALLED but never imported.
 *
 * `avatar is not defined` shipped to a screenshot because every check here
 * looked at the import list and nothing looked at the code. The module
 * parses, every named import resolves, and the page still dies the moment
 * the function runs — which on a lazily-rendered pane is not at load time,
 * so even opening the app can miss it.
 *
 * Deliberately NARROW: only names the shared modules actually export, only
 * where they are called as `name(`, and only when the file neither imports
 * nor declares them. That is the exact bug class, without pretending to be
 * a scope analyser.
 */
const shared = new Map();
for (const [file, names] of exportsOf) {
  if (/\/shared\/[A-Za-z0-9_-]+\.js$/.test(file)) for (const n of names) shared.set(n, file);
}

for (const file of files) {
  /*
   * THE SHARED MODULES ARE SCANNED TOO, and skipping them was the first
   * version's whole failure: the bug that prompted this check — gallery.js
   * calling `avatar()` without importing it — lived in exactly the file the
   * check excused. A module that exports a name and a module that uses one
   * are not different populations. Anything they legitimately define is in
   * `declared`/`defined` already.
   */
  const src = await readFile(file, 'utf8');
  /* Comments hold prose full of words like note(), and a doc comment is not
   * a call site. Strip them before looking for one. */
  const code = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');
  const imported = new Set();
  for (const m of code.matchAll(/import\s*\{([^}]*)\}\s*from/g)) {
    for (const part of m[1].split(',')) {
      const as = part.split(/\s+as\s+/);
      const name = (as[1] ?? as[0]).trim();
      if (name) imported.add(name);
    }
  }
  const declared = new Set();
  for (const m of code.matchAll(/(?:^|\s)(?:function|const|let|var|class)\s+([A-Za-z0-9_$]+)/g)) declared.add(m[1]);

  /*
   * A PARAMETER IS A DECLARATION. `pager(pagination, state, go)` takes a
   * `go` callback and page.js exports a `go()`; without this the parameter
   * is reported as a missing import. Found the moment the scan was widened
   * past ui.js and gallery.js — which is also why it was never hit before.
   *
   * AND `async (` IS ONE OF THE THREE WAYS A PARAMETER LIST STARTS. The
   * alternation ended in `\b`, which is zero-width between a word character
   * and a non-word one — and the character before the paren in
   * `async ({ host, setTitle }) => {` is a space, so there is no boundary
   * there and the whole of `page()`'s bag was invisible to this scan. It
   * never showed because every screen so far destructured only `host` and
   * `me`, neither of which any shared module exports. The first screen to
   * take `setTitle` from the bag was reported for not importing it.
   */
  for (const m of code.matchAll(/(?:function\s*[A-Za-z0-9_$]*\s*|=>\s*|\basync\s*|\b)\(([^()]*)\)\s*(?:=>|\{)/g)) {
    for (const part of m[1].split(',')) {
      const name = part.replace(/[{}[\]]/g, ' ').trim()
        .replace(/^\.\.\./, '').split(/[=:]/)[0].trim();
      if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) declared.add(name);
    }
  }

  /* A method DEFINITION is not a call. `async note(refId) {` inside an
   * object literal matched the call pattern and reported the repository for
   * failing to import its own endpoint. */
  const defined = new Set();
  for (const m of code.matchAll(/(?:^|[\s,{])(?:async\s+)?([A-Za-z_$][A-Za-z0-9_$]*)\s*\([^()]*\)\s*\{/g)) defined.add(m[1]);

  const seen = new Set();
  for (const m of code.matchAll(/(?<![.\w$])([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g)) {
    const name = m[1];
    if (seen.has(name) || !shared.has(name)) continue;
    if (imported.has(name) || declared.has(name) || defined.has(name)) continue;
    seen.add(name);
    problems.push(`${relative(ROOT, file)}: calls '${name}()' but never imports it`);
  }
}

for (const p of problems) console.log(p);
console.log(problems.length === 0 ? `named imports all resolve, and nothing calls what it has not imported (${files.length} modules)` : `FAILURES=${problems.length}`);
process.exit(problems.length ? 1 : 0);
