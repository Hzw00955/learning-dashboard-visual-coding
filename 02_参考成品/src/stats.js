/* 暮课 · 学情看板 —— 纯统计函数（零依赖，可在浏览器与 Node 中复用）
 * 口径见 01_输入素材/data/dictionary.md。所有函数不修改入参。
 */

export const CLASSES = ['高二(1)班', '高二(2)班', '高二(3)班'];
export const GENDERS = ['男', '女'];
export const EXAM_NAMES = {
  1: '第一次月考', 2: '期中考试', 3: '第二次月考',
  4: '第三次月考', 5: '期末考试', 6: '模拟考',
};
export const EXAM_SEQS = [1, 2, 3, 4, 5, 6];
export const KNOWLEDGE_POINTS = ['函数与导数', '三角函数', '数列', '立体几何', '解析几何', '概率统计'];
export const PASS_SCORE = 90;
export const EXCELLENT_SCORE = 120;
export const FULL_SCORE = 150;
export const GRADES = ['A', 'B', 'C', 'D'];
export const EXPORT_COLUMNS = ['student_id', 'name', 'class_name', 'gender', 'exam_seq', 'exam_name',
  'knowledge_point', 'score', 'concept', 'logic', 'apply', 'absent'];

/** 取有限数字，过滤 null / undefined / NaN / 字符串 */
export function toNums(values) {
  if (!Array.isArray(values)) return [];
  const out = [];
  for (const v of values) {
    if (typeof v === 'number' && Number.isFinite(v)) out.push(v);
  }
  return out;
}

export function mean(values) {
  const a = toNums(values);
  if (!a.length) return null;
  let s = 0;
  for (const x of a) s += x;
  return s / a.length;
}

/** 线性插值分位数（n-1 法）；空数组返回 null；p∈[0,1] */
export function quantile(values, p) {
  if (!(p >= 0 && p <= 1)) throw new RangeError('p must be in [0,1]');
  const a = toNums(values).sort((x, y) => x - y);
  const n = a.length;
  if (!n) return null;
  if (n === 1) return a[0];
  const pos = (n - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const frac = pos - lo;
  return a[lo] + (a[hi] - a[lo]) * frac;
}

export function median(values) {
  return quantile(values, 0.5);
}

/** 样本标准差（n-1）；n=0 → null；n=1 → 0（UI 在 n<2 时显示「—」） */
export function stdDev(values) {
  const a = toNums(values);
  const n = a.length;
  if (!n) return null;
  if (n === 1) return 0;
  let s = 0;
  for (const x of a) s += x;
  const m = s / n;
  let ss = 0;
  for (const x of a) ss += (x - m) * (x - m);
  return Math.sqrt(ss / (n - 1));
}

export function passRate(values) {
  const a = toNums(values);
  if (!a.length) return null;
  let c = 0;
  for (const x of a) if (x >= PASS_SCORE) c++;
  return c / a.length;
}

export function excellentRate(values) {
  const a = toNums(values);
  if (!a.length) return null;
  let c = 0;
  for (const x of a) if (x >= EXCELLENT_SCORE) c++;
  return c / a.length;
}

/** 等级：A≥135，B 120–134，C 90–119，D <90；缺考返回「缺考」 */
export function gradeOf(score) {
  if (score == null || !Number.isFinite(score)) return '缺考';
  if (score >= 135) return 'A';
  if (score >= 120) return 'B';
  if (score >= 90) return 'C';
  return 'D';
}

/** 有效成绩记录：非缺考且有有限分数 */
export function scoredRows(rows) {
  return (rows || []).filter((r) => r && r.absent !== 1 && typeof r.score === 'number' && Number.isFinite(r.score));
}

/** 等宽直方图：默认 0–150 分、10 箱；150 分计入最后一箱 */
export function histogram(values, { min = 0, max = FULL_SCORE, bins = 10 } = {}) {
  const a = toNums(values);
  const b = Math.max(1, Math.floor(bins));
  const width = (max - min) / b;
  const out = [];
  for (let i = 0; i < b; i++) out.push({ from: min + i * width, to: min + (i + 1) * width, count: 0 });
  if (width <= 0) return out;
  for (const x of a) {
    if (x < min || x > max) continue;
    let idx = Math.floor((x - min) / width);
    if (idx >= b) idx = b - 1;
    if (idx < 0) idx = 0;
    out[idx].count++;
  }
  return out;
}

/** 三能力维度均值（只算有效成绩；缺考记录不计） */
export function radar(rows) {
  const s = scoredRows(rows);
  return {
    concept: mean(s.map((r) => r.concept)),
    logic: mean(s.map((r) => r.logic)),
    apply: mean(s.map((r) => r.apply)),
  };
}

/** 六次考试的趋势：缺失考试 mean=null（缺口语义） */
export function trendByExam(rows) {
  const s = scoredRows(rows);
  return EXAM_SEQS.map((seq) => {
    const v = s.filter((r) => r.exam_seq === seq).map((r) => r.score);
    return { exam_seq: seq, exam_name: EXAM_NAMES[seq], mean: mean(v), count: v.length };
  });
}

/** 总览指标；delta = 当前筛选下最后一个有数据场次均分 − 上一个有数据场次均分 */
export function computeMetrics(rows) {
  const all = rows || [];
  const s = scoredRows(all);
  const scores = s.map((r) => r.score);
  const trend = trendByExam(all);
  const present = trend.filter((e) => e.mean != null);
  const last = present.length ? present[present.length - 1] : null;
  const prev = present.length >= 2 ? present[present.length - 2] : null;
  return {
    records: all.length,
    absent: all.filter((r) => r.absent === 1).length,
    scored: s.length,
    students: new Set(s.map((r) => r.student_id)).size,
    mean: mean(scores),
    median: median(scores),
    std: stdDev(scores),
    passRate: passRate(scores),
    excellentRate: excellentRate(scores),
    passCount: scores.filter((x) => x >= PASS_SCORE).length,
    excellentCount: scores.filter((x) => x >= EXCELLENT_SCORE).length,
    delta: last && prev ? last.mean - prev.mean : null,
    prevExam: prev,
    lastExam: last,
    trend,
    gaps: trend.filter((e) => e.mean == null).map((e) => e.exam_seq),
    missingExam: trend.some((e) => e.mean == null),
  };
}

/** 进步 / 退步 TOP n：同一学生首末两次有效考试之差；至少 2 次有效成绩；并列按学号升序 */
export function movers(rows, n = 5) {
  const s = scoredRows(rows);
  const by = new Map();
  for (const r of s) {
    if (!by.has(r.student_id)) by.set(r.student_id, []);
    by.get(r.student_id).push(r);
  }
  const list = [];
  for (const [id, rs] of by) {
    const arr = rs.slice().sort((a, b) => a.exam_seq - b.exam_seq);
    if (arr.length < 2) continue;
    const first = arr[0];
    const last = arr[arr.length - 1];
    list.push({
      student_id: id, name: last.name, class_name: last.class_name,
      first_exam: first.exam_seq, last_exam: last.exam_seq,
      first_score: first.score, last_score: last.score, delta: last.score - first.score,
    });
  }
  const idAsc = (a, b) => (a.student_id < b.student_id ? -1 : a.student_id > b.student_id ? 1 : 0);
  const progress = list.slice().sort((a, b) => (b.delta - a.delta) || idAsc(a, b)).slice(0, n);
  const regress = list.slice().sort((a, b) => (a.delta - b.delta) || idAsc(a, b)).slice(0, n);
  return { progress, regress };
}

/** 预警名单：学生个人均分 < 全体学生个人均分的均值 − 1.5σ；σ 为个人均分的样本标准差 */
export function sigmaWarnings(rows) {
  const s = scoredRows(rows);
  const by = new Map();
  for (const r of s) {
    if (!by.has(r.student_id)) by.set(r.student_id, []);
    by.get(r.student_id).push(r);
  }
  const arr = [];
  for (const [id, rs] of by) {
    const m = mean(rs.map((r) => r.score));
    if (m == null) continue;
    arr.push({ student_id: id, name: rs[0].name, class_name: rs[0].class_name, n: rs.length, mean: m });
  }
  const om = mean(arr.map((x) => x.mean));
  const sd = stdDev(arr.map((x) => x.mean));
  if (om == null || sd == null || sd === 0) return { overallMean: om, std: sd, threshold: null, list: [] };
  const threshold = om - 1.5 * sd;
  const list = arr.filter((x) => x.mean < threshold)
    .sort((a, b) => (a.mean - b.mean) || (a.student_id < b.student_id ? -1 : a.student_id > b.student_id ? 1 : 0))
    .map((x) => ({ ...x, z: (x.mean - om) / sd }));
  return { overallMean: om, std: sd, threshold, list };
}

/** 箱线图统计：Q1/中位数/Q3/IQR，须线=1.5×IQR 内最远数据点，外部为离群点 */
export function boxStats(values) {
  const a = toNums(values).sort((x, y) => x - y);
  const n = a.length;
  if (!n) return null;
  const q1 = quantile(a, 0.25);
  const q2 = quantile(a, 0.5);
  const q3 = quantile(a, 0.75);
  const iqr = q3 - q1;
  const loLim = q1 - 1.5 * iqr;
  const hiLim = q3 + 1.5 * iqr;
  const inl = a.filter((x) => x >= loLim && x <= hiLim);
  return {
    min: a[0], max: a[n - 1], q1, q2, q3, iqr,
    whiskerLow: inl.length ? inl[0] : q1,
    whiskerHigh: inl.length ? inl[inl.length - 1] : q3,
    outliers: a.filter((x) => x < loLim || x > hiLim),
    count: n,
  };
}

/** 班级×知识点 均分矩阵（3×6=18 格；无有效成绩的格 mean=null） */
export function heatmapCells(rows) {
  const s = scoredRows(rows);
  const cells = [];
  for (const c of CLASSES) {
    for (const kp of KNOWLEDGE_POINTS) {
      const v = s.filter((r) => r.class_name === c && r.knowledge_point === kp).map((r) => r.score);
      cells.push({ class_name: c, knowledge_point: kp, mean: mean(v), count: v.length });
    }
  }
  return cells;
}

/** 各班等级堆叠分布（A/B/C/D） */
export function gradeDistribution(rows) {
  const s = scoredRows(rows);
  return CLASSES.map((c) => {
    const rs = s.filter((r) => r.class_name === c);
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    for (const r of rs) counts[gradeOf(r.score)]++;
    const total = rs.length;
    const pct = {};
    for (const g of GRADES) pct[g] = total ? counts[g] / total : 0;
    return { class_name: c, total, counts, pct };
  });
}

/** 四维筛选（多选取交集）：f = {class:[], gender:[], exam:[], kp:[]}；空数组=不限 */
export function filterRows(rows, f = {}) {
  const cls = f.class || [];
  const gd = f.gender || [];
  const ex = f.exam || [];
  const kp = f.kp || [];
  return (rows || []).filter((r) => (!cls.length || cls.includes(r.class_name))
    && (!gd.length || gd.includes(r.gender))
    && (!ex.length || ex.includes(r.exam_name))
    && (!kp.length || kp.includes(r.knowledge_point)));
}

/** 数值展示格式（应用与验收脚本共用，保证逐字一致） */
export function fmt1(v) {
  return v == null ? '—' : (Math.round(v * 10) / 10).toFixed(1);
}
export function fmtPct(v) {
  return v == null ? '—' : `${(Math.round(v * 1000) / 10).toFixed(1)}%`;
}
export function fmtDelta(v) {
  if (v == null) return '—';
  return `${v > 0 ? '+' : ''}${fmt1(v)} 分`;
}
