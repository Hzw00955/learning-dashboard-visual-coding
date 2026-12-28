// 导出核验：独立驱动页面导出「全量 CSV」「四维筛选 CSV」「1440×900 看板 PNG」，逐项校验格式与内容。
// 输出到 verify/output/，结果写 verify/export_report.json。
// 运行：node verify/export.mjs
import fs from 'node:fs';
import path from 'node:path';
import { openApp, ensureDir, assert, assertEq, near, VERIFY_DIR } from './lib.mjs';
import * as S from '../../02_参考成品/src/stats.js';
import { cleanRows, parseCsvLine } from '../../02_参考成品/src/data.js';

const OUT = ensureDir(path.join(VERIFY_DIR, 'output'));
const app = await openApp({ viewport: { width: 1440, height: 900 } });
const { page, consoleErrors, pageErrors } = app;
await page.waitForSelector('#loading', { state: 'hidden' });
await page.click('#btn-reset');

async function download(selector) {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click(selector)]);
  return dl;
}
const results = {};

// 1) 全量 CSV
const dl1 = await download('#btn-export-csv');
const csv1 = path.join(OUT, 'exported_all.csv');
await dl1.saveAs(csv1);
const raw1 = fs.readFileSync(csv1);
assert(raw1[0] === 0xEF && raw1[1] === 0xBB && raw1[2] === 0xBF, '全量 CSV 含 UTF-8 BOM');
const text1 = raw1.toString('utf8').replace(/^\uFEFF/, '');
const lines1 = text1.trimEnd().split('\n');
assertEq(lines1.length, 1081, '表头 + 1080 行');
assertEq(lines1[0], S.EXPORT_COLUMNS.join(','), '固定 12 列列序');
assertEq(parseCsvLine(lines1[1]), ['G1-01', '郭嘉树', '高二(1)班', '女', '1', '第一次月考', '函数与导数', '150', '100', '100', '100', '0'], '首行内容');
const back = cleanRows(text1);
assertEq(back.stats, { total: 1080, valid: 1080, invalid: 0, absent: 36 }, '导出 CSV 回读：0 非法行，缺考 36');
assert(back.errors.length === 0, '回读无解析错误');
// 与原始清洗结果逐行比对（顺序=学号+场次升序）
const orig = cleanRows(fs.readFileSync(path.join(VERIFY_DIR, '../../01_输入素材/data/students_scores.csv'), 'utf8')).rows;
assertEq(back.rows.map((r) => [r.student_id, r.exam_seq, r.score, r.absent]), orig.map((r) => [r.student_id, r.exam_seq, r.score, r.absent]), '导出行与清洗结果一一对应');
results.csvAll = {
  file: 'verify/output/exported_all.csv', filename: dl1.suggestedFilename(), bytes: raw1.length, lines: lines1.length,
  bom: true, columns: S.EXPORT_COLUMNS, readback: back.stats,
};

// 2) 四维筛选 CSV
await page.locator('#filter-class input[value="高二(3)班"]').check();
await page.locator('#filter-gender input[value="女"]').check();
await page.locator('#filter-exam input[value="期末考试"]').check();
await page.locator('#filter-kp input[value="概率统计"]').check();
const dl2 = await download('#btn-export-csv');
const csv2 = path.join(OUT, 'exported_c3fex.csv');
await dl2.saveAs(csv2);
const text2 = fs.readFileSync(csv2, 'utf8').replace(/^\uFEFF/, '');
const lines2 = text2.trimEnd().split('\n');
assertEq(lines2.length, 12, '筛选 CSV：表头 + 11 行');
const rows2 = lines2.slice(1).map(parseCsvLine);
assert(rows2.every((f) => f[2] === '高二(3)班' && f[3] === '女' && f[5] === '期末考试' && f[6] === '概率统计'), '每行都满足四维筛选条件');
assertEq(rows2.length, 11, '11 条筛选结果');
assertEq(rows2[0][0], 'G3-06', '筛选结果首行学号');
results.csvFiltered = {
  file: 'verify/output/exported_c3fex.csv', filename: dl2.suggestedFilename(), bytes: fs.statSync(csv2).size,
  lines: lines2.length, filter: '班级=高二(3)班；性别=女；考试=期末考试；知识点=概率统计',
};

// 3) PNG 导出（1440×900）
await page.click('#btn-reset');
const dl3 = await download('#btn-export-png');
const pngFile = path.join(OUT, 'exported_view_1440x900.png');
await dl3.saveAs(pngFile);
const png = fs.readFileSync(pngFile);
assert(png.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])), 'PNG 签名');
const w = png.readUInt32BE(16); const h = png.readUInt32BE(20);
assertEq([w, h], [1440, 900], 'PNG 尺寸 1440×900');
assert(png.length > 30000, `PNG 体积 >30KB（实际 ${png.length}）`);
assert(dl3.suggestedFilename().includes('1440x900') && dl3.suggestedFilename().endsWith('.png'), 'PNG 文件名含尺寸');
// PNG 像素级抽检：非空白（解码后检查）— 用浏览器解码统计非背景像素占比
const pngStats = await page.evaluate(async (b64) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const bg = [d[0], d[1], d[2]]; let nonBg = 0; let blue = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 12) nonBg++;
    if (d[i + 2] > d[i] + 20 && d[i + 2] > 120) blue++;
  }
  return { width: c.width, height: c.height, nonBgRatio: nonBg / (c.width * c.height), blueRatio: blue / (c.width * c.height) };
}, png.toString('base64'));
assert(pngStats.nonBgRatio > 0.15, `PNG 内容非空白（非背景占比 ${(pngStats.nonBgRatio * 100).toFixed(1)}%）`);
assert(pngStats.blueRatio > 0.03, `PNG 含看板主色（蓝色像素占比 ${(pngStats.blueRatio * 100).toFixed(1)}%）`);
results.png = {
  file: 'verify/output/exported_view_1440x900.png', filename: dl3.suggestedFilename(), bytes: png.length, width: w, height: h,
  nonBackgroundRatio: +pngStats.nonBgRatio.toFixed(4), blueRatio: +pngStats.blueRatio.toFixed(4),
};

// 4) 无报错
assertEq(consoleErrors, [], 'console errors'); assertEq(pageErrors, [], 'page errors');
results.consoleErrors = consoleErrors; results.pageErrors = pageErrors;
await app.close();

const report = { ok: true, generated_at: new Date().toISOString(), results };
fs.writeFileSync(path.join(VERIFY_DIR, 'export_report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log('export.mjs — PASS');
console.log('  CSV 全量:', results.csvAll.filename, `${results.csvAll.bytes} bytes, ${results.csvAll.lines} lines`);
console.log('  CSV 筛选:', results.csvFiltered.filename, `${results.csvFiltered.lines} lines`);
console.log('  PNG:', results.png.filename, `${results.png.width}x${results.png.height}, ${results.png.bytes} bytes, nonBg=${(results.png.nonBackgroundRatio * 100).toFixed(1)}%`);
