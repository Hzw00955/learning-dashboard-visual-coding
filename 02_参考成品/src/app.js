/* 暮课 · 学情看板 —— 应用入口：状态、筛选联动、表格、洞察、导出（零依赖 ES Modules） */
import { cleanRows, rowsToCsv } from './data.js';
import {
  CLASSES, GENDERS, EXAM_NAMES, EXAM_SEQS, KNOWLEDGE_POINTS, EXPORT_COLUMNS,
  computeMetrics, filterRows, movers, sigmaWarnings, heatmapCells, gradeOf, fmt1, fmtPct, fmtDelta,
} from './stats.js';
import { renderHistogram } from './charts/histogram.js';
import { renderBoxplot } from './charts/boxplot.js';
import { renderTrend } from './charts/line.js';
import { renderRadar } from './charts/radar.js';
import { renderHeatmap } from './charts/heatmap.js';
import { renderStackbar } from './charts/stackbar.js';
import { emptyState } from './charts/chart-helpers.js';

const $ = (sel) => document.querySelector(sel);
const parsed = cleanRows(window.__SCORES_CSV || '');
const state = {
  class: [], gender: [], exam: [], kp: [],
  histBins: 10, sort: 'student_id:asc', search: '', page: 1, pageSize: 20,
};
const GROUP_LABEL = { class: '班级', gender: '性别', exam: '考试', kp: '知识点' };

/* ---------- 数据视图 ---------- */
function getFiltered() {
  return filterRows(parsed.rows, { class: state.class, gender: state.gender, exam: state.exam, kp: state.kp });
}

function cmpStr(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function cmpTie(a, b) {
  return cmpStr(a.student_id, b.student_id) || (a.exam_seq - b.exam_seq) || cmpStr(a.knowledge_point, b.knowledge_point);
}
function sortRows(rows, spec) {
  const [key, dir] = String(spec).split(':');
  const sign = dir === 'desc' ? -1 : 1;
  const out = rows.slice();
  if (key === 'student_id') {
    out.sort((a, b) => sign * cmpStr(a.student_id, b.student_id) || (a.exam_seq - b.exam_seq) || cmpStr(a.knowledge_point, b.knowledge_point));
  } else if (key === 'score') {
    out.sort((a, b) => {
      const an = a.score == null ? 1 : 0; const bn = b.score == null ? 1 : 0;
      if (an !== bn) return an - bn; // 缺考（null）始终排最后
      if (an) return cmpTie(a, b);
      if (a.score !== b.score) return sign * (a.score - b.score);
      return cmpTie(a, b);
    });
  } else if (key === 'name') {
    out.sort((a, b) => sign * cmpStr(a.name, b.name) || cmpTie(a, b));
  }
  return out;
}

function getTableRows() {
  const q = state.search.trim().toLowerCase();
  let rows = getFiltered();
  if (q) rows = rows.filter((r) => r.name.toLowerCase().includes(q) || r.student_id.toLowerCase().includes(q));
  return sortRows(rows, state.sort);
}

/* ---------- 渲染 ---------- */
function activeFilterText() {
  const bits = [];
  for (const g of ['class', 'gender', 'exam', 'kp']) {
    if (state[g].length) bits.push(`${GROUP_LABEL[g]}：${state[g].join('、')}`);
  }
  return bits.length ? bits.join('；') : '全部';
}

function setText(id, text) {
  const node = document.getElementById(id);
  if (node) node.textContent = text;
}

function renderKpis(m) {
  setText('kpi-students', String(m.students));
  setText('kpi-students-note', `${m.scored} 条有效成绩${m.absent ? ` · 缺考 ${m.absent} 条` : ''}`);
  setText('kpi-mean', fmt1(m.mean));
  setText('kpi-mean-note', `中位数 ${fmt1(m.median)} · 标准差 ${m.scored >= 2 ? fmt1(m.std) : '—'}`);
  setText('kpi-pass', fmtPct(m.passRate));
  setText('kpi-pass-note', `${m.passCount} / ${m.scored} 人 ≥ 90 分`);
  setText('kpi-excellent', fmtPct(m.excellentRate));
  setText('kpi-excellent-note', `${m.excellentCount} / ${m.scored} 人 ≥ 120 分`);
  setText('kpi-delta', fmtDelta(m.delta));
  setText('kpi-delta-note', m.delta == null
    ? (m.scored ? '有效场次不足 2 个，无法环比' : '—')
    : `${m.lastExam.exam_name} 较 ${m.prevExam.exam_name}`);
}

function li(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text != null) n.textContent = text;
  return n;
}

function renderInsights(filtered) {
  const mv = movers(filtered, 5);
  const fillList = (id, list, kind) => {
    const ol = document.getElementById(id);
    ol.replaceChildren();
    if (!list.length) {
      const node = li('li', 'empty-item', kind === 'progress' ? '— 当前筛选下没有连续 ≥2 场有效成绩的学生' : '— 当前筛选下没有可排名的学生');
      ol.appendChild(node);
      return;
    }
    for (const it of list) {
      const node = li('li', `insight-item ${kind}`);
      node.dataset.studentId = it.student_id;
      node.dataset.delta = String(it.delta);
      const name = li('span', 'ins-name', `${it.name}（${it.student_id}）`);
      const detail = li('span', 'ins-detail', `${EXAM_NAMES[it.first_exam]} ${fmt1(it.first_score)} → ${EXAM_NAMES[it.last_exam]} ${fmt1(it.last_score)}`);
      const delta = li('span', 'ins-delta', fmtDelta(it.delta));
      node.append(name, detail, delta);
      ol.appendChild(node);
    }
  };
  fillList('insight-progress', mv.progress, 'progress');
  fillList('insight-regress', mv.regress, 'regress');

  const sig = sigmaWarnings(filtered);
  const ol = document.getElementById('insight-sigma');
  ol.replaceChildren();
  if (sig.threshold == null) {
    setText('sigma-meta', sig.overallMean == null ? '当前筛选下无有效成绩，无法计算预警。' : `样本不足或标准差为 0（σ=${fmt1(sig.std)}），无法计算 1.5σ 阈值。`);
  } else {
    setText('sigma-meta', `全体个人均分 ${fmt1(sig.overallMean)} · σ ${fmt1(sig.std)} · 预警阈值 ${fmt1(sig.threshold)} 分 · 低于阈值 ${sig.list.length} 人`);
  }
  if (!sig.list.length) {
    ol.appendChild(li('li', 'empty-item', '— 当前筛选下没有低于阈值的预警学生'));
  } else {
    for (const it of sig.list) {
      const node = li('li', 'insight-item sigma');
      node.dataset.studentId = it.student_id;
      node.dataset.mean = String(it.mean);
      const name = li('span', 'ins-name', `${it.name}（${it.student_id}）`);
      const detail = li('span', 'ins-detail', `${it.class_name} · 个人均分 ${fmt1(it.mean)}（${it.n} 场有效）`);
      const z = li('span', 'ins-delta', `${it.z.toFixed(2)}σ`);
      node.append(name, detail, z);
      ol.appendChild(node);
    }
  }
}

function renderTable() {
  const rows = getTableRows();
  const totalPages = Math.max(1, Math.ceil(rows.length / state.pageSize));
  if (state.page > totalPages) state.page = totalPages;
  if (state.page < 1) state.page = 1;
  const start = (state.page - 1) * state.pageSize;
  const pageRows = rows.slice(start, start + state.pageSize);
  const tbody = $('#detail-tbody');
  tbody.replaceChildren();
  if (!pageRows.length) {
    const tr = li('tr', 'table-empty');
    const td = li('td', null, rows.length ? '本页没有数据' : '没有符合条件的数据，试试调整筛选或搜索词');
    td.colSpan = 12;
    tr.appendChild(td);
    tbody.appendChild(tr);
  } else {
    for (const r of pageRows) {
      const tr = li('tr');
      tr.dataset.studentId = r.student_id;
      tr.dataset.examSeq = String(r.exam_seq);
      tr.dataset.knowledgePoint = r.knowledge_point;
      const absent = r.absent === 1;
      const vals = [
        r.student_id, r.name, r.class_name, r.gender, r.exam_name, r.knowledge_point,
        absent ? '缺考' : String(r.score), absent ? '—' : String(r.concept), absent ? '—' : String(r.logic),
        absent ? '—' : String(r.apply), gradeOf(absent ? null : r.score),
      ];
      vals.forEach((v, i) => {
        const td = li('td', null, v);
        if (i === 6 && absent) td.className = 'cell-absent';
        if (i === 6 && !absent) { td.className = 'cell-score'; td.dataset.score = String(r.score); }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }
  }
  setText('page-info', `第 ${state.page} / ${totalPages} 页 · 共 ${rows.length} 条`);
  $('#page-prev').disabled = state.page <= 1;
  $('#page-next').disabled = state.page >= totalPages;
}

function renderAll() {
  const filtered = getFiltered();
  const m = computeMetrics(filtered);
  setText('filter-summary', `当前筛选：${activeFilterText()}`);
  renderKpis(m);

  const chartIds = ['#hist-chart', '#box-chart', '#line-chart', '#radar-chart', '#heatmap-chart', '#grade-chart'];
  if (m.scored === 0) {
    for (const sel of chartIds) emptyState($(sel), filtered.length ? '当前筛选下均为缺考记录，暂无有效成绩数据' : '暂无成绩数据，试试放宽筛选条件');
  } else {
    const scores = filtered.filter((r) => r.absent !== 1 && Number.isFinite(r.score)).map((r) => r.score);
    renderHistogram($('#hist-chart'), scores, { bins: state.histBins });
    renderBoxplot($('#box-chart'), filtered, CLASSES);
    renderTrend($('#line-chart'), m.trend);
    renderRadar($('#radar-chart'), filtered);
    renderHeatmap($('#heatmap-chart'), heatmapCells(filtered));
    renderStackbar($('#grade-chart'), filtered);
  }
  renderInsights(filtered);
  renderTable();
  document.documentElement.dataset.ready = '1';
  window.__APP_READY = true;
}

/* ---------- 筛选交互 ---------- */
function syncCheckboxState() {
  document.querySelectorAll('#filters input[type="checkbox"][data-group]').forEach((cb) => {
    cb.checked = state[cb.dataset.group].includes(cb.value);
  });
}

function bindFilters() {
  const box = $('#filters');
  box.addEventListener('change', (ev) => {
    const t = ev.target;
    if (!(t instanceof HTMLInputElement) || t.type !== 'checkbox') return;
    const g = t.dataset.group;
    if (!g || !state[g]) return;
    const arr = state[g];
    if (t.checked) { if (!arr.includes(t.value)) arr.push(t.value); }
    else { const i = arr.indexOf(t.value); if (i >= 0) arr.splice(i, 1); }
    state.page = 1;
    renderAll();
  });
  $('#btn-reset').addEventListener('click', () => {
    state.class = []; state.gender = []; state.exam = []; state.kp = [];
    state.search = ''; state.page = 1; state.sort = 'student_id:asc';
    $('#table-search').value = '';
    $('#sort-select').value = 'student_id:asc';
    syncCheckboxState();
    renderAll();
  });
  $('#hist-bins').addEventListener('change', (ev) => {
    state.histBins = Number(ev.target.value) || 10;
    renderAll();
  });
  $('#table-search').addEventListener('input', (ev) => {
    state.search = ev.target.value;
    state.page = 1;
    renderTable();
  });
  $('#sort-select').addEventListener('change', (ev) => {
    state.sort = ev.target.value;
    state.page = 1;
    renderTable();
  });
  $('#page-prev').addEventListener('click', () => { if (state.page > 1) { state.page -= 1; renderTable(); } });
  $('#page-next').addEventListener('click', () => { state.page += 1; renderTable(); });
}

/* ---------- 悬浮提示（hover + 键盘 focus 可达） ---------- */
function bindTooltip() {
  const tip = $('#tooltip');
  let current = null;
  const place = (target) => {
    const r = target.getBoundingClientRect();
    tip.hidden = false;
    const tw = tip.offsetWidth; const th = tip.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2;
    x = Math.max(8, Math.min(window.innerWidth - tw - 8, x));
    let y = r.top - th - 10;
    if (y < 8) y = r.bottom + 10;
    tip.style.left = `${Math.round(x)}px`;
    tip.style.top = `${Math.round(y)}px`;
  };
  const show = (target) => {
    const text = target.getAttribute('data-tip');
    if (!text) return;
    current = target;
    tip.textContent = text;
    place(target);
  };
  const hide = () => { current = null; tip.hidden = true; };
  document.addEventListener('pointerover', (ev) => {
    const t = ev.target instanceof Element ? ev.target.closest('[data-tip]') : null;
    if (t) show(t);
  });
  document.addEventListener('pointerout', (ev) => {
    if (!current) return;
    const to = ev.relatedTarget instanceof Element ? ev.relatedTarget.closest('[data-tip]') : null;
    if (to !== current) hide();
  });
  document.addEventListener('focusin', (ev) => {
    const t = ev.target instanceof Element ? ev.target.closest('[data-tip]') : null;
    if (t) show(t);
  });
  document.addEventListener('focusout', () => { if (current) hide(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') hide(); });
}

/* ---------- 导出 ---------- */
function stamp() {
  const d = new Date();
  const p = (n, l = 2) => String(n).padStart(l, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function exportCsv() {
  const rows = getTableRows();
  const csv = rowsToCsv(rows, { bom: true });
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `暮课_学情看板_筛选结果_${stamp()}.csv`);
}

/** 1440×900 看板摘要 PNG（Canvas 2D 纯代码绘制，不依赖任何第三方库） */
function buildPngCanvas() {
  const W = 1440; const H = 900;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const filtered = getFiltered();
  const m = computeMetrics(filtered);
  const sig = sigmaWarnings(filtered);
  const mv = movers(filtered, 5);
  const FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
  const C = { bg: '#F4F6FA', card: '#FFFFFF', ink: '#1B2430', muted: '#4B5563', line: '#D5DCE7', blue: '#0072B2', orange: '#E69F00', green: '#009E73', vermillion: '#D55E00' };
  const rr = (x, y, w, h, r, fill, stroke) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  };
  const t = (str, x, y, { size = 14, color = C.ink, weight = 400, align = 'left', baseline = 'alphabetic' } = {}) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = baseline;
    ctx.fillText(stringOf(str), x, y);
  };
  const stringOf = (s) => String(s ?? '');
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

  // Header
  rr(32, 24, W - 64, 92, 14, C.card);
  t('暮课 · 学情看板', 56, 72, { size: 36, weight: 700 });
  t('教育成绩 · Visual Coding 数据看板 · 专家题参考成品', 58, 102, { size: 14, color: C.muted });
  t(`筛选：${activeFilterText()}`, W - 56, 70, { size: 15, color: C.ink, weight: 600, align: 'right' });
  t(`导出时间：${new Date().toLocaleString('zh-CN')} · 1440×900 摘要视图`, W - 56, 98, { size: 12, color: C.muted, align: 'right' });

  // KPI row
  const kpi = [
    ['人数（有成绩）', String(m.students), `${m.scored} 条有效成绩`],
    ['平均分', fmt1(m.mean), `中位数 ${fmt1(m.median)} · 标准差 ${m.scored >= 2 ? fmt1(m.std) : '—'}`],
    ['及格率（≥90）', fmtPct(m.passRate), `${m.passCount} / ${m.scored} 人`],
    ['优秀率（≥120）', fmtPct(m.excellentRate), `${m.excellentCount} / ${m.scored} 人`],
    ['环比变化', fmtDelta(m.delta), m.delta == null ? (m.scored ? '有效场次不足 2 个' : '—') : `${m.lastExam.exam_name} 较 ${m.prevExam.exam_name}`],
  ];
  kpi.forEach((k, i) => {
    const x = 32 + i * 277.6; const y = 132; const w = 265.6; const h = 104;
    rr(x, y, w, h, 12, C.card);
    t(k[0], x + 16, y + 28, { size: 13, color: C.muted });
    t(k[1], x + 16, y + 70, { size: 34, weight: 700 });
    t(k[2], x + 16, y + 92, { size: 11.5, color: C.muted });
  });

  if (m.scored === 0) {
    rr(32, 252, W - 64, 500, 14, C.card);
    t(filtered.length ? '当前筛选下均为缺考记录，暂无有效成绩数据' : '暂无成绩数据，试试放宽筛选条件', W / 2, 500, { size: 24, color: C.muted, align: 'center' });
  } else {
    const scores = filtered.filter((r) => r.absent !== 1 && Number.isFinite(r.score)).map((r) => r.score);
    // 趋势卡
    {
      const x = 32; const y = 252; const w = 700; const h = 286;
      rr(x, y, w, h, 14, C.card);
      t('历次考试均分趋势', x + 18, y + 30, { size: 16, weight: 600 });
      const trend = m.trend; const present = trend.filter((e) => e.mean != null);
      const vals = present.map((e) => e.mean);
      let lo = Math.max(0, Math.floor((Math.min(...vals) - 8) / 10) * 10);
      let hi = Math.min(150, Math.ceil((Math.max(...vals) + 8) / 10) * 10);
      if (hi <= lo) hi = Math.min(150, lo + 10);
      const P = { l: x + 50, r: x + w - 24, t: y + 58, b: y + h - 44 };
      for (let i = 0; i <= 4; i++) {
        const yy = P.b - ((P.b - P.t) * i) / 4;
        ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(P.l, yy); ctx.lineTo(P.r, yy); ctx.stroke();
        t(String(Math.round(lo + ((hi - lo) * i) / 4)), P.l - 8, yy + 4, { size: 11, color: C.muted, align: 'right' });
      }
      const sx = (i) => P.l + ((P.r - P.l) * i) / (trend.length - 1);
      const sy = (v) => P.b - ((v - lo) / (hi - lo)) * (P.b - P.t);
      let run = [];
      const flush = () => {
        if (run.length >= 2) {
          ctx.strokeStyle = C.blue; ctx.lineWidth = 2.6; ctx.beginPath();
          run.forEach((p, k) => { if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
          ctx.stroke();
          ctx.fillStyle = 'rgba(0,114,178,0.13)'; ctx.beginPath();
          ctx.moveTo(run[0].x, run[0].y); run.forEach((p) => ctx.lineTo(p.x, p.y));
          ctx.lineTo(run[run.length - 1].x, P.b); ctx.lineTo(run[0].x, P.b); ctx.closePath(); ctx.fill();
        }
        run = [];
      };
      trend.forEach((e, i) => {
        const xx = sx(i);
        if (e.mean != null) {
          const yy = sy(e.mean); run.push({ x: xx, y: yy });
          ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = C.blue; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(xx, yy, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          t(fmt1(e.mean), xx, yy - 10, { size: 11.5, weight: 700, align: 'center' });
        } else {
          flush();
          ctx.strokeStyle = '#B8C0CC'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(xx, P.t); ctx.lineTo(xx, P.b); ctx.stroke(); ctx.setLineDash([]);
          t('未开考', xx, (P.t + P.b) / 2, { size: 10.5, color: C.muted, align: 'center' });
        }
        t(['一考', '期中', '二考', '三考', '期末', '模拟'][i], xx, P.b + 20, { size: 11.5, align: 'center' });
      });
      flush();
    }
    // 雷达卡
    {
      const x = 748; const y = 252; const w = 310; const h = 286;
      rr(x, y, w, h, 14, C.card);
      t('三能力维度', x + 18, y + 30, { size: 16, weight: 600 });
      const dims = [
        ['概念理解', mean(scores.map((_, k) => filtered.filter((r) => r.absent !== 1 && Number.isFinite(r.score))[k].concept))],
        ['逻辑推理', mean(scores.map((_, k) => filtered.filter((r) => r.absent !== 1 && Number.isFinite(r.score))[k].logic))],
        ['综合应用', mean(scores.map((_, k) => filtered.filter((r) => r.absent !== 1 && Number.isFinite(r.score))[k].apply))],
      ];
      const cx = x + w / 2; const cy = y + h / 2 + 12; const R = 86;
      const angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
      [25, 50, 75, 100].forEach((ring) => {
        ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath();
        angles.forEach((a, k) => { const px = cx + Math.cos(a) * R * ring / 100; const py = cy + Math.sin(a) * R * ring / 100; if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
        ctx.closePath(); ctx.stroke();
      });
      const pts = dims.map((d, k) => [cx + Math.cos(angles[k]) * R * ((d[1] ?? 0) / 100), cy + Math.sin(angles[k]) * R * ((d[1] ?? 0) / 100)]);
      ctx.fillStyle = 'rgba(0,114,178,0.22)'; ctx.strokeStyle = C.blue; ctx.lineWidth = 2.2; ctx.beginPath();
      pts.forEach((p, k) => { if (k === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); }); ctx.closePath(); ctx.fill(); ctx.stroke();
      dims.forEach((d, k) => {
        const lx = cx + Math.cos(angles[k]) * (R + 30); const ly = cy + Math.sin(angles[k]) * (R + 30);
        const align = k === 0 ? 'center' : k === 1 ? 'left' : 'right';
        t(`${d[0]} ${fmt1(d[1])}`, lx, ly + 4, { size: 12.5, weight: 600, align });
      });
    }
    // 等级分布卡
    {
      const x = 1074; const y = 252; const w = 334; const h = 286;
      rr(x, y, w, h, 14, C.card);
      t('各班等级分布', x + 18, y + 30, { size: 16, weight: 600 });
      const dist = gradeDistributionSafe(filtered);
      const colors = { A: C.blue, B: C.green, C: C.orange, D: C.vermillion };
      dist.forEach((d, i) => {
        const yy = y + 66 + i * 70;
        t(d.class_name, x + 16, yy + 20, { size: 12.5, weight: 600 });
        let bx = x + 100; const bw = 170; const bh = 26;
        if (!d.total) { t('无有效成绩', bx, yy + 18, { size: 12, color: C.muted }); return; }
        for (const g of ['A', 'B', 'C', 'D']) {
          const wseg = (d.counts[g] / d.total) * bw;
          if (wseg <= 0) continue;
          ctx.fillStyle = colors[g]; ctx.fillRect(bx, yy, wseg, bh);
          if (wseg >= 28) t(`${g} ${d.counts[g]}`, bx + wseg / 2, yy + 18, { size: 11.5, weight: 700, color: g === 'B' || g === 'C' ? '#1B2430' : '#FFFFFF', align: 'center' });
          bx += wseg;
        }
        t(`共 ${d.total}`, x + 100 + bw + 10, yy + 18, { size: 11.5 });
      });
      let lx = x + 16;
      ['A', 'B', 'C', 'D'].forEach((g) => {
        ctx.fillStyle = colors[g]; ctx.fillRect(lx, y + h - 24, 12, 12);
        t(g, lx + 16, y + h - 13, { size: 11.5 }); lx += 40;
      });
    }
    // 直方图卡
    {
      const x = 32; const y = 550; const w = 700; const h = 292;
      rr(x, y, w, h, 14, C.card);
      t('分数分布（10 箱）', x + 18, y + 30, { size: 16, weight: 600 });
      const box = histogramSafe(scores, 10);
      const maxC = Math.max(1, ...box.map((b) => b.count));
      const P = { l: x + 46, r: x + w - 20, t: y + 54, b: y + h - 46 };
      const bw = (P.r - P.l) / box.length;
      box.forEach((b, i) => {
        const bh = (b.count / maxC) * (P.b - P.t);
        ctx.fillStyle = C.blue;
        rr(P.l + i * bw + 2, P.b - bh, bw - 4, bh, Math.min(3, bh / 2), C.blue);
        if (b.count > 0) t(String(b.count), P.l + i * bw + bw / 2, P.b - bh - 5, { size: 10.5, align: 'center' });
      });
      for (let i = 0; i <= box.length; i += 2) {
        const v = i < box.length ? box[i].from : 150;
        t(String(Math.round(v)), P.l + i * bw, P.b + 18, { size: 11, color: C.muted, align: 'center' });
      }
      ctx.strokeStyle = '#4B5563'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(P.l, P.b); ctx.lineTo(P.r, P.b); ctx.stroke();
    }
    // 洞察卡
    {
      const x = 748; const y = 550; const w = 660; const h = 292;
      rr(x, y, w, h, 14, C.card);
      t('自动洞察', x + 18, y + 30, { size: 16, weight: 600 });
      t(`进步 TOP ${mv.progress.length}`, x + 18, y + 60, { size: 13, weight: 600, color: C.green });
      mv.progress.slice(0, 4).forEach((it, i) => {
        t(`${it.name}（${it.student_id}）  ${EXAM_NAMES[it.first_exam]} ${fmt1(it.first_score)} → ${EXAM_NAMES[it.last_exam]} ${fmt1(it.last_score)}  ${fmtDelta(it.delta)}`, x + 18, y + 82 + i * 22, { size: 12 });
      });
      t(`预警名单（低于 ${fmt1(sig.overallMean)} − 1.5σ = ${fmt1(sig.threshold)} 分）共 ${sig.list.length} 人`, x + 18, y + 196, { size: 13, weight: 600, color: C.vermillion });
      sig.list.slice(0, 4).forEach((it, i) => {
        t(`${it.name}（${it.student_id}）  ${it.class_name} · 个人均分 ${fmt1(it.mean)}  ${it.z.toFixed(2)}σ`, x + 18, y + 218 + i * 20, { size: 12 });
      });
    }
  }
  t(`合成数据（种子 10965） · 有效 ${parsed.stats.valid} 条 · 清理非法 ${parsed.stats.invalid} 行 · 缺考 ${parsed.stats.absent} 条 · 零第三方依赖`, 36, H - 18, { size: 12, color: C.muted });
  t('暮课 · 学情看板 · 2026-12-28', W - 36, H - 18, { size: 12, color: C.muted, align: 'right' });
  return canvas;
}

// 本地小工具（避免在绘制函数里多次重复筛选）
function mean(arr) {
  const a = (arr || []).filter((x) => typeof x === 'number' && Number.isFinite(x));
  if (!a.length) return null;
  return a.reduce((s, x) => s + x, 0) / a.length;
}
function histogramSafe(values, bins) {
  const out = Array.from({ length: bins }, (_, i) => ({ from: (150 / bins) * i, to: (150 / bins) * (i + 1), count: 0 }));
  for (const x of values) {
    if (!(x >= 0 && x <= 150)) continue;
    let idx = Math.floor((x / 150) * bins);
    if (idx >= bins) idx = bins - 1;
    out[idx].count++;
  }
  return out;
}
function gradeDistributionSafe(rows) {
  const scored = rows.filter((r) => r.absent !== 1 && Number.isFinite(r.score));
  return CLASSES.map((c) => {
    const rs = scored.filter((r) => r.class_name === c);
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    for (const r of rs) counts[gradeOf(r.score)]++;
    return { class_name: c, total: rs.length, counts };
  });
}

function exportPng() {
  const canvas = buildPngCanvas();
  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, `暮课_学情看板_1440x900_${stamp()}.png`);
  }, 'image/png');
}

/* ---------- 启动 ---------- */
function init() {
  setText('data-status', `有效 ${parsed.stats.valid} 条 · 清理非法 ${parsed.stats.invalid} 行 · 缺考 ${parsed.stats.absent} 条`);
  setText('ledger-note', parsed.columnsOk
    ? `原始 ${parsed.stats.total} 行数据 · 有效 ${parsed.stats.valid} 行 · 非法 ${parsed.stats.invalid} 行（${parsed.errors.slice(0, 3).map((e) => `第 ${e.line} 行：${e.message}`).join('；')}${parsed.errors.length > 3 ? ' 等' : ''}）`
    : '数据表头不符合约定，请检查 CSV。');
  // 构建筛选复选框
  const groups = { class: CLASSES, gender: GENDERS, exam: EXAM_SEQS.map((s) => EXAM_NAMES[s]), kp: KNOWLEDGE_POINTS };
  for (const [g, values] of Object.entries(groups)) {
    const fs = document.querySelector(`#filter-${g === 'kp' ? 'kp' : g} .check-list`);
    if (!fs) continue;
    fs.replaceChildren();
    for (const v of values) {
      const label = li('label', 'check');
      const cb = document.createElement('input');
      cb.type = 'checkbox'; cb.value = v; cb.dataset.group = g;
      cb.id = `f-${g}-${values.indexOf(v)}`;
      label.append(cb, li('span', null, v));
      fs.appendChild(label);
    }
  }
  bindFilters(); bindTooltip();
  $('#btn-export-csv').addEventListener('click', exportCsv);
  $('#btn-export-png').addEventListener('click', exportPng);
  renderAll(); // 同步先渲染一帧
  // 模拟载入进度条完成
  const fill = $('#loading-fill');
  if (fill) fill.style.width = '100%';
  setTimeout(() => { const l = $('#loading'); if (l) l.hidden = true; }, 260);
}

window.__app = {
  state, parsed, getFiltered, getTableRows, sortRows, renderAll, renderTable,
  exportPngDataUrl: () => buildPngCanvas().toDataURL('image/png'),
  exportCsvText: () => rowsToCsv(getTableRows(), { bom: true }),
  columns: EXPORT_COLUMNS,
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
