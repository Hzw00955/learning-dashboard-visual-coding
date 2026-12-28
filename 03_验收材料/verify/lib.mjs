// 验收脚本公共库：静态服务器 + Playwright 启动 + 少量断言工具
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '../..');
export const APP_DIR = path.join(ROOT, '02_参考成品');
export const DATA_DIR = path.join(ROOT, '01_输入素材/data');
export const VERIFY_DIR = __dirname;
export const SHOTS_DIR = path.join(VERIFY_DIR, 'screenshots');
export const GOLDEN_DIR = path.join(VERIFY_DIR, 'golden');

export const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

/** 启动 02_参考成品 静态服务器；port=0 由系统分配，返回 { url, port, close } */
export function startStaticServer({ rootDir = APP_DIR, port = 0 } = {}) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const u = new URL(req.url, 'http://127.0.0.1');
        let rel = decodeURIComponent(u.pathname);
        if (rel === '/') rel = '/index.html';
        const file = path.normalize(path.join(rootDir, rel));
        if (!file.startsWith(rootDir)) { res.writeHead(403); res.end('forbidden'); return; }
        if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
        const ext = path.extname(file).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        fs.createReadStream(file).pipe(res);
      } catch (e) {
        res.writeHead(500); res.end(String(e.message || e));
      }
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const p = server.address().port;
      resolve({ url: `http://127.0.0.1:${p}/`, port: p, close: () => new Promise((r) => server.close(() => r())) });
    });
  });
}

export async function loadPlaywright() {
  return import('playwright');
}

/** 打开看板页面；返回 { browser, context, page, consoleErrors, pageErrors, close } */
export async function openApp({ viewport = { width: 1440, height: 900 }, reuseBrowser = null } = {}) {
  const { chromium } = await loadPlaywright();
  const server = await startStaticServer();
  const browser = reuseBrowser || await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport, acceptDownloads: true, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e && e.message ? e.message : e)));
  await page.goto(server.url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__APP_READY === true, null, { timeout: 15000 });
  const close = async () => {
    await context.close();
    if (!reuseBrowser) await browser.close();
    await server.close();
  };
  return { browser, context, page, serverUrl: server.url, consoleErrors, pageErrors, close };
}

export function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
}
export function assertEq(actual, expected, msg) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`ASSERT FAILED: ${msg}\n  actual:   ${JSON.stringify(actual)}\n  expected: ${JSON.stringify(expected)}`);
  }
}
export function near(a, b, eps, msg) {
  if (!(Math.abs(a - b) <= eps)) throw new Error(`ASSERT FAILED: ${msg} (actual ${a}, expected ${b} ± ${eps})`);
}
export function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); return dir; }
export function fmt2(n) { return (Math.round(n * 100) / 100).toFixed(2); }
