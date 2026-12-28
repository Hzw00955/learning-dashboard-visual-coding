// 视觉回归：6 个关键状态截图（1440×900 ×5 + 375×812 ×1），与 golden/ 逐像素比对（阈值 ≤0.5%）
// 用法：node verify/visual-diff.mjs            -> 比对并把结果写入 verify/visual_report.json
//       node verify/visual-diff.mjs --update   -> 重新生成 golden/ 基准图（仅首次或有意改版后）
import fs from 'node:fs';
import path from 'node:path';
import { openApp, ensureDir, GOLDEN_DIR, VERIFY_DIR } from './lib.mjs';

const UPDATE = process.argv.includes('--update');
const DIFF_DIR = ensureDir(path.join(VERIFY_DIR, 'diffs'));
ensureDir(GOLDEN_DIR);
const THRESHOLD = 0.005; // 0.5%

const SCENES = [
  {
    name: 'g1_default_1440x900', viewport: { width: 1440, height: 900 },
    async prep(page) { await page.click('#btn-reset'); },
  },
  {
    name: 'g2_filter_c3fex_1440x900', viewport: { width: 1440, height: 900 },
    async prep(page) {
      await page.click('#btn-reset');
      await page.locator('#filter-class input[value="高二(3)班"]').check();
      await page.locator('#filter-gender input[value="女"]').check();
      await page.locator('#filter-exam input[value="期末考试"]').check();
      await page.locator('#filter-kp input[value="概率统计"]').check();
    },
  },
  {
    name: 'g3_empty_1440x900', viewport: { width: 1440, height: 900 },
    async prep(page) {
      await page.click('#btn-reset');
      await page.locator('#filter-class input[value="高二(3)班"]').check();
      await page.locator('#filter-gender input[value="男"]').check();
      await page.locator('#filter-exam input[value="第一次月考"]').check();
      await page.locator('#filter-kp input[value="概率统计"]').check();
    },
  },
  {
    name: 'g4_sort_score_desc_1440x900', viewport: { width: 1440, height: 900 },
    async prep(page) {
      await page.click('#btn-reset');
      await page.selectOption('#sort-select', 'score:desc');
      await page.fill('#table-search', 'G1');
    },
  },
  {
    name: 'g5_tooltip_focus_1440x900', viewport: { width: 1440, height: 900 },
    async prep(page) {
      await page.click('#btn-reset');
      await page.locator('#hist-chart .hist-bar').first().focus();
      await page.waitForFunction(() => !document.querySelector('#tooltip').hidden);
    },
  },
  {
    name: 'g6_mobile_375x812', viewport: { width: 375, height: 812 },
    async prep(page) { await page.click('#btn-reset'); },
  },
];

async function pixelDiff(page, a64, b64) {
  return page.evaluate(async ([a, b]) => {
    const load = async (b64s) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64s;
      await img.decode();
      return img;
    };
    const ia = await load(a); const ib = await load(b);
    if (ia.width !== ib.width || ia.height !== ib.height) {
      return { sizeMismatch: true, a: [ia.width, ia.height], b: [ib.width, ib.height] };
    }
    const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(ia, 0, 0); const da = ctx.getImageData(0, 0, c.width, c.height).data;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(ib, 0, 0); const db = ctx.getImageData(0, 0, c.width, c.height).data;
    let diff = 0; let maxDelta = 0; let sumAbs = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) + Math.abs(da[i + 3] - db[i + 3]);
      if (d > 24) diff++;
      sumAbs += d; if (d > maxDelta) maxDelta = d;
    }
    return { w: c.width, h: c.height, pixels: c.width * c.height, diffPixels: diff, ratio: diff / (c.width * c.height), maxDelta, meanAbsPerPixel: sumAbs / (c.width * c.height) };
  }, [a64, b64]);
}

const app = await openApp({ viewport: { width: 1440, height: 900 } });
const { page } = app;
await page.waitForSelector('#loading', { state: 'hidden' });

const results = [];
let worst = 0;
for (const sc of SCENES) {
  await page.setViewportSize(sc.viewport);
  await page.waitForTimeout(120);
  await sc.prep(page);
  await page.waitForTimeout(160);
  const buf = await page.screenshot({ fullPage: false, type: 'png' });
  const curFile = path.join(DIFF_DIR, sc.name + '.png');
  fs.writeFileSync(curFile, buf);
  const goldenFile = path.join(GOLDEN_DIR, sc.name + '.png');
  if (UPDATE) {
    fs.writeFileSync(goldenFile, buf);
    results.push({ name: sc.name, viewport: sc.viewport, goldenUpdated: true, bytes: buf.length });
    console.log(`  updated golden ${sc.name} (${buf.length} bytes)`);
    continue;
  }
  if (!fs.existsSync(goldenFile)) { throw new Error(`缺少基准图 ${goldenFile}（先运行 node verify/visual-diff.mjs --update）`); }
  const gold = fs.readFileSync(goldenFile);
  const d = await pixelDiff(page, gold.toString('base64'), buf.toString('base64'));
  if (d.sizeMismatch) throw new Error(`尺寸不一致 ${sc.name}: 基准 ${d.a} 当前 ${d.b}`);
  worst = Math.max(worst, d.ratio);
  const ok = d.ratio <= THRESHOLD;
  results.push({ name: sc.name, viewport: sc.viewport, ok, ...d, threshold: THRESHOLD, goldenBytes: gold.length, currentBytes: buf.length });
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${sc.name}  diff=${(d.ratio * 100).toFixed(4)}%  (${d.diffPixels}/${d.pixels} px, maxDelta ${d.maxDelta})`);
}
await app.close();

if (!UPDATE) {
  const ok = results.every((r) => r.ok);
  const report = {
    ok, generated_at: new Date().toISOString(), threshold: THRESHOLD, browser: 'chromium (Playwright headless, DPR 1)',
    scenes: results.length, worst_ratio: worst, results,
  };
  fs.writeFileSync(path.join(VERIFY_DIR, 'visual_report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(`visual-diff.mjs — ${ok ? 'PASS' : 'FAIL'}  scenes=${results.length} worst=${(worst * 100).toFixed(4)}%`);
  if (!ok) process.exit(1);
}
