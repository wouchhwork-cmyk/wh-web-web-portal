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

/**
 * A missing address gets the portal's own 404 page.
 *
 * WHAT THIS REPLACED was `<h1>404</h1>`: the server's status line handed to
 * a person as though it were a sentence, in the browser's default serif.
 *
 * ONLY FOR DOCUMENTS. A missing stylesheet or module must not come back as
 * a page of HTML — the status is what the browser acts on, and a script tag
 * handed an HTML body reports a syntax error somewhere in the middle of the
 * markup, which sends whoever is debugging it a long way from the missing
 * file. So anything with an extension that is not `.html` keeps the short
 * answer it always had.
 *
 * THE STATUS STAYS 404 either way. A pretty page served as 200 is the one
 * version of this that is worse than no page at all: every crawler, link
 * checker and fetch in the world then believes the address works.
 */
async function notFound(portal, path, response) {
  const ext = extname(path);
  if (ext && ext !== '.html') {
    response.writeHead(404, { 'content-type': TYPES['.html'] }).end('<h1>404</h1>');
    return;
  }
  try {
    const body = await readFile(join(portal.root, '404.html'));
    response.writeHead(404, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
    response.end(body);
  } catch {
    /* The 404 page itself is missing. Say so plainly rather than recursing
     * into the thing that is not there. */
    response.writeHead(404, { 'content-type': TYPES['.html'] }).end('<h1>404</h1>');
  }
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
      await notFound(portal, path, response);
    }
  });
}

for (const portal of PORTALS) {
  serve(portal).listen(portal.port, () => {
    console.log(`${portal.name.padEnd(10)} → http://localhost:${portal.port}`);
  });
}
