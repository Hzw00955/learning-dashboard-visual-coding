/* 分班箱线图：Q1/Q3 箱体，中位线，1.5×IQR 须线，外部离群点 */
import { el, svgRoot, txt, PALETTE, GRID, clearAndAppend } from './chart-helpers.js';
import { boxStats, fmt1 } from '../stats.js';

export function renderBoxplot(container, rows, classes) {
  const W = 580; const H = 300;
  const P = { t: 22, r: 16, b: 46, l: 50 };
  const plotW = W - P.l - P.r; const plotH = H - P.t - P.b;
  const lo = 0; const hi = 150;
  const y = (v) => P.t + plotH - ((v - lo) / (hi - lo)) * plotH;
  const svg = svgRoot(W, H, '分班箱线图：三个班级的分数分布（Q1、中位数、Q3、须线与离群点）', { 'data-chart': 'boxplot' });

  for (let v = 0; v <= 150; v += 30) {
    svg.appendChild(el('line', { x1: P.l, y1: y(v), x2: P.l + plotW, y2: y(v), stroke: GRID, 'stroke-width': 1 }));
    svg.appendChild(txt(P.l - 8, y(v) + 4, String(v), { 'text-anchor': 'end', 'data-axis': 'y' }));
  }
  svg.appendChild(el('line', { x1: P.l, y1: P.t + plotH, x2: P.l + plotW, y2: P.t + plotH, stroke: '#4B5563', 'stroke-width': 1.2 }));

  const colW = plotW / classes.length;
  classes.forEach((cls, i) => {
    const cx = P.l + colW * (i + 0.5);
    const scores = rows.filter((r) => r.class_name === cls && r.absent !== 1 && Number.isFinite(r.score)).map((r) => r.score);
    const box = boxStats(scores);
    const g = el('g', { class: 'box-group', 'data-class': cls, 'data-count': scores.length });
    if (!box) {
      g.appendChild(txt(cx, P.t + plotH / 2, '无有效成绩', { 'text-anchor': 'middle' }));
      svg.appendChild(g);
      return;
    }
    const bx = 44; // half box width
    const tip = `${cls}：中位数 ${fmt1(box.q2)}，Q1 ${fmt1(box.q1)}，Q3 ${fmt1(box.q3)}，n=${box.count}，离群 ${box.outliers.length} 个`;
    g.setAttribute('data-tip', tip);
    // 须线
    g.appendChild(el('line', { x1: cx, y1: y(box.whiskerLow), x2: cx, y2: y(box.whiskerHigh), stroke: PALETTE.blue, 'stroke-width': 1.6 }));
    g.appendChild(el('line', { x1: cx - 16, y1: y(box.whiskerLow), x2: cx + 16, y2: y(box.whiskerLow), stroke: PALETTE.blue, 'stroke-width': 1.6 }));
    g.appendChild(el('line', { x1: cx - 16, y1: y(box.whiskerHigh), x2: cx + 16, y2: y(box.whiskerHigh), stroke: PALETTE.blue, 'stroke-width': 1.6 }));
    // 箱体
    g.appendChild(el('rect', {
      x: cx - bx, y: y(box.q3), width: bx * 2, height: Math.max(1, y(box.q1) - y(box.q3)),
      fill: 'rgba(0,114,178,0.18)', stroke: PALETTE.blue, 'stroke-width': 1.8, rx: 2,
      tabindex: 0, 'data-tip': tip, 'aria-label': tip, class: 'box-rect',
      'data-median': box.q2, 'data-q1': box.q1, 'data-q3': box.q3, 'data-whisker-low': box.whiskerLow, 'data-whisker-high': box.whiskerHigh,
    }));
    // 中位线
    g.appendChild(el('line', { x1: cx - bx, y1: y(box.q2), x2: cx + bx, y2: y(box.q2), stroke: PALETTE.orange, 'stroke-width': 3, class: 'box-median', 'data-median': box.q2 }));
    // 离群点
    box.outliers.forEach((v) => {
      g.appendChild(el('circle', { cx, cy: y(v), r: 3.5, fill: PALETTE.vermillion, class: 'box-outlier', 'data-value': v }));
    });
    g.appendChild(txt(cx, P.t + plotH + 20, cls, { 'text-anchor': 'middle', fill: '#1B2430' }));
    g.appendChild(txt(cx, P.t + plotH + 36, `n=${box.count}，离群 ${box.outliers.length}`, { 'text-anchor': 'middle', 'font-size': 11 }));
    g.appendChild(el('title', null, tip));
    svg.appendChild(g);
  });
  return clearAndAppend(container, svg);
}
