/*
 * DOES THE POINTER RULE ACTUALLY WIN?
 *
 * `css/motion.css` says that anything the pointer causes happens on the same
 * frame. Whether it does is a cascade question, and a cascade question cannot
 * be answered by reading the file: it depends on what else declares the same
 * property, in which sheet, at what specificity. Reasoning about `:is()`
 * specificity by hand gets this wrong — I did, and the arithmetic said the
 * rule would lose to `.btn:hover` when in fact nothing else declares
 * `transition-duration` on a hover state at all, so there is no contest.
 *
 * So this asks the browser. It forces the `:hover` pseudo-state through the
 * DevTools protocol — which is the only way to read a hover style without a
 * real pointer — and prints the computed duration for one element of each
 * kind the rule is supposed to cover.
 *
 * Needs the enterprise dev server up on 5174, and `tools/motion.probe.html`
 * copied into `enterprise/` the same way every other probe is. Run:
 *
 *     cp tools/motion.probe.html enterprise/ && node tools/hover.mjs
 *     rm enterprise/motion.probe.html
 *
 * Every row should read 0s. A row that reads anything else is a surface the
 * highlight trails the cursor on.
 */
const PORT = 9333;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = `http://localhost:5174/motion.probe.html`;
const WANT = ['a.navlink', 'button.btn', 'div.row', 'div.tile', 'tbody tr'];

const { spawn } = await import('node:child_process');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run',
  `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/cd-hover-check', URL],
  { stdio: 'ignore' });

let page;
for (let i = 0; i < 20 && !page; i++) {
  await sleep(500);
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    page = list.find(t => t.type === 'page' && t.url.includes('motion.probe'));
  } catch { /* chrome not listening yet */ }
}
if (!page) {
  console.error('could not reach the probe — is the 5174 server up, and is '
    + 'tools/motion.probe.html copied into enterprise/?');
  proc.kill();
  process.exit(1);
}

const sock = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise(res => {
  const i = ++id;
  pending.set(i, res);
  sock.send(JSON.stringify({ id: i, method, params }));
});
sock.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
};
await new Promise(r => { sock.onopen = r; });
await send('DOM.enable');
await send('CSS.enable');
await sleep(1200);

const { root } = await send('DOM.getDocument', { depth: -1 });
let bad = 0;
for (const selector of WANT) {
  const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector });
  if (!nodeId) { console.log(`${selector.padEnd(16)} NOT FOUND`); bad++; continue; }
  await send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['hover'] });
  const { computedStyle } = await send('CSS.getComputedStyleForNode', { nodeId });
  await send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
  const d = computedStyle.find(p => p.name === 'transition-duration');
  const value = d ? d.value : '?';
  const ok = /^0s(,\s*0s)*$/.test(value);
  if (!ok) bad++;
  console.log(`${selector.padEnd(16)} ${ok ? 'ok  ' : 'SLOW'} ${value}`);
}
sock.close();
proc.kill();
console.log(bad
  ? `${bad} surface(s) make the highlight trail the cursor`
  : 'every pointer-caused state lands on the same frame');
process.exit(bad ? 1 : 0);
