/**
 * A record of every property read that could never have resolved.
 *
 * WHY THIS EXISTS. `workload()` read `c.handle` and `c.lastAt` for as long as
 * the method had existed. Those are the keys the thread *builder* takes; what
 * it writes are `customer.handle` and `lastMessageAt`. Both reads produced
 * `undefined`, forever, and nothing anywhere said so: not the import check,
 * not the export check, not the module parse, not nine passing probes, not a
 * screenshot — because the field was never rendered anywhere a reader would
 * miss it. It was found by accident, by writing a tenth probe that happened
 * to print one of them.
 *
 * `undefined` is JavaScript's answer to a question about a key that is not
 * there, and it is indistinguishable from a key that is there and empty. So
 * the only way to catch this class is to watch the reads themselves.
 *
 * OFF UNLESS ASKED FOR. Nothing imports this in the ordinary run; the seam in
 * `index.js` loads it only when `sessionStorage` carries the flag, which only
 * `tools/shapes.probe.html` sets. The proxy is not free and it has no business
 * anywhere near a screen somebody is looking at.
 *
 * WHAT IT CANNOT SEE. A read reached through a destructure of an already-read
 * object, anything the screen computed for itself, and any key on a value that
 * never came out of the data layer. It is a net with a known mesh size, not a
 * proof.
 */

export const FLAG = 'watch-shapes';
const STORE = 'watch-shapes:found';

/*
 * Reads every host makes on its own, which mean nothing about our shapes.
 * `then` is the big one: `await x` asks every value whether it is a promise.
 */
const HOST_KEYS = new Set([
  'then', 'toJSON', 'constructor', 'prototype', 'valueOf', 'toString',
  'hasOwnProperty', 'nodeType', 'nodeName', 'tagName', 'length', 'inspect',
  '$$typeof', 'Symbol(Symbol.toPrimitive)',
]);

const found = new Map();   // "path.key" -> { path, key, had: [...], hits }
const everPresent = new Set();

/*
 * SEEDED FROM WHAT EARLIER PAGES SAW, and this is the whole trick. Every
 * navigation builds a fresh module graph, so these two start empty on every
 * screen. The first version wrote them straight to storage, which meant each
 * screen ERASED the one before it and the report described the last page
 * visited rather than the walk — it found five things and hid the rest.
 */
(function seed() {
  try {
    const prior = JSON.parse(sessionStorage.getItem(STORE) || 'null');
    if (!prior) return;
    for (const row of prior.missing || []) found.set(`${row.path}.${row.key}`, row);
    for (const key of prior.present || []) everPresent.add(key);
  } catch { /* nothing kept yet */ }
}());

function flush() {
  try {
    sessionStorage.setItem(STORE, JSON.stringify({
      missing: [...found.values()],
      present: [...everPresent],
    }));
  } catch { /* storage full or blocked: the in-memory copy still works */ }
}

/*
 * A screen that reads only fields that exist still teaches us something —
 * that those fields exist — and it never calls record(). Without this it
 * would leave nothing behind, and a key it proved real would be reported as
 * imaginary by the next screen that reads it on an object lacking it.
 */
globalThis.addEventListener?.('pagehide', flush);
globalThis.addEventListener?.('visibilitychange', flush);
setInterval(flush, 1000);

function record(path, key, had) {
  const id = `${path}.${key}`;
  const row = found.get(id);
  if (row) { row.hits += 1; return; }
  found.set(id, { path, key, had: had.slice(0, 14), hits: 1 });
  flush();
}

function wrap(value, path) {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return value;

  return new Proxy(value, {
    get(target, key, receiver) {
      if (typeof key === 'symbol') return Reflect.get(target, key, receiver);

      const isIndex = Array.isArray(target) && /^\d+$/.test(key);
      const onArray = Array.isArray(target) && key in Array.prototype;

      if (!isIndex && !onArray && !HOST_KEYS.has(key)) {
        if (key in target) everPresent.add(key);
        else record(path, key, Object.keys(target));
      }
      return wrap(Reflect.get(target, key, receiver),
        isIndex ? `${path}[]` : (path ? `${path}.${key}` : key));
    },
  });
}

/**
 * Wraps a data source so everything it hands back is watched.
 *
 * The wrap is at the method boundary rather than inside `clone()`, so this
 * stays a property of the seam and the fixtures know nothing about it.
 */
export function watchShapes(source) {
  const out = {};
  for (const [group, value] of Object.entries(source)) {
    if (typeof value !== 'object' || value === null) { out[group] = value; continue; }
    out[group] = {};
    for (const [name, method] of Object.entries(value)) {
      out[group][name] = typeof method === 'function'
        ? async (...args) => wrap(await method.apply(value, args), `${group}.${name}()`)
        : method;
    }
  }
  return out;
}

/** What the run saw. Read from the probe after driving every screen. */
export function readFindings() {
  try { return JSON.parse(sessionStorage.getItem(STORE) || '{"missing":[],"present":[]}'); }
  catch { return { missing: [], present: [] }; }
}
