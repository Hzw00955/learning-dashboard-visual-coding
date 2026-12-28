/* SVG 图表公共工具 —— 零依赖，固定 Okabe-Ito 色板（色弱友好） */
export const SVG_NS = 'http://www.w3.org/2000/svg';
export const PALETTE = {
  blue: '#0072B2', orange: '#E69F00', green: '#009E73', pink: '#CC79A7',
  vermillion: '#D55E00', sky: '#56B4E9', yellow: '#F0E442', black: '#000000',
};
export const INK = '#1B2430';
export const MUTED = '#4B5563';
export const GRID = '#D5DCE7';
export const EXAM_SHORT = ['一考', '期中', '二考', '三考', '期末', '模拟'];

export function el(tag, attrs, ...kids) {
  const node = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null) continue;
      node.setAttribute(k, String(v));
    }
  }
  for (const kid of kids) {
    if (kid == null) continue;
    node.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
  }
  return node;
}

export function svgRoot(w, h, label, extra = {}) {
  const s = el('svg', {
    viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': label,
    preserveAspectRatio: 'xMidYMid meet', class: 'chart-svg', ...extra,
  });
  return s;
}

export function txt(x, y, str, attrs = {}) {
  return el('text', { x, y, fill: MUTED, 'font-size': 12, ...attrs }, String(str));
}

export function niceStep(raw) {
  if (!(raw > 0)) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / pow;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * pow;
}

export function linearTicks(lo, hi, count = 5) {
  if (!(hi > lo)) return [lo];
  const step = niceStep((hi - lo) / Math.max(1, count - 1));
  const start = Math.ceil(lo / step) * step;
  const out = [];
  for (let v = start; v <= hi + step * 1e-9; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

export function clamp01(x) { return Math.max(0, Math.min(1, x)); }

/** 把 0..1 映射为 #EAF2FB → #0B4F8A 的插值色 */
export function heatColor(t) {
  const a = [234, 242, 251];
  const b = [11, 79, 138];
  const c = [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * clamp01(t)));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

export function clearAndAppend(container, svg) {
  container.replaceChildren(svg);
  return svg;
}

/** 空态：图表容器内统一展示 */
export function emptyState(container, message = '暂无成绩数据，试试放宽筛选条件') {
  const div = document.createElement('div');
  div.className = 'chart-empty';
  div.setAttribute('data-chart-empty', '1');
  div.textContent = message;
  container.replaceChildren(div);
  return div;
}
