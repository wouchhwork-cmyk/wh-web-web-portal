/**
 * The seam.
 *
 * Pages import `data` from here and nothing else. Which implementation answers
 * is one line of config, so turning the prototype into the real thing is a
 * flag flip rather than a rewrite — and, just as importantly, a flag flip
 * BACK, so a screen can still be worked on when the API is down or a tenant's
 * data is not fit to look at.
 *
 * `http.source.js` does not exist yet. It will implement exactly these method
 * names against `shared/api.js`, and the day it does, nothing in any page
 * changes.
 */

import { CONFIG } from '../config.js';
import { source as fixtures } from './fixtures.source.js';

let active = fixtures;

if (CONFIG.dataSource === 'http') {
  /*
   * Deliberately a hard failure rather than a silent fall back to fixtures.
   * A portal that quietly serves invented data when the API is unreachable is
   * the single worst outcome available here.
   */
  throw new Error(
    "CONFIG.dataSource is 'http' but shared/data/http.source.js has not been written yet.",
  );
}

/*
 * A diagnostic, off unless a probe asks for it. `tools/shapes.probe.html` sets
 * the flag, drives every screen, and reports property reads that could never
 * have resolved — the class of bug that `undefined` hides perfectly and that
 * every other check in `tools/` is blind to. See `watch-shapes.js`.
 */
if (globalThis.sessionStorage?.getItem('watch-shapes')) {
  const { watchShapes } = await import('./watch-shapes.js');
  active = watchShapes(active);
}

export const data = active;

/** True while screens are showing invented data. The shell renders a banner. */
export const usingFixtures = active.kind === 'fixtures';
