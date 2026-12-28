// @ts-check
/* mapping.mjs —— R1–R30 → rubric（V/F/Q/AC）→ 验证脚本 → 证据文件 的完整性断言
 * 用法：node verify/mapping.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ACCEPT = path.join(HERE, '..');
const PKG = path.join(ACCEPT, '..');
const REPORT = path.join(HERE, 'mapping_report.json');

function parseCsv(text) {
  const rows = [];
  let row = [], cur = '', inQ = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') { if (src[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); cur = ''; if (row.some((x) => x.trim())) rows.push(row); row = []; }
    else if (ch !== '\r') cur += ch;
  }
  if (cur.length || row.length) { row.push(cur); if (row.some((x) => x.trim())) rows.push(row); }
  return rows;
}

const problems = [];
const add = (ok, msg) => problems.push({ ok: Boolean(ok), msg });

const rows = parseCsv(fs.readFileSync(path.join(ACCEPT, 'mapping.csv'), 'utf8'));
const header = rows[0];
add(JSON.stringify(header) === JSON.stringify(['requirement_id', 'requirement', 'rubric', 'verify', 'evidence']), `mapping.csv 表头正确（${header.join(',')}）`);
const data = rows.slice(1).map((r) => ({ id: r[0], requirement: r[1], rubric: r[2], verify: r[3], evidence: r[4] }));
const ids = data.map((d) => d.id);
const expectedIds = Array.from({ length: 30 }, (_, i) => `R${i + 1}`);
add(JSON.stringify(ids) === JSON.stringify(expectedIds), `mapping.csv 覆盖 R1–R30 且无缺漏/重复（实际 ${ids.length} 行：${ids[0]}…${ids[ids.length - 1]}）`);
add(data.every((d) => d.requirement && d.rubric && d.verify && d.evidence), 'R1–R30 每行 requirement / rubric / verify / evidence 均非空');

// rubric.md 覆盖
const rubricMd = fs.readFileSync(path.join(ACCEPT, 'rubric.md'), 'utf8');
const rubricHead = [];
for (let i = 1; i <= 6; i++) rubricHead.push(`V${i}`);
for (let i = 1; i <= 12; i++) rubricHead.push(`F${i}`);
for (let i = 1; i <= 6; i++) rubricHead.push(`Q${i}`);
for (const h of [...rubricHead, 'AC1', 'AC2', 'AC3', 'AC4', 'AC5']) add(new RegExp(`\\b${h}\\b`).test(rubricMd), `rubric.md 含条目 ${h}`);
add(/是\s*\/\s*否|\|\s*是 \/ 否\s*\|/.test(rubricMd), 'rubric.md 所有条目均为「是/否」二元判定');

// 每条 R 的 rubric 引用合法
const rubricTokens = new Set();
for (const d of data) {
  const tokens = (d.rubric.match(/\b(?:V\d+|F\d+|Q\d+|AC\d+)\b/g) || []);
  add(tokens.length > 0, `${d.id} 至少引用 1 条 rubric（${d.rubric}）`);
  for (const t of tokens) { rubricTokens.add(t); add([...rubricHead, 'AC1', 'AC2', 'AC3', 'AC4', 'AC5'].includes(t), `${d.id} 引用的 rubric 条目 ${t} 存在`); }
}

// 每条 R 的 verify 脚本存在
const verifyFiles = new Set(fs.readdirSync(HERE).filter((f) => f.endsWith('.mjs')));
for (const d of data) {
  for (const part of d.verify.split(';').map((s) => s.trim()).filter(Boolean)) {
    const scripts = part.match(/[A-Za-z0-9._-]+\.mjs/g) || [];
    add(scripts.length > 0, `${d.id} verify 写法可解析（${part}）`);
    for (const s of scripts) add(verifyFiles.has(s), `${d.id} 验证脚本 ${s} 存在`);
  }
}

// 每条 R 的 evidence 文件存在
const roots = [PKG, ACCEPT, HERE];
const existsAny = (rel) => roots.some((r) => { try { return fs.existsSync(path.join(r, rel)); } catch { return false; } });
for (const d of data) {
  for (const raw of d.evidence.split(';').map((s) => s.trim()).filter(Boolean)) {
    const p = raw.replace(/^\.\//, '');
    add(existsAny(p) || existsAny(p.replace(/\//g, path.sep)), `${d.id} 证据 ${p} 存在`);
  }
}

const report = {
  generated_at: new Date().toISOString(), mapping_rows: data.length, rubric_items: rubricHead.length,
  rubric_referenced: [...rubricTokens].sort(), checks: problems, pass: problems.every((p) => p.ok),
};
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
for (const c of problems.filter((p) => !p.ok)) console.log('FAIL', c.msg);
console.log(`mapping rows=${data.length}, rubric items=${rubricHead.length}, checks=${problems.length}, failed=${problems.filter((p) => !p.ok).length}`);
console.log(report.pass ? 'mapping: PASS' : 'mapping: FAIL');
process.exit(report.pass ? 0 : 1);
