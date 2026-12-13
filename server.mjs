// 零依赖静态服务器：node server.mjs [--open] [--port 4173]
// 项目使用原生 ES Module，必须通过 http 打开（file:// 会被浏览器的模块跨域策略拦住）。
import { createServer } from 'node:http';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { exec } from 'node:child_process';

const ROOT = process.cwd();
const argv = process.argv.slice(2);
const portArg = argv.indexOf('--port');
const PORT = Number(portArg >= 0 ? argv[portArg + 1] : process.env.PORT || 4173);
const OPEN = argv.includes('--open');
// --open 后面可以跟一个路径，例如：node server.mjs --open /editor.html
const OPEN_PATH = argv.find((arg, index) => arg.startsWith('/') && argv[index - 1] === '--open') || '';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  const p = normalize(join(ROOT, decoded)).replace(/[\\/]+$/, '');
  if (p !== ROOT && !p.startsWith(ROOT + sep)) return null;
  return p;
}

// ── 编辑器保存接口 ────────────────────────────────────
// 只给本机的编辑器用：只接受 src/data 下的 .json，内容必须能解析成 JSON。
// 服务本身只监听 127.0.0.1，发布出去的静态站点里没有这个接口。

const DATA_DIR = join(ROOT, 'src', 'data');
const MAX_BODY = 4 * 1024 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) { reject(new Error('内容太大')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}

async function handleSave(req, res) {
  const remote = req.socket.remoteAddress || '';
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote)) {
    sendJson(res, 403, { ok: false, error: '只允许本机保存' });
    return;
  }
  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch (err) {
    sendJson(res, 400, { ok: false, error: `请求内容有问题：${err.message}` });
    return;
  }
  const { file, text } = payload || {};
  if (typeof file !== 'string' || typeof text !== 'string') {
    sendJson(res, 400, { ok: false, error: '缺少 file 或 text' });
    return;
  }
  const target = safePath(`/${file}`);
  if (!target || !target.startsWith(DATA_DIR + sep) || extname(target).toLowerCase() !== '.json') {
    sendJson(res, 403, { ok: false, error: '只能写 src/data 下的 .json 文件' });
    return;
  }
  try {
    JSON.parse(text);
  } catch (err) {
    sendJson(res, 400, { ok: false, error: `不是合法的 JSON：${err.message}` });
    return;
  }
  try {
    await writeFile(target, text, 'utf8');
  } catch (err) {
    sendJson(res, 500, { ok: false, error: `写入失败：${err.message}` });
    return;
  }
  console.log(`  已保存 ${file}`);
  sendJson(res, 200, { ok: true });
}

const server = createServer(async (req, res) => {
  if (req.method === 'POST' && req.url.split('?')[0] === '/api/save') {
    await handleSave(req, res);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end('Method Not Allowed');
    return;
  }
  let filePath = safePath(req.url === '/' ? '/index.html' : req.url);
  if (!filePath) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    let info = await stat(filePath);
    if (info.isDirectory()) {
      filePath = join(filePath, 'index.html');
      info = await stat(filePath);
    }
    const body = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(body);
  } catch {
    // 无扩展名的路径回退到入口页（方便以后接路由）
    if (!extname(filePath)) {
      try {
        const body = await readFile(join(ROOT, 'index.html'));
        res.writeHead(200, { 'Content-Type': MIME['.html'] }).end(body);
        return;
      } catch { /* ignore */ }
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 Not Found');
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`端口 ${PORT} 已被占用，试试： node server.mjs --port ${PORT + 1}`);
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORT}/`;
  const editor = `${url}editor.html`;
  console.log(`\n  残响学园 · DEMO 已启动\n  游戏    ${url}\n  编辑器  ${editor}\n  按 Ctrl+C 停止\n`);
  const openTarget = OPEN_PATH ? `${url}${OPEN_PATH.replace(/^\//, '')}` : url;
  if (OPEN && process.platform === 'win32') exec(`start "" "${openTarget}"`);
});
