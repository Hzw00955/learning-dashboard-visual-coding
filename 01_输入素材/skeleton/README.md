# 起始工程（skeleton）· 暮课 · 学情看板

> 这是给受测者/学员的**空壳**：页面骨架、数据副本、口径说明都在，统计与渲染逻辑留空。
> 参考成品在 `../../02_参考成品/`，验收口径见 `../../00_需求.md` 与 `../../03_验收材料/rubric.md`。

## 怎么跑

```powershell
cd 01_输入素材\skeleton
python -m http.server 4180
# 浏览器打开 http://127.0.0.1:4180/
```

零依赖；数据已在 `data/students_scores.js`（`window.__SCORES_CSV`，与 `../data/students_scores.csv` 内容一致）。

## 你需要完成

1. `src/stats.js`：补齐 `TODO` 的统计函数（口径见 `../docs/数据字典与统计口径.md`，期望值见 `../data/expected_metrics.json`）。
2. `src/app.js`：完成清洗、四维筛选、KPI、6 张 SVG 图表（直方图/箱线/趋势/雷达/热力/等级堆叠）、洞察、明细表分页/搜索/排序、tooltip、CSV/PNG 导出、空态与响应式。
3. 遵循 `../design/tokens.json`、`../storyboard/storyboard.md`、`../wireframes/`。
4. 自检：对照 `rubric.md` 的 V/F/Q 每一条，把「是/否」判定跑通。

## 文件

```
skeleton/
├─ index.html            页面空壳（区块与 id 已给出，可直接沿用）
├─ styles.css            最小占位样式（完整视觉请按 tokens 实现）
├─ src/app.js            TODO 空壳
├─ src/stats.js          统计函数签名 + TODO（口径与参考实现同名）
└─ data/students_scores.js  window.__SCORES_CSV = "csv 原文"
```
