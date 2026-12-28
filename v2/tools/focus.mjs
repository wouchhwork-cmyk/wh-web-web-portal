/*
 * IS THERE A FOCUS RING, AND IS IT THE SAME ONE?
 *
 * base.css says one ring everywhere, drawn on :focus-visible. Whether that
 * is what a keyboard user actually gets is a cascade question, and this
 * product had two ways of losing it that reading the file will not show:
 *
 *   1. A rule like `.thread:focus { outline: none }` is specificity (0,2,0)
 *      and the base ring is (0,1,0), because :where() contributes nothing.
 *      :focus-visible implies :focus, so the "none" wins WHILE THE ELEMENT
 *      IS KEYBOARD-FOCUSED, and the row shows no ring at all. The sibling
 *      rule next to it sets outline-offset, which makes the file read as
 *      though a ring is intended.
 *   2. A ring declared on a sibling (`input:focus-visible + .track`) cannot
 *      come from the base sheet, because the focused element is not the one
 *      being painted. Delete the local rule as a duplicate and the ring
 *      silently goes.
 *
 * Both are invisible to a human reading CSS and to every static checker we
 * have. So this forces :focus-visible through the DevTools protocol and
 * reads what is actually computed.
 *
 *     cp tools/focus.probe.html enterprise/ && node tools/focus.mjs
 *     rm enterprise/focus.probe.html
 */
const PORT = 9334;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = 'http://localhost:5174/focus.probe.html';

/* id to force focus on -> id to read the ring from. They differ wherever the
   ring is painted on something other than the focused element. */
const WANT = [
  ['t-navlink', 't-navlink'], ['t-btn', 't-btn'], ['t-star', 't-star'],
  ['t-open', 't-open'], ['t-chartwrap', 't-chartwrap'],
  ['t-notebox', 't-notebox'], ['t-pickersearch', 't-pickersearch'],
  ['t-tr', 't-tr'], ['t-check', 't-check'], ['t-radio', 't-radio'],
  /* The switch paints its own ring: it IS the input. The pair used to read
     `t-track`, a span from an implementation controls.css deleted, and so
     reported NONE for a control that has had a ring all along. */
  ['t-switchinput', 't-switchinput'], ['t-stageinput', 't-stagepick'],
];

const { spawn } = await import('node:child_process');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run',
  `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/cd-focus-check', URL],
  { stdio: 'ignore' });

let page;
for (let i = 0; i < 20 && !page; i++) {
  await sleep(500);
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    page = list.find(t => t.type === 'page' && t.url.includes('focus.probe'));
  } catch { /* not listening yet */ }
}
if (!page) {
  console.error('could not reach the probe — is 5174 up, and is '
    + 'tools/focus.probe.html copied into enterprise/?');
  proc.kill(); process.exit(1);
}

const sock = new WebSocket(page.webSocketDebuggerUrl);
let id = 0; const pending = new Map();
const send = (method, params = {}) => new Promise(res => {
  const i = ++id; pending.set(i, res);
  sock.send(JSON.stringify({ id: i, method, params }));
});
sock.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
};
await new Promise(r => { sock.onopen = r; });
await send('DOM.enable'); await send('CSS.enable');
await sleep(1000);

const { root } = await send('DOM.getDocument', { depth: -1 });
const find = async sel => (await send('DOM.querySelector', { nodeId: root.nodeId, selector: sel })).nodeId;
let bad = 0;
for (const [focusId, paintId] of WANT) {
  const fNode = await find('#' + focusId);
  const pNode = focusId === paintId ? fNode : await find('#' + paintId);
  if (!fNode || !pNode) { console.log(`${focusId.padEnd(16)} NOT FOUND`); bad++; continue; }
  await send('CSS.forcePseudoState', { nodeId: fNode, forcedPseudoClasses: ['focus', 'focus-visible'] });
  const { computedStyle } = await send('CSS.getComputedStyleForNode', { nodeId: pNode });
  await send('CSS.forcePseudoState', { nodeId: fNode, forcedPseudoClasses: [] });
  const get = n => (computedStyle.find(p => p.name === n) || {}).value || '?';
  const style = get('outline-style'), width = get('outline-width'),
        colour = get('outline-color'), offset = get('outline-offset');
  const ok = style !== 'none' && parseFloat(width) >= 2;
  if (!ok) bad++;
  const where = focusId === paintId ? '' : ` (painted on #${paintId})`;
  console.log(`${focusId.padEnd(16)} ${ok ? 'ring' : 'NONE'}  ${style} ${width} ${colour} offset ${offset}${where}`);
}
sock.close(); proc.kill();
console.log(bad ? `\n${bad} control(s) show no focus ring to a keyboard user`
                : '\nevery control shows the ring');
process.exit(bad ? 1 : 0);
