// @ts-check
/* run-all.mjs —— 一键顺序执行全部验收脚本，汇总为 verify/report.json
 * 用法：node verify/run-all.mjs
 * 顺序：metrics（统计口径）→ unit（纯函数单测）→ e2e（浏览器交互）→ visual-diff（六金图）→
 *       export（导出回读）→ mapping（R1–R30→rubric→脚本→证据）→ uniqueness（去重/唯一性）→ check-hashes（素材哈希）
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPORT = path.join(HERE, 'report.json');
const STEPS = [
  { name: 'metrics', script: 'metrics.mjs', report: 'metrics_report.json', pass: /metrics\.mjs — PASS/ },
  { name: 'unit', script: 'unit.test.mjs', report: 'report_unit.json', pass: /unit\.test\.mjs — \d+ passed, 0 failed/ },
  { name: 'e2e', script: 'e2e.spec.mjs', report: 'e2e_report.json', pass: /e2e\.spec\.mjs — 12\/12 passed, 0 failed/ },
  { name: 'visual-diff', script: 'visual-diff.mjs', report: 'visual_report.json', pass: /visual-diff\.mjs — PASS/ },
  { name: 'export', script: 'export.mjs', report: 'export_report.json', pass: /export\.mjs — PASS/ },
  { name: 'mapping', script: 'mapping.mjs', report: 'mapping_report.json', pass: /mapping: PASS/ },
  { name: 'uniqueness', script: 'uniqueness.mjs', report: 'uniqueness_report.json', pass: /uniqueness: PASS/ },
  { name: 'check-hashes', script: 'check-hashes.mjs', report: 'hashes_report.json', pass: /hashes: PASS/ },
];
const items = [];
const t0 = Date.now();
for (const st of STEPS) {
  const s0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(HERE, st.script)], { cwd: path.join(HERE, '..'), encoding: 'utf8', timeout: 15 * 60 * 1000, env: { ...process.env, NO_COLOR: '1' } });
  const out = `${r.stdout || ''}${r.stderr || ''}`.trim();
  const ms = Date.now() - s0;
  const lines = out.split(/\r?\n/).filter(Boolean);
  const last = lines.slice(-8);
  let reportOk = null;
  if (fs.existsSync(path.join(HERE, st.report))) {
    try { const j = JSON.parse(fs.readFileSync(path.join(HERE, st.report), 'utf8')); reportOk = j.pass ?? j.ok ?? null; } catch { /* ignore */ }
  }
  items.push({ name: st.name, script: `verify/${st.script}`, ok: r.status === 0 && st.pass.test(out) && reportOk !== false, exit: r.status, ms, report: `verify/${st.report}`, report_ok: reportOk, tail: last });
  console.log(`[${items[items.length - 1].ok ? 'PASS' : 'FAIL'}] ${st.name} ${ms}ms exit=${r.status}`);
  console.log(last.join('\n'));
}
const total = Date.now() - t0;
const report = {
  generated_at: new Date().toISOString(), total_ms: total,
  env: { node: process.version, platform: `${os.platform()} ${os.release()} ${os.arch()}`, cpus: os.cpus().length },
  pass: items.every((i) => i.ok), items,
  note: '本文件为本机一次完整运行的实际汇总；每个步骤的原始输出尾行与对应 *_report.json 均在 verify/ 下。验收环境需要 Node ≥ 20 与 Playwright Chromium（npm ci && npx playwright install chromium，仅 e2e/visual/export 需要）。',
};
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
console.log(`\nALL: ${report.pass ? 'PASS' : 'FAIL'} — ${items.filter((i) => i.ok).length}/${items.length} steps, ${(total / 1000).toFixed(1)}s`);
process.exit(report.pass ? 0 : 1);
