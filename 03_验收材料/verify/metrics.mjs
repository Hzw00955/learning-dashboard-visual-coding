// 统计口径复核：从原始 CSV 独立重算全部期望值，与 01_输入素材/data/expected_metrics.json 逐项核对，
// 并校验核心不变量（清洗台账、口径、洞察阈值、图表聚合）。结果写 verify/metrics_report.json。
// 运行：node verify/metrics.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ensureDir, assert, assertEq, near, DATA_DIR, VERIFY_DIR } from './lib.mjs';
import * as S from '../../02_参考成品/src/stats.js';
import { cleanRows } from '../../02_参考成品/src/data.js';

const csvText = fs.readFileSync(path.join(DATA_DIR, 'students_scores.csv'), 'utf8');
const parsed = cleanRows(csvText);
const saved = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'expected_metrics.json'), 'utf8'));
const checks = [];
const check = (name, fn) => {
  try { const detail = fn(); checks.push({ name, ok: true, detail }); console.log(`  ok  ${name}`); }
  catch (e) { checks.push({ name, ok: false, error: e.message }); console.log(`  FAIL ${name} — ${e.message}`); }
};

check('清洗台账：原始 1090 行 → 有效 1080 / 非法 10 / 缺考 36', () => {
  assertEq(parsed.stats, { total: 1090, valid: 1080, invalid: 10, absent: 36 }, 'parse stats');
  assertEq(parsed.rows.length, 1080, 'rows');
  const errLines = parsed.errors.map((e) => e.line);
  assertEq(errLines, [60, 193, 315, 450, 528, 668, 751, 890, 1012, 1082], '10 条非法记录逐行可定位');
  assertEq(parsed.errors.every((e) => e.message && e.raw), true, '每条错误带原因与原始行');
  assertEq(parsed.rows[0].student_id, 'G1-01', '首行学号');
  return { errors: parsed.errors.length, error_lines: errLines };
});

check('列序/词表：12 列固定顺序，班级 3 × 性别 2 × 考试 6 × 知识点 6', () => {
  assertEq(Object.keys(parsed.rows[0]).filter((k) => k !== '_line'), saved.columns, 'columns');
  assertEq(S.CLASSES.length, 3, '3 班'); assertEq(S.GENDERS.length, 2, '2 性别');
  assertEq(S.EXAM_SEQS.length, 6, '6 场考试'); assertEq(S.KNOWLEDGE_POINTS.length, 6, '6 知识点');
  assertEq(S.EXPORT_COLUMNS, ['student_id', 'name', 'class_name', 'gender', 'exam_seq', 'exam_name', 'knowledge_point', 'score', 'concept', 'logic', 'apply', 'absent'], '导出列序');
  return { exams: S.EXAM_SEQS, kps: S.KNOWLEDGE_POINTS };
});

check('6 个筛选组合重算 = expected_metrics.json（记录数/人数/均分/中位数/标准差/比率/环比/展示串）', () => {
  const comboKeys = Object.keys(saved.combos);
  assertEq(comboKeys, ['all', 'c1_mid', 'c1_mid_func', 'c3_f_ex', 'c2_exam', 'empty_combo'], '组合清单');
  const summary = {};
  for (const [name, exp] of Object.entries(saved.combos)) {
    const rows = S.filterRows(parsed.rows, exp.filter);
    const m = S.computeMetrics(rows);
    assertEq({ records: m.records, absent: m.absent, scored: m.scored, students: m.students }, { records: exp.records, absent: exp.absent, scored: exp.scored, students: exp.students }, `${name} 计数`);
    for (const k of ['mean', 'median', 'std', 'passRate', 'excellentRate', 'delta']) {
      if (exp[k] == null) assert(m[k] == null, `${name}.${k} 应为 null`);
      else near(m[k], exp[k], 1e-9, `${name}.${k}`);
    }
    assertEq({ passCount: m.passCount, excellentCount: m.excellentCount }, { passCount: exp.passCount, excellentCount: exp.excellentCount }, `${name} 人数`);
    if (name === 'all') {
      assertEq(m.trend.map((e) => e.exam_seq), exp.trend.map((e) => e.exam_seq), 'all 趋势序列');
      assertEq(m.trend.map((e) => ({ exam_seq: e.exam_seq, mean: e.mean, count: e.count })), exp.trend, 'all 趋势值');
    } else {
      assert(exp.trend === undefined, `${name} 不应带 trend`);
    }
    const display = {
      students: String(m.students), mean: S.fmt1(m.mean), pass: S.fmtPct(m.passRate), excellent: S.fmtPct(m.excellentRate), delta: S.fmtDelta(m.delta),
      median: S.fmt1(m.median), std: m.scored >= 2 ? S.fmt1(m.std) : '—', absent: String(m.absent), scored: String(m.scored),
    };
    assertEq(display, exp.display, `${name} 展示串`);
    summary[name] = { records: m.records, students: m.students, mean_display: display.mean, pass: display.pass, excellent: display.excellent, delta: display.delta };
  }
  return summary;
});

check('全量口径数值：179 人 / 1044 有效 / 均分 118.2 / 及格 92.7% / 优秀 51.9% / 环比 +3.5', () => {
  const m = S.computeMetrics(parsed.rows);
  assertEq([m.records, m.scored, m.absent, m.students], [1080, 1044, 36, 179], '核心计数');
  near(m.mean, 118.20977011494253, 1e-9, '均分');
  near(m.median, 120, 1e-9, '中位数');
  near(m.std, 18.87723522972416, 1e-9, '样本标准差');
  near(m.passRate, 968 / 1044, 1e-12, '及格率'); near(m.excellentRate, 542 / 1044, 1e-12, '优秀率');
  near(m.delta, 3.47126436781609, 1e-9, '环比');
  assertEq(m.passCount, 968, '及格人数'); assertEq(m.excellentCount, 542, '优秀人数');
  return { mean: S.fmt1(m.mean), median: S.fmt1(m.median), std: S.fmt1(m.std), pass: S.fmtPct(m.passRate), excellent: S.fmtPct(m.excellentRate), delta: S.fmtDelta(m.delta) };
});

check('图表聚合：直方图总和=1044；雷达 3 维；热力 18 格；等级分布合计=1044（有效成绩）', () => {
  const scored = parsed.rows.filter((r) => r.absent !== 1);
  for (const bins of [5, 10, 15]) {
    const h = S.histogram(scored.map((r) => r.score), { bins });
    assertEq(h.length, bins, `bins=${bins}`);
    assertEq(h.reduce((s, b) => s + b.count, 0), 1044, `bins=${bins} 总数`);
  }
  const r = S.radar(parsed.rows);
  assertEq([r.concept, r.logic, r.apply].map((v) => S.fmt1(v)), ['78.9', '79.0', '78.6'], '三能力均分');
  const heat = S.heatmapCells(parsed.rows);
  assertEq(heat.length, 18, '18 格'); assertEq(heat.every((c) => c.mean != null), true, '无空格');
  const dist = S.gradeDistribution(parsed.rows);
  assertEq(dist.length, 3, '3 行'); assertEq(dist.reduce((s, d) => s + d.total, 0), 1044, '等级分布合计 1044');
  assertEq(dist.map((d) => d.total), [348, 348, 348], '每班 348 条有效成绩');
  const boxes = S.CLASSES.map((c) => S.boxStats(scored.filter((r2) => r2.class_name === c).map((r2) => r2.score)));
  assertEq(boxes.map((b) => b.count), [348, 348, 348], '每班有效 348');
  return { hist_total: 1044, radar: { concept: S.fmt1(r.concept), logic: S.fmt1(r.logic), apply: S.fmt1(r.apply) }, heat_cells: 18, grade_rows: 3, box_counts: [348, 348, 348] };
});

check('洞察口径：进步/退步各 5 人（≥2 场有效，并列按学号）；预警 13 人（个人均分 < 全体个人均分均值−1.5×样本σ，阈值 92.3）', () => {
  const mv = S.movers(parsed.rows, 5);
  assertEq(mv.progress.length, 5, '进步 5'); assertEq(mv.regress.length, 5, '退步 5');
  assertEq(mv.progress[0].student_id, 'G1-02', '进步第 1 名');
  assertEq(mv.progress.map((x) => x.delta), [96, 38, 37, 36, 36], '进步 delta（并列 36 按学号 G2-27 < G2-38）');
  assertEq(mv.regress.map((x) => x.delta), [-25, -17, -12, -7, -7], '退步 delta（并列 -7 按学号 G1-13 < G3-43）');
  const sw = S.sigmaWarnings(parsed.rows);
  near(sw.threshold, 92.3, 0.051, '阈值 92.3');
  assertEq(sw.list.length, 13, '预警 13 人');
  assertEq(sw.list.every((x) => x.mean < sw.threshold), true, '预警对象均低于阈值');
  assertEq(saved.combos.all.insights.sigma.list.length, 13, '与期望文件一致');
  assertEq(saved.combos.all.insights.movers.progress.map((x) => x.student_id), mv.progress.map((x) => x.student_id), '与期望文件一致');
  return { progress: mv.progress.map((x) => `${x.student_id}:${x.delta >= 0 ? '+' : ''}${x.delta}`), regress: mv.regress.map((x) => `${x.student_id}:${x.delta}`), sigma: { threshold: S.fmt1(sw.threshold), count: sw.list.length, sigma: S.fmt1(sw.sigma) } };
});

check('期望文件与数据模块同源：expected_metrics.json 的 parse_stats/seed 可追溯', () => {
  assertEq(saved.parse_stats, parsed.stats, 'parse_stats');
  assertEq(saved.seed, 10965, 'seed 与订单号一致');
  assertEq(saved.generated_at, '2026-12-28', '生成日期');
  return { seed: saved.seed };
});

const ok = checks.every((c) => c.ok);
const report = { ok, generated_at: new Date().toISOString(), checks: checks.length, passed: checks.filter((c) => c.ok).length, failed: checks.filter((c) => !c.ok).length, results: checks };
ensureDir(VERIFY_DIR);
fs.writeFileSync(path.join(VERIFY_DIR, 'metrics_report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(`\nmetrics.mjs — ${ok ? 'PASS' : 'FAIL'}  ${report.passed}/${report.checks}`);
if (!ok) process.exit(1);
