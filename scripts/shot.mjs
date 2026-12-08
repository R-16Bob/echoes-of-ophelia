// 按精确视口截图 / 取值：用来检查不同分辨率下的排版。零依赖，直接跑 Chrome。
// 用法：
//   node scripts/shot.mjs <url> <宽> <高> <输出.png> [注入脚本.js]
//   node scripts/shot.mjs <url> <宽> <高> --eval [注入脚本.js]
// 说明：`--window-size` 会被窗口边框吃掉约 148px 高度，所以这里用 CDP 的
//      Emulation.setDeviceMetricsOverride 设定真实可视区（笔记本按 1366x620 看）。
//      Chrome 的 profile 目录写在系统临时目录、退出即清，**不要**写到项目根目录
//      （否则会攒出一堆 .chrome-* / 18MB 的缓存，把根目录弄脏）。

import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const [, , url, w = '1366', h = '620', out = 'shots/shot.png', extra] = process.argv;
const evalOnly = out === '--eval';
const scriptFile = evalOnly ? extra : out.endsWith('.js') ? out : extra;
const shotPath = evalOnly ? null : out;
const port = 9700 + Math.floor(Math.random() * 500);
const profileDir = join(process.env.TEMP || tmpdir(), `alice-shot-${port}`);

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profileDir}`,
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 收尾：关掉 Chrome 再删 profile，别在临时目录里留 18MB 垃圾。
let cleaned = false;
async function cleanup() {
  if (cleaned) return;
  cleaned = true;
  try { chrome.kill(); } catch { /* 已经退出 */ }
  await sleep(300);
  try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* 句柄未释放，留给系统 */ }
}

// Ctrl+C / 被中断也要收干净，否则又会留下一个 18MB 目录。
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { cleanup().finally(() => process.exit(1)); });
}

async function target() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page;
    } catch { /* 还在启动 */ }
    await sleep(100);
  }
  throw new Error('Chrome 没有启动');
}

let ws = null;
try {
  const page = await target();
  ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  });
  const send = (method, params = {}) => new Promise((resolve) => {
    id += 1;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });

  await new Promise((r) => ws.addEventListener('open', r));
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: Number(w), height: Number(h), deviceScaleFactor: 1, mobile: false,
  });
  await send('Page.navigate', { url });
  await sleep(1300);

  if (scriptFile) {
    const expression = readFileSync(scriptFile, 'utf8');
    const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.result?.exceptionDetails) console.log('EXCEPTION:', res.result.exceptionDetails.text);
    else if (res.result?.result?.value !== undefined) console.log(res.result.result.value);
    await sleep(350);
  }

  if (shotPath) {
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync(shotPath, Buffer.from(shot.result.data, 'base64'));
    console.log('saved', shotPath, `${w}x${h}`);
  }
} finally {
  try { if (ws) ws.close(); } catch { /* 已关闭 */ }
  await cleanup();
}

process.exit(0);
