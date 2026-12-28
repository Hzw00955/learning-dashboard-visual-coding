/* 历次考试均分趋势折线/面积图：缺失场次保留横轴位置，用「未开考/无数据」标记缺口 */
import { el, svgRoot, txt, PALETTE, GRID, EXAM_SHORT, clearAndAppend } from './chart-helpers.js';
import { fmt1 } from '../stats.js';

export function renderTrend(container, trend) {
  const W = 900; const H = 320;
  const P = { t: 26, r: 26, b: 48, l: 56 };
  const plotW = W - P.l - P.r; const plotH = H - P.t - P.b;
  const svg = svgRoot(W, H, '历次考试均分趋势图（6 个场次）', { 'data-chart': 'trend' });
  const present = trend.filter((e) => e.mean != null);
  const xs = (i) => P.l + (plotW * i) / Math.max(1, trend.length - 1);

  if (!present.length) {
    svg.appendChild(txt(W / 2, H / 2, '暂无成绩数据', { 'text-anchor': 'middle', 'font-size': 14 }));
    return clearAndAppend(container, svg);
  }
  const vals = present.map((e) => e.mean);
  let lo = Math.max(0, Math.floor((Math.min(...vals) - 8) / 10) * 10);
  let hi = Math.min(150, Math.ceil((Math.max(...vals) + 8) / 10) * 10);
  if (hi <= lo) hi = Math.min(150, lo + 10);
  const y = (v) => P.t + plotH - ((v - lo) / (hi - lo)) * plotH;

  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    svg.appendChild(el('line', { x1: P.l, y1: y(v), x2: P.l + plotW, y2: y(v), stroke: GRID, 'stroke-width': 1 }));
    svg.appendChild(txt(P.l - 8, y(v) + 4, String(Math.round(v)), { 'text-anchor': 'end', 'data-axis': 'y' }));
  }
  svg.appendChild(el('line', { x1: P.l, y1: P.t + plotH, x2: P.l + plotW, y2: P.t + plotH, stroke: '#4B5563', 'stroke-width': 1.2 }));

  // 按连续有效点切段
  const runs = [];
  let cur = [];
  trend.forEach((e, i) => {
    if (e.mean != null) cur.push({ i, x: xs(i), y: y(e.mean), e });
    else if (cur.length) { runs.push(cur); cur = []; }
  });
  if (cur.length) runs.push(cur);

  for (const run of runs) {
    if (run.length >= 2) {
      const lineD = run.map((p, k) => `${k === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');
      const areaD = `${lineD} L ${run[run.length - 1].x.toFixed(2)} ${P.t + plotH} L ${run[0].x.toFixed(2)} ${P.t + plotH} Z`;
      svg.appendChild(el('path', { d: areaD, fill: 'rgba(0,114,178,0.13)', class: 'trend-area' }));
      svg.appendChild(el('path', { d: lineD, fill: 'none', stroke: PALETTE.blue, 'stroke-width': 2.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: 'trend-line' }));
    }
  }

  trend.forEach((e, i) => {
    const x = xs(i);
    if (e.mean != null) {
      const tip = `${e.exam_name}：均分 ${fmt1(e.mean)}（${e.count} 个有效成绩）`;
      const g = el('g', { class: 'trend-point', 'data-exam-seq': e.exam_seq, 'data-exam-name': e.exam_name, 'data-mean': e.mean, 'data-count': e.count });
      g.appendChild(el('circle', { cx: x, cy: y(e.mean), r: 5.2, fill: '#FFFFFF', stroke: PALETTE.blue, 'stroke-width': 2.6, tabindex: 0, 'data-tip': tip, 'aria-label': tip }));
      g.appendChild(txt(x, y(e.mean) - 11, fmt1(e.mean), { 'text-anchor': 'middle', fill: '#1B2430', 'font-size': 12, 'font-weight': 700, class: 'trend-value' }));
      g.appendChild(el('title', null, tip));
      svg.appendChild(g);
    } else {
      const tip = `${e.exam_name}：未开考/无成绩数据（缺口保留）`;
      const g = el('g', { class: 'trend-gap', 'data-exam-seq': e.exam_seq, 'data-gap': '1' });
      g.appendChild(el('line', { x1: x, y1: P.t, x2: x, y2: P.t + plotH, stroke: '#B8C0CC', 'stroke-dasharray': '4 4', 'stroke-width': 1 }));
      g.appendChild(el('circle', { cx: x, cy: P.t + plotH / 2, r: 3, fill: 'none', stroke: '#6B7280', tabindex: 0, 'data-tip': tip, 'aria-label': tip }));
      g.appendChild(txt(x, P.t + plotH / 2 + 20, '未开考', { 'text-anchor': 'middle', 'font-size': 11 }));
      g.appendChild(el('title', null, tip));
      svg.appendChild(g);
    }
    svg.appendChild(txt(x, H - 20, EXAM_SHORT[i], { 'text-anchor': 'middle', fill: '#1B2430', 'data-exam-seq': e.exam_seq }));
  });
  svg.appendChild(txt(W / 2, H - 4, '考试场次（一考=第一次月考，二考=第二次月考，三考=第三次月考，模拟=模拟考）', { 'text-anchor': 'middle', 'font-size': 11 }));
  return clearAndAppend(container, svg);
}
