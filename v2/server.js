#!/usr/bin/env node
/**
 * Two servers, two ports, no dependencies.
 *
 * THE STAFF CONSOLE IS NOT A PATH ON THE BUSINESS'S SITE. In production the two
 * portals are separate domains and a business user can never reach ours, so
 * development serves them as two separate origins too — not one tree with two
 * folders in it.
 *
 * That is a real guarantee rather than a convention: each server is rooted at
 * its own portal directory, so there is no URL on the enterprise origin that
 * resolves to a staff file. A link someone adds by accident cannot work, which
 * is the only kind of enforcement worth having.
 *
 * `/shared/*` is mounted explicitly on both, because the shared library is the
 * one thing the two deployments genuinely do have in common.
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const V2 = fileURLToPath(new URL('.', import.meta.url));
const SHARED = join(V2, 'shared');

const PORTALS = [
  { name: 'enterprise', root: join(V2, 'enterprise'), port: Number(process.env.PORT_ENTERPRISE || 5174) },
  { name: 'staff', root: join(V2, 'staff'), port: Number(process.env.PORT_STAFF || 5175) },
];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

/**
 * Resolves a URL path inside one directory, or returns null.
 *
 * normalize() then a prefix check with a trailing separator: without the
 * separator, '/Users/.../v2/staff-notes' passes a startsWith test for
 * '/Users/.../v2/staff'. A dev server on a laptop is still a server.
 */
function resolveWithin(base, path) {
  const target = join(base, normalize(path));
  return target === base || target.startsWith(base + sep) ? target : null;
}

function serve(portal) {
  return createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);

    const target = path.startsWith('/shared/')
      ? resolveWithin(SHARED, path.slice('/shared'.length))
      : resolveWithin(portal.root, path);

    if (target === null) {
      response.writeHead(403, { 'content-type': TYPES['.html'] }).end('<h1>403</h1>');
      return;
    }

    try {
      const info = await stat(target);
      const file = info.isDirectory() ? join(target, 'index.html') : target;
      const body = await readFile(file);
      response.writeHead(200, {
        'content-type': TYPES[extname(file)] || 'application/octet-stream',
        'cache-control': 'no-store',
      });
      response.end(body);
    } catch {
      response.writeHead(404, { 'content-type': TYPES['.html'] }).end('<h1>404</h1>');
    }
  });
}

for (const portal of PORTALS) {
  serve(portal).listen(portal.port, () => {
    console.log(`${portal.name.padEnd(10)} → http://localhost:${portal.port}`);
  });
}
