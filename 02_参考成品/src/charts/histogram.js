/* 分数分布直方图（分箱数可调；150 分计入最后一箱） */
import { el, svgRoot, txt, PALETTE, GRID, clearAndAppend } from './chart-helpers.js';
import { histogram as buildBins, toNums } from '../stats.js';

export function renderHistogram(container, values, { bins = 10 } = {}) {
  const W = 580; const H = 300;
  const P = { t: 22, r: 14, b: 46, l: 50 };
  const nums = toNums(values);
  const box = buildBins(nums, { bins });
  const plotW = W - P.l - P.r; const plotH = H - P.t - P.b;
  const maxCount = Math.max(1, ...box.map((b) => b.count));
  const yMax = Math.max(4, Math.ceil(maxCount / 4) * 4);
  const y = (v) => P.t + plotH - (v / yMax) * plotH;
  const svg = svgRoot(W, H, `分数分布直方图，${nums.length} 个有效成绩，${box.length} 个分箱`, { 'data-chart': 'histogram' });

  for (let i = 0; i <= 4; i++) {
    const v = (yMax * i) / 4;
    const yy = y(v);
    svg.appendChild(el('line', { x1: P.l, y1: yy, x2: P.l + plotW, y2: yy, stroke: GRID, 'stroke-width': 1 }));
    svg.appendChild(txt(P.l - 8, yy + 4, String(v), { 'text-anchor': 'end', 'data-axis': 'y' }));
  }
  svg.appendChild(el('line', { x1: P.l, y1: P.t + plotH, x2: P.l + plotW, y2: P.t + plotH, stroke: '#4B5563', 'stroke-width': 1.2 }));

  const bw = plotW / box.length;
  box.forEach((b, i) => {
    const x = P.l + i * bw + 1.5;
    const w = Math.max(1, bw - 3);
    const top = y(b.count);
    const h = Math.max(0, P.t + plotH - top);
    const label = `${b.from}–${b.to} 分：${b.count} 人`;
    const g = el('g', { class: 'hist-bin', 'data-bin-from': b.from, 'data-bin-to': b.to, 'data-count': b.count });
    if (h > 0) {
      g.appendChild(el('rect', {
        x, y: top, width: w, height: h, fill: PALETTE.blue, rx: 2,
        tabindex: 0, 'data-tip': label, 'aria-label': label, class: 'hist-bar', 'data-count': b.count,
      }));
    }
    g.appendChild(el('text', {
      x: x + w / 2, y: Math.max(P.t + 10, top - 5), 'text-anchor': 'middle',
      fill: '#1B2430', 'font-size': 11, class: 'hist-count',
    }, String(b.count)));
    g.appendChild(el('title', null, label));
    svg.appendChild(g);
  });

  const stepX = box.length <= 5 ? 1 : box.length <= 10 ? 2 : 3;
  for (let i = 0; i <= box.length; i += stepX) {
    const xv = i < box.length ? box[i].from : box[box.length - 1].to;
    const x = P.l + i * bw;
    svg.appendChild(txt(x, H - 26, String(Math.round(xv)), { 'text-anchor': 'middle', 'data-axis': 'x' }));
  }
  if ((box.length % stepX) !== 0) {
    svg.appendChild(txt(P.l + plotW, H - 26, String(Math.round(box[box.length - 1].to)), { 'text-anchor': 'middle', 'data-axis': 'x' }));
  }
  svg.appendChild(txt(P.l + plotW / 2, H - 8, '分数（分）', { 'text-anchor': 'middle' }));
  svg.appendChild(txt(14, P.t + plotH / 2, '人数', { 'text-anchor': 'middle', transform: `rotate(-90 14 ${P.t + plotH / 2})` }));
  return clearAndAppend(container, svg);
}
