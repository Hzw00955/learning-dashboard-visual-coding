// 端到端验收：Playwright 驱动真实 Chromium 打开参考成品，12 项测试，输出 verify/report.json 与 screenshots/
// 运行：node verify/e2e.spec.mjs
import fs from 'node:fs';
import path from 'node:path';
import {
  openApp, ensureDir, assert, assertEq, near, ROOT, DATA_DIR, VERIFY_DIR, SHOTS_DIR, GOLDEN_DIR,
} from './lib.mjs';
import * as S from '../../02_参考成品/src/stats.js';
import { cleanRows, parseCsvLine } from '../../02_参考成品/src/data.js';

const OUT_DIR = ensureDir(path.join(VERIFY_DIR, 'output'));
ensureDir(SHOTS_DIR);
const csvText = fs.readFileSync(path.join(DATA_DIR, 'students_scores.csv'), 'utf8');
const parsed = cleanRows(csvText);
const expected = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'expected_metrics.json'), 'utf8'));
const shots = [];

const app = await openApp({ viewport: { width: 1440, height: 900 } });
const { page, consoleErrors, pageErrors } = app;
await page.waitForSelector('#loading', { state: 'hidden' });

const tests = [];
async function test(name, fn) {
  try { await fn(); tests.push({ name, ok: true }); console.log('  ok  ' + name); }
  catch (e) { tests.push({ name, ok: false, error: String(e && e.stack ? e.stack : e) }); console.log('  FAIL ' + name + ' — ' + (e && e.message ? e.message : e)); }
}
const txt = async (sel) => ((await page.locator(sel).textContent()) || '').trim();
async function shot(name, fullPage = true) {
  const file = path.join(SHOTS_DIR, name);
  await page.screenshot({ path: file, fullPage });
  shots.push(name);
  return file;
}
async function readKpi() {
  return page.evaluate(() => ({
    students: document.querySelector('#kpi-students').textContent.trim(),
    mean: document.querySelector('#kpi-mean').textContent.trim(),
    pass: document.querySelector('#kpi-pass').textContent.trim(),
    excellent: document.querySelector('#kpi-excellent').textContent.trim(),
    delta: document.querySelector('#kpi-delta').textContent.trim(),
    studentsNote: document.querySelector('#kpi-students-note').textContent.trim(),
    meanNote: document.querySelector('#kpi-mean-note').textContent.trim(),
    deltaNote: document.querySelector('#kpi-delta-note').textContent.trim(),
  }));
}
function expectDisplay(filter) {
  const m = S.computeMetrics(S.filterRows(parsed.rows, filter));
  return {
    students: String(m.students), mean: S.fmt1(m.mean), pass: S.fmtPct(m.passRate),
    excellent: S.fmtPct(m.excellentRate), delta: S.fmtDelta(m.delta),
  };
}
async function reset() { await page.click('#btn-reset'); }
async function setFilter(filter) {
  await reset();
  for (const g of ['class', 'gender', 'exam', 'kp']) {
    for (const v of (filter[g] || [])) {
      await page.locator(`#filter-${g} input[data-group="${g}"][value="${v}"]`).check();
    }
  }
}

const APP_DIR = path.join(ROOT, '02_参考成品');

/* ---------------- T1 载入与默认指标 ---------------- */
await test('T1 载入与默认指标（状态、KPI、分页、数据台账）', async () => {
  assert((await page.title()).includes('暮课 · 学情看板'), '页面标题');
  assertEq(await page.getAttribute('#app', 'data-scene'), '教育成绩', 'data-scene');
  assertEq(await page.getAttribute('#app', 'data-type'), '数据看板', 'data-type');
  assertEq(await page.getAttribute('#app', 'data-difficulty'), '专家', 'data-difficulty');
  assertEq(await txt('#data-status'), '有效 1080 条 · 清理非法 10 行 · 缺考 36 条', '数据状态条');
  const kpi = await readKpi();
  const exp = expected.combos.all.display;
  assertEq(
    { students: kpi.students, mean: kpi.mean, pass: kpi.pass, excellent: kpi.excellent, delta: kpi.delta },
    { students: exp.students, mean: exp.mean, pass: exp.pass, excellent: exp.excellent, delta: exp.delta },
    '默认 KPI 与 expected_metrics.json 一致'
  );
  assert(kpi.studentsNote.includes('1044 条有效成绩') && kpi.studentsNote.includes('缺考 36 条'), '人数注脚');
  assert(kpi.meanNote.includes('中位数 120.0') && kpi.meanNote.includes('标准差 18.9'), '均分注脚');
  assert(kpi.deltaNote.includes('模拟考') && kpi.deltaNote.includes('期末考试'), '环比注脚');
  assertEq(await txt('#filter-summary'), '当前筛选：全部', '筛选摘要');
  assertEq(await txt('#page-info'), '第 1 / 54 页 · 共 1080 条', '分页信息');
  assert((await txt('#ledger-note')).startsWith('原始 1090 行数据 · 有效 1080 行 · 非法 10 行'), '数据台账');
  assertEq(await page.locator('#detail-tbody tr').count(), 20, '首页 20 行');
  assertEq((await page.locator('#detail-tbody tr').first().innerText()).replace(/\s+/g, ' ').trim(),
    'G1-01 郭嘉树 高二(1)班 女 第一次月考 函数与导数 150 100 100 100 A', '首行明细');
  await shot('shot_01_default.png');
});

/* ---------------- T2 图表数据完整性 ---------------- */
await test('T2 六类图表数据与期望一致（直方图/箱线/趋势/雷达/热力/等级堆叠）', async () => {
  const dom = await page.evaluate(() => {
    const q = (s, r = document) => Array.from(r.querySelectorAll(s));
    return {
      bins: q('#hist-chart .hist-bin').map((g) => ({ from: +g.dataset.binFrom, to: +g.dataset.binTo, count: +g.dataset.count })),
      bars: q('#hist-chart .hist-bar').length,
      box: q('#box-chart .box-group').map((g) => {
        const rect = g.querySelector('.box-rect');
        return { cls: g.dataset.class, count: +g.dataset.count, median: rect ? +rect.dataset.median : null, q1: rect ? +rect.dataset.q1 : null, q3: rect ? +rect.dataset.q3 : null };
      }),
      trend: q('#line-chart .trend-point').map((g) => ({ seq: +g.dataset.examSeq, mean: +g.dataset.mean, count: +g.dataset.count })),
      gaps: q('#line-chart .trend-gap').length,
      radar: q('#radar-chart circle[data-dim]').map((c) => ({ dim: c.dataset.dim, val: +c.dataset.value })),
      heat: q('#heatmap-chart .heat-cell').map((g) => ({ cls: g.dataset.class, kp: g.dataset.kp, mean: g.dataset.mean === '' ? null : +g.dataset.mean, count: +g.dataset.count, text: g.querySelector('.heat-value').textContent })),
      grade: q('#grade-chart .grade-row').map((g) => ({ cls: g.dataset.class, total: +g.dataset.total, segs: q('.grade-seg', g).map((s) => ({ grade: s.dataset.grade, count: +s.dataset.count })) })),
      progress: q('#insight-progress .insight-item').map((li) => ({ id: li.dataset.studentId, delta: +li.dataset.delta })),
      regress: q('#insight-regress .insight-item').map((li) => ({ id: li.dataset.studentId, delta: +li.dataset.delta })),
      sigma: q('#insight-sigma .insight-item').map((li) => ({ id: li.dataset.studentId, mean: +li.dataset.mean })),
      aria: q('.chart-svg').map((s) => s.getAttribute('aria-label')),
    };
  });
  const scored = parsed.rows.filter((r) => r.absent !== 1);
  const scores = scored.map((r) => r.score);
  const histExp = S.histogram(scores, { bins: 10 });
  assertEq(dom.bins.map((b) => b.count), histExp.map((b) => b.count), '10 箱直方图计数');
  assertEq(dom.bins.length, 10, '10 个箱');
  assertEq(dom.bars, histExp.filter((b) => b.count > 0).length, '非空柱数');
  assertEq(dom.bins.reduce((s, b) => s + b.count, 0), 1044, '直方图总和 1044');
  // 箱线图
  assertEq(dom.box.map((b) => b.cls), S.CLASSES, '3 个班级');
  for (const b of dom.box) {
    const rowScores = scored.filter((r) => r.class_name === b.cls).map((r) => r.score);
    const bs = S.boxStats(rowScores);
    assertEq(b.count, bs.count, `${b.cls} n`);
    near(b.median, bs.q2, 1e-9, `${b.cls} 中位数`);
    near(b.q1, bs.q1, 1e-9, `${b.cls} Q1`);
    near(b.q3, bs.q3, 1e-9, `${b.cls} Q3`);
  }
  // 趋势
  const m = S.computeMetrics(parsed.rows);
  assertEq(dom.trend.map((t) => t.seq), [1, 2, 3, 4, 5, 6], '6 个趋势点');
  for (const t of dom.trend) {
    const exp = m.trend.find((e) => e.exam_seq === t.seq);
    near(t.mean, exp.mean, 1e-9, `趋势 seq=${t.seq}`);
    assertEq(t.count, exp.count, `趋势点数 seq=${t.seq}`);
  }
  assertEq(dom.gaps, 0, '默认无缺口');
  // 雷达
  const r = S.radar(parsed.rows);
  assertEq(dom.radar.map((x) => x.dim), ['concept', 'logic', 'apply'], '3 个维度');
  for (const x of dom.radar) near(x.val, r[x.dim], 1e-9, `雷达 ${x.dim}`);
  // 热力图
  const cells = S.heatmapCells(parsed.rows);
  assertEq(dom.heat.length, 18, '18 格');
  for (const cell of dom.heat) {
    const exp = cells.find((c) => c.class_name === cell.cls && c.knowledge_point === cell.kp);
    near(cell.mean, exp.mean, 1e-9, `热力 ${cell.cls}/${cell.kp}`);
    assertEq(cell.text, S.fmt1(exp.mean), `热力文本 ${cell.cls}/${cell.kp}`);
    assertEq(cell.count, exp.count, `热力计数 ${cell.cls}/${cell.kp}`);
  }
  // 等级堆叠
  const dist = S.gradeDistribution(parsed.rows);
  assertEq(dom.grade.map((g) => g.cls), S.CLASSES, '3 个班级堆叠条');
  for (const g of dom.grade) {
    const exp = dist.find((d) => d.class_name === g.cls);
    assertEq(g.total, exp.total, `${g.cls} total`);
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    for (const s of g.segs) counts[s.grade] = s.count;
    assertEq(counts, exp.counts, `${g.cls} 等级人数`);
  }
  // 洞察
  const mv = S.movers(parsed.rows, 5);
  assertEq(dom.progress, mv.progress.map((x) => ({ id: x.student_id, delta: x.delta })), '进步 TOP5');
  assertEq(dom.regress, mv.regress.map((x) => ({ id: x.student_id, delta: x.delta })), '退步 TOP5');
  const sig = S.sigmaWarnings(parsed.rows);
  assertEq(dom.sigma.length, sig.list.length, '预警人数');
  assertEq(dom.sigma.map((x) => x.id), sig.list.map((x) => x.student_id), '预警名单');
  assert((await txt('#sigma-meta')).includes('预警阈值 92.3 分'), 'sigma-meta 阈值文本');
  assert(dom.aria.every((a) => a && a.length > 4), '每张图都有 aria-label');
});

/* ---------------- T3 单维筛选与取消 ---------------- */
await test('T3 单维筛选（班级）即时联动 KPI/表格/趋势，取消后还原', async () => {
  const filter = { class: ['高二(1)班'] };
  await page.locator('#filter-class input[value="高二(1)班"]').check();
  const exp = expectDisplay(filter);
  const kpi = await readKpi();
  assertEq({ students: kpi.students, mean: kpi.mean, pass: kpi.pass, excellent: kpi.excellent, delta: kpi.delta }, exp, '班级筛选 KPI');
  assertEq(await txt('#filter-summary'), '当前筛选：班级：高二(1)班', '筛选摘要');
  assert((await txt('#page-info')).includes(`共 ${S.filterRows(parsed.rows, filter).length} 条`), '表格总数');
  assertEq(await page.locator('#line-chart .trend-point').count(), 6, '整班 6 场都在');
  // 取消勾选 → 还原
  await page.locator('#filter-class input[value="高二(1)班"]').uncheck();
  const kpi2 = await readKpi();
  assertEq(kpi2.mean, expected.combos.all.display.mean, '取消后均分还原');
  assertEq(await txt('#filter-summary'), '当前筛选：全部', '取消后摘要');
  assertEq(await txt('#page-info'), '第 1 / 54 页 · 共 1080 条', '取消后分页');
});

/* ---------------- T4 四维组合筛选 + 截图 ---------------- */
await test('T4 四维组合筛选（班级+性别+考试+知识点）与单场缺口', async () => {
  await setFilter({ class: ['高二(3)班'], gender: ['女'], exam: ['期末考试'], kp: ['概率统计'] });
  const exp = expectDisplay({ class: ['高二(3)班'], gender: ['女'], exam: ['期末考试'], kp: ['概率统计'] });
  assertEq(exp, { students: '11', mean: '131.3', pass: '100.0%', excellent: '81.8%', delta: '—' }, '四维筛选期望值自检');
  const kpi = await readKpi();
  assertEq({ students: kpi.students, mean: kpi.mean, pass: kpi.pass, excellent: kpi.excellent, delta: kpi.delta }, exp, '四维筛选 KPI');
  assertEq(await txt('#filter-summary'), '当前筛选：班级：高二(3)班；性别：女；考试：期末考试；知识点：概率统计', '四维摘要');
  assertEq(await page.locator('#line-chart .trend-point').count(), 1, '单场筛选只剩 1 个趋势点');
  assertEq(await page.locator('#line-chart .trend-gap').count(), 5, '其余 5 场为缺口');
  assertEq(await page.locator('#detail-tbody tr').count(), 11, '明细 11 行');
  assert((await page.locator('#detail-tbody tr').first().innerText()).includes('期末考试'), '明细内容对应筛选');
  await shot('shot_02_filter_c3fex.png');
});

/* ---------------- T5 空态 ---------------- */
await test('T5 空组合空态（KPI/图表/洞察/明细）', async () => {
  await setFilter({ class: ['高二(3)班'], gender: ['男'], exam: ['第一次月考'], kp: ['概率统计'] });
  const kpi = await readKpi();
  assertEq({ students: kpi.students, mean: kpi.mean, pass: kpi.pass, excellent: kpi.excellent, delta: kpi.delta },
    { students: '0', mean: '—', pass: '—', excellent: '—', delta: '—' }, '空态 KPI');
  assertEq(await page.locator('#hist-chart .chart-empty').count(), 1, '直方图空态');
  assertEq(await page.locator('.chart-empty').count(), 6, '6 个图表空态');
  assertEq(await page.locator('#detail-tbody tr.table-empty').count(), 1, '明细空态行');
  assert((await txt('#detail-tbody')).includes('没有符合条件的数据'), '空态文案');
  assertEq(await txt('#page-info'), '第 1 / 1 页 · 共 0 条', '空态分页');
  assertEq(await page.locator('#insight-progress .empty-item').count(), 1, '进步空态');
  assertEq(await page.locator('#insight-regress .empty-item').count(), 1, '退步空态');
  assert((await txt('#sigma-meta')).includes('无有效成绩'), '预警空态说明');
  await shot('shot_03_empty.png');
});

/* ---------------- T6 清空筛选 ---------------- */
await test('T6 清空筛选恢复默认（复选框/排序/搜索/分页）', async () => {
  await page.fill('#table-search', '王梓涵');
  await page.selectOption('#sort-select', 'score:desc');
  await page.click('#btn-reset');
  assertEq(await page.locator('#filters input[type="checkbox"]:checked').count(), 0, '所有复选框已清空');
  assertEq(await page.inputValue('#table-search'), '', '搜索框已清空');
  assertEq(await page.inputValue('#sort-select'), 'student_id:asc', '排序复位');
  const kpi = await readKpi();
  assertEq(kpi.mean, expected.combos.all.display.mean, '清空后 KPI 还原');
  assertEq(await txt('#filter-summary'), '当前筛选：全部', '清空后摘要');
  assertEq(await txt('#page-info'), '第 1 / 54 页 · 共 1080 条', '清空后分页');
});

/* ---------------- T7 明细表搜索/排序/分页 ---------------- */
await test('T7 明细表搜索、排序、缺考置底、翻页', async () => {
  await page.fill('#table-search', '王梓涵');
  const wanted = parsed.rows.filter((r) => r.name.includes('王梓涵')).length;
  assertEq(wanted, 12, '王梓涵共 12 行');
  assertEq(await txt('#page-info'), `第 1 / ${Math.max(1, Math.ceil(wanted / 20))} 页 · 共 ${wanted} 条`, '搜索计数');
  const names = await page.locator('#detail-tbody tr td:nth-child(2)').allInnerTexts();
  assert(names.every((n) => n.trim() === '王梓涵'), '搜索命中均为王梓涵');
  const ids = await page.locator('#detail-tbody tr').evaluateAll((trs) => [...new Set(trs.map((tr) => tr.dataset.studentId))]);
  assertEq(ids.sort(), ['G1-07', 'G1-23'], '重名学生用学号区分');
  await page.fill('#table-search', 'G1-01');
  assertEq(await txt('#page-info'), '第 1 / 1 页 · 共 6 条', '学号搜索 6 行');
  await page.fill('#table-search', '');
  // 分数降序
  await page.selectOption('#sort-select', 'score:desc');
  assertEq(await page.locator('#detail-tbody tr').first().locator('td').nth(6).getAttribute('data-score'), '150', '降序首行 150 分');
  const desc = await page.locator('#detail-tbody tr .cell-score').evaluateAll((tds) => tds.map((td) => +td.dataset.score));
  assert(desc.every((v, i) => i === 0 || desc[i - 1] >= v), '第一页分数降序');
  await shot('shot_04_sort_score_desc.png');
  // 分数升序
  await page.selectOption('#sort-select', 'score:asc');
  assertEq(await page.locator('#detail-tbody tr').first().locator('td').nth(6).getAttribute('data-score'), '0', '升序首行 0 分');
  const probe = await page.evaluate(() => {
    const rows = window.__app.getTableRows();
    return { first: rows[0].score, last: rows[rows.length - 1].score, nullCount: rows.filter((r) => r.score == null).length };
  });
  assertEq(probe, { first: 0, last: null, nullCount: 36 }, '缺考（null）始终置底');
  // 缺考显示
  await page.fill('#table-search', 'G2-60');
  assertEq(await page.locator('#detail-tbody tr').count(), 6, 'G2-60 六条缺考记录');
  assertEq(await page.locator('#detail-tbody .cell-absent').count(), 6, '6 行缺考标记');
  assertEq(await txt('#page-info'), '第 1 / 1 页 · 共 6 条', '搜索 G2-60 计数');
  await page.fill('#table-search', '');
  await page.selectOption('#sort-select', 'student_id:asc');
  // 翻页
  const firstPageFirst = await page.locator('#detail-tbody tr').first().innerText();
  await page.click('#page-next');
  assertEq(await txt('#page-info'), '第 2 / 54 页 · 共 1080 条', '翻到第 2 页');
  assert(await page.locator('#page-prev').isEnabled(), '第 2 页上一页可用');
  assert((await page.locator('#detail-tbody tr').first().innerText()) !== firstPageFirst, '第 2 页内容变化');
  await page.click('#page-prev');
  assertEq(await txt('#page-info'), '第 1 / 54 页 · 共 1080 条', '回到第 1 页');
  assert(await page.locator('#page-prev').isDisabled(), '第 1 页上一页禁用');
});

/* ---------------- T8 直方图分箱可调 ---------------- */
await test('T8 直方图分箱可调（5 / 15 箱）且总和不变', async () => {
  await reset();
  for (const [bins, expectedBins] of [['5', 5], ['15', 15], ['10', 10]]) {
    await page.selectOption('#hist-bins', bins);
    const count = await page.locator('#hist-chart .hist-bin').count();
    const total = await page.locator('#hist-chart .hist-bin').evaluateAll((gs) => gs.reduce((s, g) => s + (+g.dataset.count), 0));
    assertEq(count, expectedBins, `分箱 ${bins}`);
    assertEq(total, 1044, `分箱 ${bins} 计数总和`);
  }
});

/* ---------------- T9 悬浮提示（hover + 键盘） ---------------- */
await test('T9 图表 tooltip：键盘 focus 可触发、Escape 关闭、hover 触发', async () => {
  await reset();
  const tip = page.locator('#tooltip');
  assertEq(await tip.isHidden(), true, '初始隐藏');
  await page.locator('#hist-chart .hist-bar').first().focus();
  assertEq(await tip.isVisible(), true, 'focus 后显示');
  assert(/分：\d+ 人/.test((await tip.textContent()) || ''), 'tooltip 文案');
  await page.keyboard.press('Escape');
  assertEq(await tip.isHidden(), true, 'Escape 关闭');
  await page.locator('#radar-chart circle[data-dim]').first().hover();
  assertEq(await tip.isVisible(), true, 'hover 雷达点显示');
  assert(((await tip.textContent()) || '').includes('概念理解'), 'hover 雷达文案');
  await page.mouse.move(5, 5);
  await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  await page.waitForTimeout(120);
  assertEq(await tip.isHidden(), true, '移出后隐藏');
});

/* ---------------- T10 导出 CSV / PNG ---------------- */
await test('T10 导出：全量 CSV（BOM/列序/1080 行/回读）、四维筛选 CSV、1440×900 PNG', async () => {
  await reset();
  const dl1 = page.waitForEvent('download');
  await page.click('#btn-export-csv');
  const d1 = await dl1;
  const csvFile = path.join(OUT_DIR, 'exported_all.csv');
  await d1.saveAs(csvFile);
  const buf = fs.readFileSync(csvFile);
  assert(buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF, 'CSV 以 UTF-8 BOM 开头');
  const text = buf.toString('utf8');
  const lines = text.replace(/^\uFEFF/, '').trimEnd().split('\n');
  assertEq(lines.length, 1081, '表头 + 1080 数据行');
  assertEq(lines[0], S.EXPORT_COLUMNS.join(','), '固定列序');
  assertEq(parseCsvLine(lines[1]), ['G1-01', '郭嘉树', '高二(1)班', '女', '1', '第一次月考', '函数与导数', '150', '100', '100', '100', '0'], '首行内容');
  const back = cleanRows(text);
  assertEq(back.stats, { total: 1080, valid: 1080, invalid: 0, absent: 36 }, '导出回读 0 非法');
  assertEq(back.rows.length, 1080, '回读行数');
  assert(d1.suggestedFilename().endsWith('.csv') && d1.suggestedFilename().includes('暮课_学情看板'), 'CSV 文件名');
  // 筛选 CSV：四维组合 → 11 行
  await setFilter({ class: ['高二(3)班'], gender: ['女'], exam: ['期末考试'], kp: ['概率统计'] });
  const dl2 = page.waitForEvent('download');
  await page.click('#btn-export-csv');
  const d2 = await dl2;
  const csvFile2 = path.join(OUT_DIR, 'exported_c3fex.csv');
  await d2.saveAs(csvFile2);
  const lines2 = fs.readFileSync(csvFile2, 'utf8').replace(/^\uFEFF/, '').trimEnd().split('\n');
  assertEq(lines2.length, 12, '筛选 CSV：表头 + 11 行');
  const parsed2 = lines2.slice(1).map(parseCsvLine);
  assert(parsed2.every((f) => f[2] === '高二(3)班' && f[3] === '女' && f[5] === '期末考试' && f[6] === '概率统计'), '筛选 CSV 每行满足四维条件');
  // PNG 导出
  await reset();
  const dl3 = page.waitForEvent('download');
  await page.click('#btn-export-png');
  const d3 = await dl3;
  const pngFile = path.join(OUT_DIR, 'exported_view_1440x900.png');
  await d3.saveAs(pngFile);
  const png = fs.readFileSync(pngFile);
  assert(png.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])), 'PNG 签名');
  const w = png.readUInt32BE(16); const h = png.readUInt32BE(20);
  assertEq([w, h], [1440, 900], 'PNG 尺寸 1440×900');
  assert(png.length > 30000, `PNG 体积 >30KB（实际 ${png.length}）`);
  assert(d3.suggestedFilename().includes('1440x900') && d3.suggestedFilename().endsWith('.png'), 'PNG 文件名');
  fs.copyFileSync(pngFile, path.join(SHOTS_DIR, 'shot_06_png_export.png'));
  shots.push('shot_06_png_export.png');
  fs.writeFileSync(path.join(OUT_DIR, 'png_meta.json'), JSON.stringify({ width: w, height: h, bytes: png.length }, null, 2));
});

/* ---------------- T11 响应式：1440 与 375 无页面级横向滚动 ---------------- */
await test('T11 响应式：1440 与 375×812 无页面横向滚动，表格内部横滚', async () => {
  await reset();
  const desk = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  assert(desk.sw <= desk.cw + 1, `1440 下无横向滚动（scrollWidth=${desk.sw}）`);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(150);
  const mob = await page.evaluate(() => {
    const wrap = document.querySelector('.table-wrap');
    return {
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      bodySw: document.body.scrollWidth, wrapScroll: wrap.scrollWidth, wrapClient: wrap.clientWidth,
      inputOverflow: Array.from(document.querySelectorAll('input,select,button')).filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1).length,
    };
  });
  assert(mob.sw <= mob.cw + 1, `375 下页面无横向滚动（scrollWidth=${mob.sw}）`);
  assert(mob.bodySw <= mob.cw + 1, 'body 无横向溢出');
  assert(mob.wrapScroll > mob.wrapClient, '表格容器内部可横向滚动');
  assertEq(mob.inputOverflow, 0, '没有控件溢出 375 视口');
  await shot('shot_05_mobile_375.png');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(120);
});

/* ---------------- T12 无报错与零外链 ---------------- */
await test('T12 全程无 console/page 报错；参考成品零外部链接', async () => {
  assertEq(consoleErrors, [], 'console errors');
  assertEq(pageErrors, [], 'page errors');
  const files = [];
  (function walk(dir) {
    for (const name of fs.readdirSync(dir)) {
      if (name === 'node_modules' || name === 'output') continue;
      const p = path.join(dir, name);
      if (fs.statSync(p).isDirectory()) walk(p); else files.push(p);
    }
  })(APP_DIR);
  const hits = [];
  for (const f of files) {
    if (!/\.(html|css|js|mjs)$/.test(f)) continue;
    const s = fs.readFileSync(f, 'utf8');
    for (const m of s.matchAll(/https?:\/\/[^\s"'<>)]+/g)) {
      if (m[0] !== 'http://www.w3.org/2000/svg') hits.push(`${path.basename(f)}: ${m[0]}`);
    }
  }
  assertEq(hits, [], '参考成品不含外部链接（SVG 命名空间除外）');
});

/* ---------------- 汇总 ---------------- */
const ok = tests.every((t) => t.ok);
const report = {
  ok, generated_at: new Date().toISOString(), browser: 'chromium (Playwright headless)',
  viewport: '1440x900（T11 另测 375x812）', tests: tests.length, passed: tests.filter((t) => t.ok).length,
  failed: tests.filter((t) => !t.ok).length, results: tests, screenshots: shots, console_errors: consoleErrors, page_errors: pageErrors,
};
fs.writeFileSync(path.join(VERIFY_DIR, 'e2e_report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(`\ne2e.spec.mjs — ${report.passed}/${report.tests} passed, ${report.failed} failed`);
await app.close();
if (!ok) process.exit(1);
