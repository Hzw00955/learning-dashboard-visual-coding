/* 暮课 · 学情看板 —— CSV 解析与清洗（零依赖，可在浏览器与 Node 中复用）
 * 非法行不进入计算，按行号记录进 errors 列表；缺考行保留（absent=1，分数为空）。
 */
import {
  CLASSES, GENDERS, EXAM_NAMES, KNOWLEDGE_POINTS, EXPORT_COLUMNS,
} from './stats.js';

/** 最小 CSV 行解析：支持双引号与 "" 转义（数据本身不含逗号，仍保持通用） */
export function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
      } else cur += ch;
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ',') {
      out.push(cur); cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

function isNumStr(s) {
  return s !== '' && Number.isFinite(Number(s));
}

/**
 * cleanRows(csvText) → { rows, errors, stats, columnsOk }
 * rows: 有效行（含缺考行）；errors: [{line, message, raw}]
 */
export function cleanRows(csvText) {
  const text = String(csvText ?? '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = text.split('\n');
  const headerLine = lines[0] ?? '';
  const header = parseCsvLine(headerLine).map((s) => s.trim());
  const columnsOk = header.length === EXPORT_COLUMNS.length
    && header.every((h, i) => h === EXPORT_COLUMNS[i]);
  const rows = [];
  const errors = [];
  if (!columnsOk) {
    errors.push({ line: 1, message: `表头不符：期望 ${EXPORT_COLUMNS.join(',')}`, raw: headerLine });
    return { rows, errors, columnsOk, stats: { total: 0, valid: 0, invalid: errors.length, absent: 0 } };
  }
  let total = 0;
  for (let i = 1; i < lines.length; i++) {
    const raw = lines[i];
    if (raw.trim() === '') continue;
    total++;
    const lineNo = i + 1;
    const f = parseCsvLine(raw).map((s) => s.trim());
    const fail = (message) => errors.push({ line: lineNo, message, raw });
    if (f.length !== EXPORT_COLUMNS.length) { fail(`列数 ${f.length}，应为 ${EXPORT_COLUMNS.length}`); continue; }
    const [sid, name, cls, gender, seqStr, examName, kp, scoreStr, cStr, lStr, aStr, absStr] = f;
    if (!sid) { fail('student_id 为空'); continue; }
    if (!/^[A-Za-z0-9_-]+$/.test(sid)) { fail(`student_id 非法：${sid}`); continue; }
    if (!name) { fail('姓名为空'); continue; }
    if (!CLASSES.includes(cls)) { fail(`班级不在名册：${cls}`); continue; }
    if (!GENDERS.includes(gender)) { fail(`性别非法：${gender}`); continue; }
    if (!/^[1-6]$/.test(seqStr)) { fail(`exam_seq 不在 1–6：${seqStr}`); continue; }
    const seq = Number(seqStr);
    if (examName !== EXAM_NAMES[seq]) { fail(`exam_name 与 exam_seq(${seq}) 不一致：${examName}`); continue; }
    if (!KNOWLEDGE_POINTS.includes(kp)) { fail(`知识点不在词表：${kp}`); continue; }
    if (absStr !== '0' && absStr !== '1') { fail(`absent 只能为 0/1：${absStr}`); continue; }
    const absent = Number(absStr);
    if (absent === 1) {
      if ([scoreStr, cStr, lStr, aStr].some((s) => s !== '')) { fail('缺考行不应填写分数或能力值'); continue; }
      rows.push({
        student_id: sid, name, class_name: cls, gender, exam_seq: seq, exam_name: examName, knowledge_point: kp,
        score: null, concept: null, logic: null, apply: null, absent: 1, _line: lineNo,
      });
      continue;
    }
    if (!isNumStr(scoreStr) || !isNumStr(cStr) || !isNumStr(lStr) || !isNumStr(aStr)) { fail('分数或能力值不是数字'); continue; }
    const score = Number(scoreStr);
    const concept = Number(cStr);
    const logic = Number(lStr);
    const apply = Number(aStr);
    if (!Number.isInteger(score) || score < 0 || score > 150) { fail(`score 超出 0–150：${scoreStr}`); continue; }
    if ([concept, logic, apply].some((x) => !Number.isInteger(x) || x < 0 || x > 100)) { fail('能力维度超出 0–100'); continue; }
    rows.push({
      student_id: sid, name, class_name: cls, gender, exam_seq: seq, exam_name: examName, knowledge_point: kp,
      score, concept, logic, apply, absent: 0, _line: lineNo,
    });
  }
  const absentCount = rows.filter((r) => r.absent === 1).length;
  return {
    rows, errors, columnsOk,
    stats: { total, valid: rows.length, invalid: errors.length, absent: absentCount },
  };
}

/** 将一批有效行导出为 CSV（固定列序，可选 UTF-8 BOM）；缺考行分数输出为空串 */
export function rowsToCsv(rows, { bom = true } = {}) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [EXPORT_COLUMNS.join(',')];
  for (const r of rows) {
    lines.push([
      r.student_id, r.name, r.class_name, r.gender, r.exam_seq, r.exam_name, r.knowledge_point,
      r.absent === 1 ? '' : r.score, r.absent === 1 ? '' : r.concept, r.absent === 1 ? '' : r.logic,
      r.absent === 1 ? '' : r.apply, r.absent,
    ].map(esc).join(','));
  }
  return (bom ? '\uFEFF' : '') + lines.join('\n') + '\n';
}
