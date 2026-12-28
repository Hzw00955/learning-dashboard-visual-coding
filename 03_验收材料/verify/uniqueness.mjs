// @ts-check
/* uniqueness.mjs —— AC5「属指定场景与题型，不与其他单重复」断言
 * 用法：node verify/uniqueness.mjs [--live]
 *   --live  重新抓取公开看板快照（status=biddable&sort=featured&limit=100）后临时比对（不改磁盘快照）
 * 默认：读取 data/board-snapshot.json（抓取时间见文件 fetched_at）做离线断言。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', '..');
const DATA = path.join(HERE, '..', 'data');
const SNAP = path.join(DATA, 'board-snapshot.json');
const REPORT = path.join(HERE, 'uniqueness_report.json');
const LIVE = process.argv.includes('--live');

const OURS = {
  title: '暮课 · 学情看板（教育成绩 · Visual Coding 数据看板 · 专家）',
  scene: '教育成绩', type: '数据看板', difficulty: '专家',
  signature: '暮课 · 学情看板｜180 人 × 6 场 × 6 知识点 · 三轮 R1–R30 · 10 行清洗台账 · 四维联动 · 六图 · 三洞察 · 双口径 σ 预警 · CSV/PNG 导出回读',
};

function fingerprintOf(item) {
  const text = `${item.title || ''} ${item.description || ''}`;
  const sceneM = text.match(/本单场景】\s*([^；;\n]+)/) || (item.title || '').match(/数据看板·([^·]+)·/);
  const typeM = text.match(/Visual Coding\s*([^）)\s·]+)/) || (item.title || '').match(/Visual Coding\s*([^·]+?·[^·]+?·)/);
  const diffM = (item.title || '').match(/·(中等|困难|专家)·/) || text.match(/难度[：:]\s*(中等|困难|专家)/);
  const scene = sceneM ? String(sceneM[1]).trim() : (item.title || '').match(/·([^·]+·?[^·]*?)·(?:中等|困难|专家)·/)?.[1] || '';
  const type = (item.title || '').match(/B1 Visual Coding\s*([^·]+)·/)?.[1] || (typeM ? String(typeM[1]).trim() : '');
  return { scene: type === '数据看板' ? scene : scene, type, difficulty: diffM ? diffM[1] : (item.difficulty || '') };
}

async function loadSnapshot() {
  if (!LIVE) return JSON.parse(fs.readFileSync(SNAP, 'utf8'));
  const url = 'https://clawhunt.store/api/problems/?skip=0&limit=100&status=biddable&sort=featured';
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`live fetch ${res.status}`);
  const arr = await res.json();
  return { source: url, fetched_at: new Date().toISOString(), count: arr.length, items: arr };
}

const snap = await loadSnapshot();
const items = snap.items || [];
const problems = [];
const add = (ok, msg) => { problems.push({ ok, msg }); };

add(items.length >= 100, `看板快照条目 ≥ 100（实际 ${items.length}，fetched_at=${snap.fetched_at}）`);
add(items.length > 0 && items.every((p) => p && p.id != null && p.title), '快照条目字段完整（id/title）');

const sameSceneType = items.filter((p) => {
  const fp = fingerprintOf(p);
  return fp.scene === OURS.scene && fp.type === OURS.type;
});
const sameFingerprint = sameSceneType.filter((p) => {
  const fp = fingerprintOf(p);
  return fp.difficulty === OURS.difficulty;
});
const sameTitle = items.filter((p) => (p.title || '').includes('暮课 · 学情看板') || (p.title || '').includes('暮课·学情看板'));
const sameSceneTypeExcluding = sameSceneType.map((p) => ({ id: p.id, title: p.title, difficulty: p.difficulty }));

add(sameTitle.length === 0, `无同名题：快照中「暮课 · 学情看板」出现次数 ${sameTitle.length}`);
add(sameFingerprint.length === 0, `快照中「${OURS.scene} · ${OURS.type} · ${OURS.difficulty}」同指纹单数量 = ${sameFingerprint.length}（应为 0）`);
add(sameSceneTypeExcluding.every((x) => x.difficulty !== 'expert'), '同场景同题型的已有单难度均非 expert（仅中等/困难）');

const report = {
  generated_at: new Date().toISOString(),
  mode: LIVE ? 'live' : 'snapshot',
  snapshot: { source: snap.source, fetched_at: snap.fetched_at, count: items.length },
  ours: OURS,
  same_scene_same_type: sameSceneTypeExcluding,
  exact_fingerprint_matches: sameFingerprint.map((p) => ({ id: p.id, title: p.title })),
  same_title_count: sameTitle.length,
  board_comparison_csv: 'data/board-comparison.csv',
  checks: problems,
  pass: problems.every((p) => p.ok),
};
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
for (const c of problems) console.log(`${c.ok ? 'OK  ' : 'FAIL'} ${c.msg}`);
console.log(`same scene+type (non-expert): ${sameSceneTypeExcluding.map((x) => `${x.id}(${x.difficulty})`).join(', ') || '(none)'}`);
console.log(`report: ${path.relative(ROOT, REPORT)}`);
console.log(report.pass ? 'uniqueness: PASS' : 'uniqueness: FAIL');
process.exit(report.pass ? 0 : 1);
