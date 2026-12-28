# 03_验收材料 —— 验收 rubric + 可执行验收器

本目录是题包的第 ④ 部分「验收 rubric」，同时附带可直接运行的自动化验收器与证据数据。

## 内容

| 路径 | 说明 |
|---|---|
| `rubric.md` | 29 条「是/否」判定：视觉 V1–V6、功能 F1–F12、定量 Q1–Q6，另映射平台 AC1–AC5 |
| `mapping.csv` | R1–R30 每条需求 → rubric 条目 / 验证脚本 / 证据文件 的逐条对照 |
| `verify/` | 自动化验收脚本与报告（见 `verify/README.md`） |
| `data/board-snapshot.json` | 2026-12-28 抓取的 100 条公开单快照（用于 AC5 去重对比） |
| `data/board-comparison.csv` | 本单 vs 同场景 10932（中等）/ 10950（困难）的差异对照 |
| `package.json` / `package-lock.json` | 仅验收期 devDependencies：`playwright`（无运行时依赖） |

## 一键复验

```bash
cd 03_验收材料
npm ci
npx playwright install chromium
node verify/run-all.mjs
```

环境：Node ≥ 20（本机 v24.9.0，Windows 11）；脚本自起本地静态服务器（随机空闲端口）与 headless Chromium，
不依赖外网、不依赖预装端口。总耗时约 2–3 分钟（其中 export 约 2 分钟，e2e 约 2 分钟）。

## 结果文件

- `verify/report.json`：8 步总报告（每步 PASS/FAIL、耗时、原始输出尾行、子报告 ok）
- 子报告：`metrics_report.json`、`report_unit.json`、`e2e_report.json`、`visual_report.json`、
  `export_report.json`、`mapping_report.json`、`uniqueness_report.json`、`hashes_report.json`
- 截图：`verify/screenshots/shot_01..06_*.png`；视觉基线：`verify/golden/g1..g6_*.png`
- 导出回读物：`verify/output/exported_all.csv`、`exported_c3fex.csv`、`exported_view_1440x900.png`、`png_meta.json`

## 判定口径（摘要）

- 全部 rubric 条目只有「是 / 否」两种结果；每条均给出判定方法、证据与 R 编号映射。
- 统计口径：有效成绩 1080 条（1090 行原始数据注入 10 行非法）；缺考 36 条（6 人 × 6 场，缺考不计平均分、计入人数分母）；
  及格线 90、优秀线 120（以满分 150 为基准）；预警 = 个人均分 < 全体个人均分 − 1.5×样本标准差（σ≈17.2559，阈值≈92.3153，13 人）。
- 所有数字由 `run-all.mjs` 在干净环境实际重算/实际重跑得出，报告中无手填数值。
