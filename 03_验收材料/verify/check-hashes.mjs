// @ts-check
/* check-hashes.mjs —— 复核 素材清单.csv 的 SHA-256 与字节数
 * 用法：node verify/check-hashes.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = path.join(HERE, '..', '..');
const CSV = path.join(PKG, '素材清单.csv');
const REPORT = path.join(HERE, 'hashes_report.json');

function parseCsv(src0) {
  const src = src0.replace(/^\uFEFF/, '');
  const rows = []; let row = [], cur = '', inQ = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') { if (src[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); cur = ''; if (row.some((x) => x.trim() !== '')) rows.push(row); row = []; }
    else if (ch !== '\r') cur += ch;
  }
  if (cur.length || row.length) { row.push(cur); if (row.some((x) => x.trim() !== '')) rows.push(row); }
  return rows;
}
const table = parseCsv(fs.readFileSync(CSV, 'utf8'));
const header = table[0];
const iPath = header.indexOf('path'), iBytes = header.indexOf('bytes'), iSha = header.indexOf('sha256');
const problems = [];
let checked = 0, totalBytes = 0;
if (iPath < 0 || iBytes < 0 || iSha < 0) throw new Error('素材清单.csv 缺少 path/bytes/sha256 列');
for (let n = 1; n < table.length; n++) {
  const cols = table[n];
  const rel = cols[iPath]; const bytes = Number(cols[iBytes]); const sha = cols[iSha];
  const full = path.join(PKG, rel);
  if (!fs.existsSync(full)) { problems.push({ line: n + 1, rel, problem: 'missing' }); continue; }
  const buf = fs.readFileSync(full);
  const got = crypto.createHash('sha256').update(buf).digest('hex');
  checked++;
  if (buf.length !== bytes) problems.push({ line: n + 1, rel, problem: `bytes ${buf.length} != ${bytes}` });
  if (got !== sha) problems.push({ line: n + 1, rel, problem: `sha256 ${got.slice(0, 12)}… != ${String(sha).slice(0, 12)}…` });
  totalBytes += buf.length;
}
const report = { generated_at: new Date().toISOString(), manifest_rows: table.length - 1, checked, total_bytes: totalBytes, problems, pass: problems.length === 0 };
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
console.log(`material rows: ${table.length - 1} · checked: ${checked} · bytes: ${totalBytes}`);
for (const p of problems) console.log('FAIL', p.rel, p.problem);
console.log(report.pass ? 'hashes: PASS' : 'hashes: FAIL');
process.exit(report.pass ? 0 : 1);
