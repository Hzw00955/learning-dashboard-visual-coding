// 生成 01_输入素材/data/expected_metrics.json（验收侧期望值；口径与 stats.js 同源）
// 运行： node 03_验收材料/verify/gen-expected.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  cleanRows,
} from '../../02_参考成品/src/data.js';
import {
  computeMetrics, filterRows, movers, sigmaWarnings, fmt1, fmtPct, fmtDelta,
} from '../../02_参考成品/src/stats.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');
const csvText = fs.readFileSync(path.join(root, '01_输入素材/data/students_scores.csv'), 'utf8');
const parsed = cleanRows(csvText);
if (parsed.stats.valid !== 1080 || parsed.stats.invalid !== 10 || parsed.stats.absent !== 36) {
  throw new Error(`unexpected parse stats: ${JSON.stringify(parsed.stats)}`);
}

const COMBOS = {
  all: {},
  c1_mid: { class: ['高二(1)班'], exam: ['期中考试'] },
  c1_mid_func: { class: ['高二(1)班'], exam: ['期中考试'], kp: ['函数与导数'] },
  c3_f_ex: { class: ['高二(3)班'], gender: ['女'], exam: ['期末考试'], kp: ['概率统计'] },
  c2_exam: { class: ['高二(2)班'], exam: ['期末考试', '模拟考'] },
  empty_combo: { class: ['高二(3)班'], gender: ['男'], exam: ['第一次月考'], kp: ['概率统计'] },
};

const out = {
  generated_at: '2026-12-28',
  seed: 10965,
  parse_stats: parsed.stats,
  columns: Object.keys(parsed.rows[0]).filter((k) => k !== '_line'),
  combos: {},
};
for (const [name, filter] of Object.entries(COMBOS)) {
  const rows = filterRows(parsed.rows, filter);
  const m = computeMetrics(rows);
  const entry = {
    filter,
    records: m.records, absent: m.absent, scored: m.scored, students: m.students,
    mean: m.mean, median: m.median, std: m.std, passRate: m.passRate, excellentRate: m.excellentRate,
    passCount: m.passCount, excellentCount: m.excellentCount,
    delta: m.delta, prev_exam: m.prevExam ? m.prevExam.exam_name : null,
    last_exam: m.lastExam ? m.lastExam.exam_name : null, gaps: m.gaps,
    display: {
      students: String(m.students), mean: fmt1(m.mean), pass: fmtPct(m.passRate),
      excellent: fmtPct(m.excellentRate), delta: fmtDelta(m.delta),
      median: fmt1(m.median), std: m.scored >= 2 ? fmt1(m.std) : '—', absent: String(m.absent),
      scored: String(m.scored),
    },
  };
  if (name === 'empty_combo') {
    if (m.records !== 0) throw new Error(`empty_combo should be empty, got ${m.records}`);
  }
  if (name === 'c3_f_ex' && m.records === 0) throw new Error('c3_f_ex unexpectedly empty');
  if (name === 'all') {
    entry.trend = m.trend.map((e) => ({ exam_seq: e.exam_seq, mean: e.mean, count: e.count }));
    entry.insights = {
      movers: movers(rows, 5),
      sigma: sigmaWarnings(rows),
    };
  }
  out.combos[name] = entry;
}

fs.writeFileSync(path.join(root, '01_输入素材/data/expected_metrics.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('WROTE expected_metrics.json combos:', Object.keys(COMBOS).join(','));
for (const [k, v] of Object.entries(out.combos)) {
  console.log(' ', k.padEnd(13), 'records', v.records, 'scored', v.scored, 'display', JSON.stringify(v.display));
}
console.log('sigma list size:', out.combos.all.insights.sigma.list.length, 'progress top:', out.combos.all.insights.movers.progress[0] && out.combos.all.insights.movers.progress[0].student_id);
