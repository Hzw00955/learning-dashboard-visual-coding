/* 三能力维度雷达图（概念理解 / 逻辑推理 / 综合应用，0–100） */
import { el, svgRoot, txt, PALETTE, GRID, clearAndAppend } from './chart-helpers.js';
import { radar as radarMeans, fmt1 } from '../stats.js';

const AXES = [
  { key: 'concept', label: '概念理解' },
  { key: 'logic', label: '逻辑推理' },
  { key: 'apply', label: '综合应用' },
];

export function renderRadar(container, rows) {
  const W = 420; const H = 320;
  const cx = W / 2; const cy = 150; const R = 100;
  const svg = svgRoot(W, H, '三能力维度雷达图：概念理解、逻辑推理、综合应用', { 'data-chart': 'radar' });
  const vals = radarMeans(rows);
  const present = AXES.filter((a) => vals[a.key] != null);
  const angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
  const pt = (idx, v) => [cx + Math.cos(angles[idx]) * R * (v / 100), cy + Math.sin(angles[idx]) * R * (v / 100)];

  for (const ring of [25, 50, 75, 100]) {
    const pts = angles.map((a) => `${(cx + Math.cos(a) * R * (ring / 100)).toFixed(2)},${(cy + Math.sin(a) * R * (ring / 100)).toFixed(2)}`).join(' ');
    svg.appendChild(el('polygon', { points: pts, fill: 'none', stroke: GRID, 'stroke-width': 1 }));
  }
  angles.forEach((a) => {
    svg.appendChild(el('line', { x1: cx, y1: cy, x2: cx + Math.cos(a) * R, y2: cy + Math.sin(a) * R, stroke: GRID, 'stroke-width': 1 }));
  });
  [0, 25, 50, 75, 100].forEach((ring) => {
    if (ring === 0) return;
    svg.appendChild(txt(cx + 4, cy - R * (ring / 100) + 4, String(ring), { 'font-size': 10 }));
  });

  if (!present.length) {
    svg.appendChild(txt(cx, cy, '暂无成绩数据', { 'text-anchor': 'middle', 'font-size': 14 }));
    return clearAndAppend(container, svg);
  }

  const pts = AXES.map((a, i) => {
    const v = vals[a.key] ?? 0;
    const [x, y] = pt(i, v);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  svg.appendChild(el('polygon', { points: pts.join(' '), fill: 'rgba(0,114,178,0.22)', stroke: PALETTE.blue, 'stroke-width': 2.4, class: 'radar-shape' }));

  AXES.forEach((a, i) => {
    const v = vals[a.key];
    const [x, y] = pt(i, v ?? 0);
    const tip = `${a.label}：${fmt1(v)} / 100`;
    const g = el('g', { class: 'radar-axis' });
    if (v != null) {
      g.appendChild(el('circle', {
        cx: x, cy: y, r: 4.6, fill: '#FFFFFF', stroke: PALETTE.orange, 'stroke-width': 2.4,
        tabindex: 0, 'data-tip': tip, 'aria-label': tip, 'data-dim': a.key, 'data-value': v,
      }));
    }
    const anchor = i === 0 ? 'middle' : i === 1 ? 'start' : 'end';
    const lx = cx + Math.cos(angles[i]) * (R + 22);
    const ly = cy + Math.sin(angles[i]) * (R + 22);
    g.appendChild(txt(lx, ly, `${a.label} ${fmt1(v)}`, { 'text-anchor': anchor, fill: '#1B2430', 'font-size': 13, 'font-weight': 600, class: 'radar-label' }));
    g.appendChild(el('title', null, tip));
    svg.appendChild(g);
  });
  svg.appendChild(txt(cx, H - 8, '能力值均值（0–100，有效成绩行）', { 'text-anchor': 'middle', 'font-size': 11 }));
  return clearAndAppend(container, svg);
}
