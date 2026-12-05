/* Named imports must actually be exported. The browser only says so at runtime. */
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';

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

for (const p of problems) console.log(p);
console.log(problems.length === 0 ? `named imports all resolve (${files.length} modules)` : `FAILURES=${problems.length}`);
process.exit(problems.length ? 1 : 0);
