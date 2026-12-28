// 单元测试：统计口径、清洗规则、筛选、洞察、导出（纯 Node，无浏览器）
// 运行：node verify/unit.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, assert, assertEq, near } from './lib.mjs';
import * as S from '../../02_参考成品/src/stats.js';
import { cleanRows, rowsToCsv, parseCsvLine } from '../../02_参考成品/src/data.js';

const csvText = fs.readFileSync(path.join(DATA_DIR, 'students_scores.csv'), 'utf8');
const expected = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'expected_metrics.json'), 'utf8'));
let pass = 0; const fails = [];
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fails.push({ name, error: String(e && e.message ? e.message : e) }); console.log('  FAIL ' + name + ' — ' + (e && e.message)); }
}

console.log('unit.test.mjs — 统计口径、清洗、筛选、洞察');

test('U01 all/null 过滤：toNums 只保留有限数字', () => {
  assertEq(S.toNums([1, null, undefined, NaN, '3', Infinity, -2.5]), [1, -2.5], 'toNums');
  assertEq(S.mean([null, NaN, 'x']), null, '全非法 mean 应为 null');
  near(S.mean([60, 90, 120]), 90, 1e-12, 'mean');
});

test('U02 分位数：n-1 线性插值；空/单值/偶数/奇数', () => {
  assertEq(S.quantile([], 0.5), null, '空');
  assertEq(S.quantile([7], 0.75), 7, '单值');
  assertEq(S.quantile([1, 2, 3, 4], 0.25), 1.75, 'n=4 p=.25');
  assertEq(S.median([1, 2, 3, 4]), 2.5, 'median n=4');
  assertEq(S.median([10, 20, 30]), 20, 'median n=3');
  near(S.quantile([5, 1, 4, 2, 3], 0.9), 4.6, 1e-12, 'p=.9 排序后插值');
  let threw = false; try { S.quantile([1], 1.2); } catch { threw = true; }
  assert(threw, 'p 越界应抛 RangeError');
});

test('U03 样本标准差：空→null，单样本→0，[2,4,4,4,5,5,7,9]→2.13809', () => {
  assertEq(S.stdDev([]), null, '空');
  assertEq(S.stdDev([5]), 0, '单样本');
  near(S.stdDev([2, 4, 4, 4, 5, 5, 7, 9]), Math.sqrt(32 / 7), 1e-12, '样本标准差 n-1');
});

test('U04 及格率/优秀率：90 与 120 的闭区间边界', () => {
  const v = [89, 90, 119, 120, 150];
  assertEq(S.passRate(v), 4 / 5, 'passRate');
  assertEq(S.excellentRate(v), 2 / 5, 'excellentRate');
  assertEq(S.passRate([]), null, '空 passRate');
  assertEq(S.excellentRate([]), null, '空 excellentRate');
});

test('U05 等级：A≥135，B 120–134，C 90–119，D<90，null→缺考', () => {
  assertEq([135, 134, 120, 119, 90, 89, 0].map(S.gradeOf), ['A', 'B', 'B', 'C', 'C', 'D', 'D'], 'gradeOf 边界');
  assertEq(S.gradeOf(null), '缺考', 'null');
});

test('U06 直方图：150 入最后一箱，越界丢弃，箱数可调，总和=有效数', () => {
  const b = S.histogram([0, 150, 151, -1, null], { bins: 10 });
  assertEq(b.length, 10, '10 箱');
  assertEq(b[0].count, 1, '0 分入首箱');
  assertEq(b[9].count, 1, '150 分入末箱');
  assertEq(b.reduce((s, x) => s + x.count, 0), 2, '151/-1/null 丢弃');
  near(b[1].from, 15, 1e-12, '箱宽');
  assertEq(S.histogram([], { bins: 5 }).length, 5, '5 箱');
});

test('U07 清洗：有效 1080 / 非法 10 / 缺考 36；10 条错误逐条可定位', () => {
  const p = cleanRows(csvText);
  assertEq(p.columnsOk, true, '表头');
  assertEq(p.stats, { total: 1090, valid: 1080, invalid: 10, absent: 36 }, 'stats');
  assertEq(p.errors.length, 10, 'errors 数量');
  assertEq(p.errors.map((e) => e.line), [60, 193, 315, 450, 528, 668, 751, 890, 1012, 1082], '错误行号');
  assert(p.errors[0].message.includes('score 超出 0–150：180'), '第 1 条错误信息');
  assert(p.errors[6].message.includes('student_id 为空'), '第 7 条错误信息');
  assertEq(p.rows.filter((r) => r.absent === 1).length, 36, '缺考行数');
  assert(p.rows.filter((r) => r.absent === 1).every((r) => r.score === null && r.concept === null), '缺考行分数为 null');
});

test('U08 清洗：边界数据（0 分、150 分、超长名、重名、全缺考学生）', () => {
  const p = cleanRows(csvText);
  const g1 = p.rows.filter((r) => r.student_id === 'G1-01' && r.exam_seq === 1);
  assertEq(g1.length, 1, 'G1-01 第一次月考 1 行');
  assertEq([g1[0].score, g1[0].concept, g1[0].logic, g1[0].apply], [150, 100, 100, 100], '满分行');
  const g2 = p.rows.filter((r) => r.student_id === 'G1-02' && r.exam_seq === 1);
  assertEq(g2[0].score, 0, '0 分行');
  const g260 = p.rows.filter((r) => r.student_id === 'G2-60');
  assertEq(g260.length, 6, 'G2-60 应有 6 条缺考记录');
  assert(g260.every((r) => r.absent === 1), 'G2-60 全缺考');
  const wang = p.rows.filter((r) => r.name === '王梓涵');
  assertEq([...new Set(wang.map((r) => r.student_id))].sort(), ['G1-07', 'G1-23'], '重名：王梓涵两人（学号区分）');
  const long = p.rows.find((r) => r.student_id === 'G3-58');
  assertEq(long.name, '阿卜杜热合曼·买买提艾力·努尔兰别克', '超长姓名保留');
});

test('U09 清洗的健壮性：BOM/CRLF、表头错、列数错、缺考行带分', () => {
  const raw = fs.readFileSync(path.join(DATA_DIR, 'students_scores.csv'), 'utf8');
  const crlf = '\uFEFF' + raw.replace(/\r?\n/g, '\r\n');
  assertEq(cleanRows(crlf).stats.valid, 1080, 'BOM+CRLF 仍有效 1080');
  const badHeader = cleanRows('a,b,c\n1,2,3\n');
  assertEq(badHeader.columnsOk, false, '表头错');
  assertEq(badHeader.rows.length, 0, '表头错不产出行');
  assert(badHeader.errors.length === 1 && badHeader.errors[0].line === 1, '表头错报第 1 行');
  const wrongCols = 'student_id,name,class_name,gender,exam_seq,exam_name,knowledge_point,score,concept,logic,apply,absent\nG9-01,测试,高二(1)班,男,1,第一次月考,数列,100,80,80,80\n';
  const wc = cleanRows(wrongCols);
  assertEq(wc.rows.length, 0, '列数不足丢弃');
  assert(wc.errors[0].message.includes('列数'), '列数错误信息');
  const wrongAbsent = 'student_id,name,class_name,gender,exam_seq,exam_name,knowledge_point,score,concept,logic,apply,absent\nG9-01,测试,高二(1)班,男,1,第一次月考,数列,88,80,80,80,1\n';
  assertEq(cleanRows(wrongAbsent).stats.invalid, 1, '缺考行带分应判非法');
  assertEq(parseCsvLine('"a,b",c,"d""e"'), ['a,b', 'c', 'd"e'], 'CSV 引号解析');
});

test('U10 四维筛选：多选取交集；空组合为 0', () => {
  const p = cleanRows(csvText);
  assertEq(S.filterRows(p.rows, {}).length, 1080, '空筛选=全部');
  assertEq(S.filterRows(p.rows, { class: ['高二(1)班'] }).length, 360, '班级 1');
  assertEq(S.filterRows(p.rows, { class: ['高二(1)班'], gender: ['女'] }).length, 174, '班级+性别（29 名女生×6 场）');
  assertEq(S.filterRows(p.rows, { class: ['高二(1)班'], gender: ['女'], exam: ['期末考试'] }).length, 29, '班级+性别+考试');
  assertEq(S.filterRows(p.rows, { class: ['高二(1)班'], gender: ['女'], exam: ['期末考试'], kp: ['概率统计'] }).length, 10, '四维交集');
  assertEq(S.filterRows(p.rows, { class: ['高二(3)班'], gender: ['男'], exam: ['第一次月考'], kp: ['概率统计'] }).length, 0, '不存在的组合=0');
  const twoExams = S.filterRows(p.rows, { class: ['高二(2)班'], exam: ['期末考试', '模拟考'] });
  assertEq(twoExams.length, 120, '考试多选并集=120');
  assert(twoExams.every((r) => ['期末考试', '模拟考'].includes(r.exam_name)), '多选语义正确');
});

test('U11 三能力雷达：排除缺考；单生满能力=100；均值与手算一致', () => {
  const p = cleanRows(csvText);
  const r = S.radar(p.rows);
  const scored = p.rows.filter((x) => x.absent !== 1);
  near(r.concept, scored.reduce((s, x) => s + x.concept, 0) / scored.length, 1e-12, 'concept');
  near(r.logic, scored.reduce((s, x) => s + x.logic, 0) / scored.length, 1e-12, 'logic');
  near(r.apply, scored.reduce((s, x) => s + x.apply, 0) / scored.length, 1e-12, 'apply');
  const one = S.radar(p.rows.filter((x) => x.student_id === 'G1-01' && x.exam_seq === 1));
  assertEq(one, { concept: 100, logic: 100, apply: 100 }, 'G1-01 第一场满能力');
  assertEq(S.radar(p.rows.filter((x) => x.student_id === 'G2-60')), { concept: null, logic: null, apply: null }, '全缺考→null');
});

test('U12 进步/退步 TOP5：≥2 场有效；首末差；并列按学号升序；与期望文件一致', () => {
  const p = cleanRows(csvText);
  const mv = S.movers(p.rows, 5);
  assertEq(mv.progress.length, 5, '进步 5 条');
  assertEq(mv.regress.length, 5, '退步 5 条');
  assertEq(mv.progress.map((x) => x.student_id), expected.combos.all.insights.movers.progress.map((x) => x.student_id), '进步名单与 expected 一致');
  assertEq(mv.regress.map((x) => x.student_id), expected.combos.all.insights.movers.regress.map((x) => x.student_id), '退步名单与 expected 一致');
  assertEq(mv.progress[0], { student_id: 'G1-02', name: '吕晨曦', class_name: '高二(1)班', first_exam: 1, last_exam: 6, first_score: 0, last_score: 96, delta: 96 }, '进步第一名');
  for (const x of mv.progress) assert(x.delta >= -150 && x.last_exam > x.first_exam, '进步条目的场次顺序');
  const only1 = S.movers(p.rows.filter((x) => x.exam_seq === 1 && x.student_id === 'G1-01'), 5);
  assertEq(only1.progress.length, 0, '仅 1 场有效不参与排名');
  // 并列：同为 +10 分按学号升序
  const mk = (sid, s1, s6) => [{ student_id: sid, name: sid, class_name: '高二(1)班', exam_seq: 1, score: s1, absent: 0 }, { student_id: sid, name: sid, class_name: '高二(1)班', exam_seq: 6, score: s6, absent: 0 }];
  const tie = S.movers([...mk('G2-01', 90, 100), ...mk('G1-01', 80, 90), ...mk('G3-01', 70, 80)], 5);
  assertEq(tie.progress.map((x) => x.student_id), ['G1-01', 'G2-01', 'G3-01'], '并列按学号升序');
});

test('U13 预警：低于个人均分均值 −1.5σ；样本/单生/零方差边界；与 expected 一致', () => {
  const p = cleanRows(csvText);
  const sig = S.sigmaWarnings(p.rows);
  assertEq(sig.list.map((x) => x.student_id), expected.combos.all.insights.sigma.list.map((x) => x.student_id), '预警名单与 expected 一致');
  assertEq(sig.list.length, 13, '预警 13 人');
  near(sig.overallMean, expected.combos.all.insights.sigma.overallMean, 1e-9, 'overallMean');
  near(sig.threshold, sig.overallMean - 1.5 * sig.std, 1e-9, 'threshold');
  assert(sig.list.every((x) => x.mean < sig.threshold && x.z < -1.5), '名单成员均低于阈值且 z<-1.5');
  const base = (sid, scores) => scores.map((s, i) => ({ student_id: sid, name: sid, class_name: '高二(1)班', absent: 0, exam_seq: i + 1, score: s }));
  const syn = S.sigmaWarnings([...base('A', [100]), ...base('B', [100]), ...base('C', [100]), ...base('D', [100]), ...base('E', [10])]);
  assertEq(syn.list.map((x) => x.student_id), ['E'], '合成数据只预警 E');
  near(syn.overallMean, 82, 1e-12, '合成 overallMean');
  near(syn.threshold, 82 - 1.5 * Math.sqrt(1620), 1e-9, '合成 threshold');
  const single = S.sigmaWarnings(base('A', [100]));
  assertEq([single.threshold, single.list.length], [null, 0], '单生 σ=0 不预警');
  assertEq(S.sigmaWarnings([]).list.length, 0, '空数据不预警');
});

test('U14 箱线图：四分位/须线/离群点；单样本与空数据', () => {
  const b = S.boxStats([1, 2, 3, 4, 5, 6, 7, 8, 9, 100]);
  near(b.q1, 3.25, 1e-12, 'q1'); near(b.q2, 5.5, 1e-12, 'q2'); near(b.q3, 7.75, 1e-12, 'q3');
  assert(b.outliers.includes(100), '100 应判为离群');
  const b2 = S.boxStats([5]);
  assertEq([b2.q1, b2.q2, b2.q3, b2.whiskerLow, b2.whiskerHigh, b2.outliers.length], [5, 5, 5, 5, 5, 0], '单样本');
  assertEq(S.boxStats([]), null, '空数据');
  const p = cleanRows(csvText);
  const c1 = S.boxStats(p.rows.filter((r) => r.class_name === '高二(1)班' && r.absent !== 1).map((r) => r.score));
  assertEq(c1.count, 348, '高二(1)班有效成绩数（60×6−12 缺考）');
});

test('U15 热力图 / 等级分布 / 总览指标 / 缺失场次', () => {
  const p = cleanRows(csvText);
  const cells = S.heatmapCells(p.rows);
  assertEq(cells.length, 18, '3×6 热力格');
  assert(cells.every((c) => c.count > 0 && c.mean != null), '全部格有数据');
  const dist = S.gradeDistribution(p.rows);
  assertEq(dist.map((d) => d.class_name), ['高二(1)班', '高二(2)班', '高二(3)班'], '班级顺序');
  assertEq(dist.reduce((s, d) => s + d.total, 0), 1044, '等级分布总数=有效成绩数');
  for (const d of dist) assertEq(Object.values(d.counts).reduce((a, b) => a + b, 0), d.total, '各班 A+B+C+D=total');
  const m = S.computeMetrics(p.rows);
  assertEq([m.students, m.scored, m.absent, m.records, m.gaps.length], [179, 1044, 36, 1080, 0], '总览基础计数');
  assertEq([S.fmt1(m.mean), S.fmtPct(m.passRate), S.fmtPct(m.excellentRate), S.fmtDelta(m.delta)], ['118.2', '92.7%', '51.9%', '+3.5 分'], '展示格式');
  near(m.delta, m.lastExam.mean - m.prevExam.mean, 1e-12, 'delta 定义');
  const one = S.computeMetrics(S.filterRows(p.rows, { exam: ['期中考试'] }));
  assertEq([one.delta, one.lastExam.exam_name, one.prevExam], [null, '期中考试', null], '单场筛选 delta=null');
  assertEq(one.gaps, [1, 3, 4, 5, 6], '单场筛选缺口=其余 5 场');
  const empty = S.computeMetrics([]);
  assertEq([empty.mean, empty.median, empty.std, empty.passRate, empty.excellentRate, empty.delta, empty.students], [null, null, null, null, null, null, 0], '空筛选');
});

test('U16 CSV 导出：固定列序、UTF-8 BOM、缺考空分、可回读', () => {
  const p = cleanRows(csvText);
  const csv = rowsToCsv(p.rows, { bom: true });
  assertEq(csv.charCodeAt(0), 0xFEFF, 'BOM');
  const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\n');
  assertEq(lines.length, 1081, '1 表头 + 1080 数据行');
  assertEq(lines[0], S.EXPORT_COLUMNS.join(','), '固定列序');
  const back = cleanRows(csv);
  assertEq(back.stats, { total: 1080, valid: 1080, invalid: 0, absent: 36 }, '回读 0 非法');
  const absentLine = lines.find((l) => l.startsWith('G2-60,'));
  assert(absentLine && absentLine.endsWith(',,,,1'), '缺考行分数为空串、absent=1');
  assertEq(parseCsvLine(lines[1]).length, 12, '列数 12');
});

const summary = { script: 'unit.test.mjs', ok: fails.length === 0, passed: pass, failed: fails.length, fails };
fs.writeFileSync(path.join(import.meta.dirname, 'report_unit.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
console.log(`\nunit.test.mjs — ${pass} passed, ${fails.length} failed`);
if (fails.length) { console.error(JSON.stringify(fails, null, 2)); process.exit(1); }
