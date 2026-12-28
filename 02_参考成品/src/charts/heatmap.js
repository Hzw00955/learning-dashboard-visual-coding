/* 班级 × 知识点 均分热力图（3×6=18 格；无有效成绩的格显示「—」） */
import { el, svgRoot, txt, INK, GRID, heatColor, clearAndAppend } from './chart-helpers.js';
import { fmt1, CLASSES, KNOWLEDGE_POINTS } from '../stats.js';

export function renderHeatmap(container, cells) {
  const W = 900; const H = 300;
  const left = 116; const top = 48; const bottom = 44; const right = 12;
  const cols = KNOWLEDGE_POINTS.length; const rows = CLASSES.length;
  const cw = (W - left - right) / cols; const ch = (H - top - bottom) / rows;
  const svg = svgRoot(W, H, '班级与知识点均分热力图：3 个班级 × 6 个知识点', { 'data-chart': 'heatmap' });

  const means = cells.map((c) => c.mean).filter((m) => m != null);
  const lo = means.length ? Math.min(...means) : 0;
  const hi = means.length ? Math.max(...means) : 150;
  const span = hi - lo;
  const colorFor = (m) => (m == null ? '#F1F3F6' : heatColor(span > 0 ? (m - lo) / span : 0.6));

  for (let c = 0; c < cols; c++) {
    svg.appendChild(txt(left + (c + 0.5) * cw, top - 16, KNOWLEDGE_POINTS[c], { 'text-anchor': 'middle', fill: '#1B2430', 'font-size': 12.5, 'font-weight': 600 }));
  }
  for (let r = 0; r < rows; r++) {
    svg.appendChild(txt(left - 10, top + (r + 0.5) * ch + 4, CLASSES[r], { 'text-anchor': 'end', fill: '#1B2430', 'font-size': 12.5, 'font-weight': 600 }));
  }

  for (const c of cells) {
    const r = CLASSES.indexOf(c.class_name); const col = KNOWLEDGE_POINTS.indexOf(c.knowledge_point);
    if (r < 0 || col < 0) continue;
    const x = left + col * cw + 2; const y = top + r * ch + 2;
    const w = cw - 4; const h = ch - 4;
    const fill = colorFor(c.mean);
    const dark = c.mean != null && span > 0 ? (c.mean - lo) / span > 0.52 : false;
    const tip = `${c.class_name} · ${c.knowledge_point}：均分 ${fmt1(c.mean)}（${c.count} 行有效）`;
    const g = el('g', {
      class: 'heat-cell', 'data-class': c.class_name, 'data-kp': c.knowledge_point,
      'data-mean': c.mean == null ? '' : c.mean, 'data-count': c.count,
    });
    g.appendChild(el('rect', {
      x, y, width: w, height: h, rx: 5, fill, stroke: '#FFFFFF', 'stroke-width': 1.5,
      tabindex: 0, 'data-tip': tip, 'aria-label': tip,
    }));
    g.appendChild(txt(x + w / 2, y + h / 2 + 1, fmt1(c.mean), {
      'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: dark ? '#FFFFFF' : INK, class: 'heat-value',
    }));
    g.appendChild(txt(x + w / 2, y + h / 2 + 17, c.count ? `${c.count} 行` : '无数据', {
      'text-anchor': 'middle', 'font-size': 10.5, fill: dark ? '#E5EEF8' : '#4B5563',
    }));
    g.appendChild(el('title', null, tip));
    svg.appendChild(g);
  }

  // 图例：低 → 高
  const lx = W - right - 190; const ly = H - 16;
  svg.appendChild(txt(lx - 8, ly + 8, '色阶：', { 'text-anchor': 'end', 'font-size': 11 }));
  for (let i = 0; i < 5; i++) {
    svg.appendChild(el('rect', { x: lx + i * 34, y: ly - 2, width: 30, height: 12, rx: 2, fill: heatColor(i / 4), stroke: GRID, 'stroke-width': 0.5 }));
  }
  svg.appendChild(txt(lx + 174, ly + 8, `${fmt1(lo)}–${fmt1(hi)} 分`, { 'font-size': 11 }));
  return clearAndAppend(container, svg);
}
