/* 起始工程 · 纯统计函数空壳（零依赖；浏览器与 Node 均可复用）
 * 口径见 ../docs/数据字典与统计口径.md，期望值见 ../data/expected_metrics.json。
 * 每个函数体是 TODO：请按口径实现，不修改入参。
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

/** 只保留有限数字（number 且 Number.isFinite），其余丢弃。 */
export function toNums(values) {
  throw new Error('TODO: toNums');
}
/** 算术平均；空数组 → null。 */
export function mean(values) {
  throw new Error('TODO: mean');
}
/** 线性插值分位数（n−1 法），p∈[0,1]；空数组 → null；n=1 → 该值。 */
export function quantile(values, p) {
  throw new Error('TODO: quantile');
}
export function median(values) {
  throw new Error('TODO: median');
}
/** 样本标准差（除以 n−1）；n=0 → null；n=1 → 0。 */
export function stdDev(values) {
  throw new Error('TODO: stdDev');
}
/** 及格率：≥90 的人数 / 有效数字个数（非缺考行）；无值 → null。 */
export function passRate(values) {
  throw new Error('TODO: passRate');
}
/** 优秀率：≥120 的人 / 有效数字个数；无值 → null。 */
export function excellentRate(values) {
  throw new Error('TODO: excellentRate');
}
/** 等级：A≥135，B≥120，C≥90，D<90。 */
export function gradeOf(score) {
  throw new Error('TODO: gradeOf');
}
/** 取出有分数的行（!absent 且 score 为有限数字，且三能力均为有限数字）。 */
export function scoredRows(rows) {
  throw new Error('TODO: scoredRows');
}
/** 直方图：{min:0,max:150,bins:10}；150 归最后一个箱；返回 [{lo,hi,count}]。 */
export function histogram(values, { min = 0, max = FULL_SCORE, bins = 10 } = {}) {
  throw new Error('TODO: histogram');
}
/** 雷达：{concept:{mean,count}, logic:{...}, apply:{...}}；仅有效行参与。 */
export function radar(rows) {
  throw new Error('TODO: radar');
}
/** 趋势：每场 {seq,name,count,mean}；无有效值的场 mean=null（图上标「未开考」）。 */
export function trendByExam(rows) {
  throw new Error('TODO: trendByExam');
}
/** 全量/筛选后的总指标：{total,scored,absent,students,mean,median,std,passRate,excellentRate,delta}。 */
export function computeMetrics(rows) {
  throw new Error('TODO: computeMetrics');
}
/** 进步/退步 TOP n：见口径文档（连续场次、最早 vs 最晚、最小样本门槛）。返回 {progress,regress} 或 {profit,decline}（按你的命名，需全站一致）。 */
export function movers(rows, n = 5) {
  throw new Error('TODO: movers');
}
/** 预警名单：个人均分 < 全体个人均分 − 1.5σ（总体标准差 σ 用配对口径，见口径文档）。返回 [{...row, mean, gapSigma}]。 */
export function sigmaWarnings(rows) {
  throw new Error('TODO: sigmaWarnings');
}
/** 箱线统计：{min,q1,median,q3,max,mean,count}（qn 用 n−1 分位法）。 */
export function boxStats(values) {
  throw new Error('TODO: boxStats');
}
/** 热力图 18 格：{className, kp, mean, count}（count 是评分数，非缺考数）。 */
export function heatmapCells(rows) {
  throw new Error('TODO: heatmapCells');
}
/** 等级分布：每班 {className,total,A,B,C,D}（缺考不计）。 */
export function gradeDistribution(rows) {
  throw new Error('TODO: gradeDistribution');
}
/** 四维筛选：f = { classes:[], genders:[], exams:[], kps:[] }（内部做 AND 交集；空数组表示不限）。 */
export function filterRows(rows, f = {}) {
  throw new Error('TODO: filterRows');
}
/** 数字格式化：保留 1 位小数；null → '—'。 */
export function fmt1(v) {
  throw new Error('TODO: fmt1');
}
/** 百分比：一位小数 + '%'；null → '—'。 */
export function fmtPct(v) {
  throw new Error('TODO: fmtPct');
}
/** 环比：+3.5 分 / −1.2 分；无值 → '—'。 */
export function fmtDelta(v) {
  throw new Error('TODO: fmtDelta');
}
