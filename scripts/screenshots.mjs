// Takes 1920x1080 screenshots of key game moments with headless Chrome over the
// DevTools protocol. No extra dependencies (Node 22+ has a global WebSocket).
//
//   npm run dev                      (in another terminal)
//   node scripts/screenshots.mjs [url] [outDir] [shot ...]
//
// Shots: spawn idle flicker charging miss hint hit danger escape. Default: all.
// Set CHROME to a browser path if Chrome is not in the default location.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url = 'http://localhost:5173/?mode=duel', outDir = 'docs/screenshots', ...only] = process.argv.slice(2);
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333;
const W = 1920;
const H = 1080;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(outDir, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'shots-'));
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  `--window-size=${W},${H}`, '--hide-scrollbars', '--mute-audio', 'about:blank',
], { stdio: 'ignore' });

async function target() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('Chrome did not start');
}

const ws = new WebSocket(await target());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let nextId = 1;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });

const evaluate = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result.value;
const shot = async (name) => {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, `${name}.png`), Buffer.from(data, 'base64'));
  console.log('saved', name);
};
// Phaser reads button state, so moves carry no button and presses carry one.
const mouse = (type, x, y, button = 'left') =>
  send('Input.dispatchMouseEvent', {
    type, x, y,
    button: type === 'mouseMoved' ? 'none' : button,
    buttons: type === 'mousePressed' ? (button === 'left' ? 1 : 2) : 0,
    clickCount: type === 'mouseMoved' ? 0 : 1,
  });
const key = async (code, keyName, vk, holdMs = 40) => {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName, windowsVirtualKeyCode: vk });
  await sleep(holdMs);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName, windowsVirtualKeyCode: vk });
};

// Reads the live round from the dev-only window.__game hook.
const state = () => evaluate(`(() => { const s = window.__game.scene.getScene('Match');
  return { phase: s.state.phase, bug: s.state.bug.cell, cols: s.rules.cols, rows: s.rules.rows }; })()`);
const cellXY = (cell) => evaluate(`window.__cellCenter(${JSON.stringify(cell)})`);

async function fresh() {
  await send('Page.navigate', { url });
  for (let i = 0; i < 50; i++) {
    await sleep(100);
    if (await evaluate(`!!(window.__game && window.__game.scene.getScene('Match')?.state)`)) return;
  }
  throw new Error('Game did not start (is this a dev build?)');
}
const waitLive = async () => { while ((await state()).phase !== 'live') await sleep(50); };
/** A cell in the opposite quarter of the board from the bug. */
const far = ({ bug, cols, rows }) => ({
  col: bug.col < cols / 2 ? Math.floor(cols * 0.8) : Math.floor(cols * 0.15),
  row: bug.row < rows / 2 ? Math.floor(rows * 0.75) : Math.floor(rows * 0.2),
});

const shots = {
  async spawn() { await fresh(); await sleep(450); await shot('spawn-reveal'); },
  async idle() {
    await fresh(); await waitLive();
    const p = await cellXY(far(await state()));
    await mouse('mouseMoved', p.x, p.y); await sleep(1200); await shot('idle-board');
  },
  async flicker() {
    await fresh(); await waitLive();
    const { bug } = await state();
    const dir = bug.col < (await state()).cols / 2 ? ['KeyD', 'd', 68] : ['KeyA', 'a', 65];
    await key(...dir); await sleep(60); await shot('bug-flicker');
  },
  async charging() {
    await fresh(); await waitLive();
    const p = await cellXY(far(await state()));
    await mouse('mouseMoved', p.x, p.y); await mouse('mousePressed', p.x, p.y);
    await sleep(650); await shot('strike-charging');
    await mouse('mouseReleased', p.x, p.y);
  },
  async miss() {
    await fresh(); await waitLive();
    const p = await cellXY(far(await state()));
    await mouse('mouseMoved', p.x, p.y); await mouse('mousePressed', p.x, p.y);
    await sleep(300); await mouse('mouseReleased', p.x, p.y); await sleep(500); await shot('strike-miss');
  },
  async hint() {
    await fresh(); await waitLive();
    await mouse('mousePressed', 960, 600, 'right'); await mouse('mouseReleased', 960, 600, 'right');
    await sleep(400); await shot('hint');
  },
  async hit() {
    await fresh(); await waitLive();
    const p = await cellXY((await state()).bug);
    await mouse('mouseMoved', p.x, p.y); await mouse('mousePressed', p.x, p.y);
    await sleep(150); await mouse('mouseReleased', p.x, p.y);
    await sleep(250); await shot('hit-burst');
    await sleep(700); await shot('hit-banner');
  },
  async danger() {
    await fresh(); await waitLive();
    const ticks = await evaluate(`window.__game.scene.getScene('Match').rules.liveTicks`);
    await sleep((ticks / 60 - 2.5) * 1000); await shot('timer-last-seconds');
  },
  async escape() {
    await fresh(); await waitLive();
    await evaluate(`(() => { const s = window.__game.scene.getScene('Match'); return s.rules.liveTicks; })()`)
      .then((ticks) => sleep((ticks / 60) * 1000 + 250));
    await shot('escape-404-glitch');
    await sleep(900); await shot('escape-404-banner');
  },
};

try {
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  for (const [name, run] of Object.entries(shots)) if (!only.length || only.includes(name)) await run();
} finally {
  ws.close();
  chrome.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold files */ }
}
