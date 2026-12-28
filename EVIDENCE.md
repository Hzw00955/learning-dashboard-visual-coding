# EVIDENCE —— 实际运行证据（2026-12-28）

环境：Windows 11（10.0.26200）、Node.js v24.9.0、Playwright 1.56.1 headless Chromium（`npx playwright install chromium` 已安装于本机缓存）。
一键命令（在 `03_验收材料/` 下）：`npm ci && npx playwright install chromium && node verify/run-all.mjs`

## 总览（`verify/run-all.mjs`，完整运行实测）

| 步骤 | 结果 | 耗时 | 原始输出（节选） | 报告文件 |
|---|---|---|---|---|
| metrics | PASS 7/7 | 398 ms | `metrics.mjs — PASS  7/7`；清洗台账 1090→有效 1080/非法 10/缺考 36；六组合重算一致 | `verify/metrics_report.json` |
| unit | PASS 16/16 | 527 ms | `unit.test.mjs — 16 passed, 0 failed` | `verify/report_unit.json` |
| e2e | PASS 12/12 | 9.1 s | `e2e.spec.mjs — 12/12 passed, 0 failed` | `verify/e2e_report.json` |
| visual-diff | PASS 6/6 | 7.5 s | `visual-diff.mjs — PASS  scenes=6 worst=0.0000%` | `verify/visual_report.json` |
| export | PASS | 4.2 s | `export.mjs — PASS` | `verify/export_report.json` |
| mapping | PASS | 0.27 s | `mapping rows=30, rubric items=24, checks=248, failed=0`；`mapping: PASS` | `verify/mapping_report.json` |
| uniqueness | PASS | 0.21 s | 快照 100 条；同名 0；同场景同题型同难度 expert 0；`uniqueness: PASS` | `verify/uniqueness_report.json` |
| check-hashes | PASS | 0.3 s | `material rows=… · checked=… · bytes=…`；`hashes: PASS` | `verify/hashes_report.json` |

最终一次完整运行的汇总见 `03_验收材料/verify/report.json`（`pass: true`）。

## 关键断言（实际输出摘录）

### metrics（`node verify/metrics.mjs`）
```
ok  清洗台账：原始 1090 行 → 有效 1080 / 非法 10 / 缺考 36
ok  列序/词表：12 列固定顺序，班级 3 × 性别 2 × 考试 6 × 知识点 6
ok  6 个筛选组合重算 = expected_metrics.json（记录数/人数/均分/中位数/标准差/比率/环比/展示串）
ok  全量口径数值：179 人 / 1044 有效 / 均分 118.2 / 及格 92.7% / 优秀 51.9% / 环比 +3.5
ok  图表聚合：直方图总和=1044；雷达 3 维；热力 18 格；等级分布合计=1044（有效成绩）
ok  洞察口径：进步/退步各 5 人（≥2 场有效，并列按学号）；预警 13 人（个人均分 < 全体个人均分均值−1.5×样本σ，阈值 92.3）
ok  期望文件与数据模块同源：expected_metrics.json 的 parse_stats/seed 可追溯
metrics.mjs — PASS  7/7
```

### e2e（`node verify/e2e.spec.mjs`，12 用例全过；T1–T5 见 verify/e2e_report.json）
```
ok  T6 清空筛选恢复默认（复选框/排序/搜索/分页）
ok  T7 明细表搜索、排序、缺考置底、翻页
ok  T8 直方图分箱可调（5 / 15 箱）且总和不变
ok  T9 图表 tooltip：键盘 focus 可触发、Escape 关闭、hover 触发
ok  T10 导出：全量 CSV（BOM/列序/1080 行/回读）、四维筛选 CSV、1440×900 PNG
ok  T11 响应式：1440 与 375×812 无页面横向滚动，表格内部横滚
ok  T12 全程无 console/page 报错；参考成品零外部链接
e2e.spec.mjs — 12/12 passed, 0 failed
```
截图：`verify/screenshots/shot_01_default.png`、`shot_02_filter_c3fex.png`、`shot_03_empty.png`、`shot_04_sort_score_desc.png`、`shot_05_mobile_375.png`、`shot_06_png_export.png`。

### visual-diff（自建基线，6 场景差异像素 0）
```
ok   g1_default_1440x900  diff=0.0000%  (0/1296000 px, maxDelta 0)
ok   g2_filter_c3fex_1440x900  diff=0.0000%  (0/1296000 px, maxDelta 0)
ok   g3_empty_1440x900  diff=0.0000%  (0/1296000 px, maxDelta 0)
ok   g4_sort_score_desc_1440x900  diff=0.0000%  (0/1296000 px, maxDelta 0)
ok   g5_tooltip_focus_1440x900  diff=0.0000%  (0/1296000 px, maxDelta 0)
ok   g6_mobile_375x812  diff=0.0000%  (0/304500 px, maxDelta 0)
visual-diff.mjs — PASS  scenes=6 worst=0.0000%
```

### export（回读真实导出文件）
```
export.mjs — PASS
CSV 全量: 暮课_学情看板_筛选结果_20261228-184401.csv 82734 bytes, 1081 lines
CSV 筛选: 暮课_学情看板_筛选结果_20261228-184402.csv 12 lines
PNG: 暮课_学情看板_1440x900_20261228-184402.png 1440x900, 180233 bytes, nonBg=80.6%
```
回读物：`verify/output/exported_all.csv`、`exported_c3fex.csv`、`exported_view_1440x900.png`、`png_meta.json`。

### uniqueness（快照对比，离线）
```
OK   看板快照条目 ≥ 100（实际 100，fetched_at=2026-12-28T10:39:52.061Z）
OK   快照条目字段完整（id/title）
OK   无同名题：快照中「暮课 · 学情看板」出现次数 0
OK   快照中「教育成绩 · 数据看板 · 专家」同指纹单数量 = 0（应为 0）
OK   同场景同题型的已有单难度均非 expert（仅中等/困难）
same scene+type (non-expert): 10932(medium), 10950(hard)
uniqueness: PASS
```
快照来源：公开接口 `https://clawhunt.store/api/problems/?skip=0&limit=100&status=biddable&sort=featured`（`verify/uniqueness.mjs --live` 可重抓）。

### 逐条需求追溯（mapping）
- `03_验收材料/mapping.csv`：R1–R30 每条 → rubric 条目（V/F/Q/AC）+ 验证脚本 + 证据文件。
- `node verify/mapping.mjs` → `mapping rows=30, rubric items=24, checks=248, failed=0`，`mapping: PASS`。

### 素材哈希（check-hashes）
- `node verify/check-hashes.mjs` 按 `素材清单.csv` 复核全部文件的 SHA-256 与字节数（`verify/hashes_report.json`，`pass: true`）。
- 复核口径文件：`素材清单.sha256`（`sha256sum -c` 兼容格式）。

## 复现提示
- `metrics.mjs`、`unit.test.mjs`、`mapping.mjs`、`uniqueness.mjs`、`check-hashes.mjs` 纯 Node、离线；
- `e2e.spec.mjs`、`visual-diff.mjs`、`export.mjs` 需要 Playwright Chromium（仅首次 `npm ci && npx playwright install chromium` 需要网络下载依赖）；
- 所有脚本自起随机空闲端口的本地静态服务器，不依赖固定端口或外网；参考成品零运行时依赖、零外部链接（e2e T12 断言）。
- 时间：`verify/report.json` 的 `generated_at` 为本机最后一次 `run-all.mjs` 的时间；`EVIDENCE.md` 中表格耗时为 2026-12-28 18:44 的一次完整实测记录。
