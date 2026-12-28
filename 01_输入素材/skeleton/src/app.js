/* 起始工程 · 应用空壳
 * 目标：按 00_需求.md R1–R30 实现完整看板（清洗、四维筛选、KPI、6 图表、洞察、明细表、CSV/PNG 导出、空态、响应式、可访问性）。
 * 当前仅：加载数据 + 确认 stats.js 待实现。
 */
import { mean, median, stdDev, passRate, excellentRate } from './stats.js';

const CSV = window.__SCORES_CSV || '';
const HEADERS = ['student_id', 'name', 'class_name', 'gender', 'exam_seq', 'exam_name',
  'knowledge_point', 'score', 'concept', 'logic', 'apply', 'absent'];

export function parseCSV(text) {
  // TODO: 按 RFC4180 解析（支持引号/逗号/换行）
  return text.trim().split(/\r?\n/).map((l) => l.split(','));
}

export function cleanRows(raw) {
  // TODO: 按 ../docs/数据字典与统计口径.md「数据清洗规则」实现（非法行剔除并记台账）
  return { rows: [], invalid: [], rawCount: 0 };
}

function main() {
  const status = document.getElementById('statusbar');
  const lines = CSV.trim().split(/\r?\n/);
  const banner = document.createElement('div');
  banner.className = 'todo-banner';
  banner.textContent = `起始工程：已读入 ${lines.length - 1} 行 CSV；清洗、统计（stats.js）与六图渲染待实现。口径见 ../docs/数据字典与统计口径.md。`;
  document.querySelector('main').prepend(banner);
  if (status) status.textContent = '起始工程（待实现）';
  // 提醒：stats.js 当前是 TODO 空壳，不要在此 e2e 之前调用它们。
  void [mean, median, stdDev, passRate, excellentRate, HEADERS];
}

main();
