/* 各班等级分布堆叠条（A ≥135 / B 120–134 / C 90–119 / D <90），颜色 + 字母双编码（色弱友好） */
import { el, svgRoot, txt, PALETTE, clearAndAppend } from './chart-helpers.js';
import { gradeDistribution, fmtPct, GENDERS } from '../stats.js';

const GRADE_COLORS = { A: PALETTE.blue, B: PALETTE.green, C: PALETTE.orange, D: PALETTE.vermillion };
const GRADE_INK = { A: '#FFFFFF', B: '#10231C', C: '#2B1D00', D: '#FFFFFF' };

export function renderStackbar(container, rows) {
  const W = 580; const H = 250;
  const left = 100; const right = 110; const top = 42;
  const barW = W - left - right; const barH = 34; const gap = 26;
  const svg = svgRoot(W, H, '各班等级分布堆叠条：A、B、C、D 四个等级的人数与占比', { 'data-chart': 'grade-stack' });
  const dist = gradeDistribution(rows);

  // 图例
  ['A', 'B', 'C', 'D'].forEach((g, i) => {
    const gx = left + i * 84;
    svg.appendChild(el('rect', { x: gx, y: 12, width: 14, height: 14, rx: 3, fill: GRADE_COLORS[g] }));
    svg.appendChild(txt(gx + 19, 24, `${g} 等${g === 'A' ? '（≥135）' : g === 'B' ? '（120–134）' : g === 'C' ? '（90–119）' : '（<90）'}`, { 'font-size': 11, fill: '#1B2430' }));
  });

  dist.forEach((d, i) => {
    const y = top + i * (barH + gap);
    const g = el('g', { class: 'grade-row', 'data-class': d.class_name, 'data-total': d.total });
    g.appendChild(txt(left - 10, y + barH / 2 + 5, d.class_name, { 'text-anchor': 'end', fill: '#1B2430', 'font-size': 12.5, 'font-weight': 600 }));
    if (!d.total) {
      g.appendChild(txt(left, y + barH / 2 + 5, '无有效成绩', { 'font-size': 12 }));
      g.appendChild(txt(W - right + 8, y + barH / 2 + 5, '—', { 'font-size': 12 }));
      svg.appendChild(g);
      return;
    }
    let x = left;
    for (const grade of ['A', 'B', 'C', 'D']) {
      const count = d.counts[grade];
      const w = (count / d.total) * barW;
      if (w <= 0) continue;
      const tip = `${d.class_name} · ${grade} 等：${count} 人（${fmtPct(d.pct[grade])}）`;
      g.appendChild(el('rect', {
        x, y, width: w, height: barH, fill: GRADE_COLORS[grade], stroke: '#FFFFFF', 'stroke-width': 1,
        tabindex: 0, 'data-tip': tip, 'aria-label': tip, 'data-grade': grade, 'data-count': count,
        'data-pct': d.pct[grade], class: 'grade-seg',
      }));
      if (w >= 26) {
        g.appendChild(el('text', {
          x: x + w / 2, y: y + barH / 2 + 5, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700,
          fill: GRADE_INK[grade], class: 'grade-seg-label',
        }, `${grade} ${count}`));
      }
      g.appendChild(el('title', null, tip));
      x += w;
    }
    g.appendChild(txt(x + 8, y + barH / 2 + 5, `共 ${d.total}`, { 'font-size': 11.5, fill: '#1B2430' }));
    svg.appendChild(g);
  });
  return clearAndAppend(container, svg);
}
