# 暮课 · 学情看板 —— 设计与实现说明（参考成品）

## 1. 定位

一个**零依赖、零外链、纯静态**的教育成绩数据看板参考成品：打开 `index.html` 即用，用来验收一份「数据看板 · 教育成绩 · 专家」Visual Coding 题包。设计目标不是炫技，而是：**口径可核对、每个数字都可复算、每张图都能讲清一个教学问题**。

## 2. 信息架构

```
顶栏（暮课标识 + 数据状态条）
  ① 筛选卡（班级 / 性别 / 考试场次 / 知识点，多选取交集；清空筛选）
  ② 五张 KPI 卡（人数、平均分、及格率、优秀率、环比变化，各带副注）
  ③ 六张图表（3 列栅格）：
       分数分布直方图（5/10/15 箱）｜分班箱线图｜三能力维度雷达
       历次考试均分趋势（宽卡，含「未开考」缺口）｜班级等级分布堆叠条
       班级 × 知识点 均分热力图（18 格，宽卡）
  ④ 三张洞察卡（进步 TOP5 / 退步 TOP5 / 预警名单）
  ⑤ 成绩明细卡（搜索、排序、每页 20 条、导出视图 PNG、导出 CSV、缺考置底）
页脚（数据合成示例声明）
```

筛选是**全局**的：KPI、六图、洞察、明细表、两种导出全部跟随当前筛选同步更新——这是与「各自为政的小组件看板」最大的区别。

## 3. 数据流

```
原始 CSV（180 人 × 6 场 = 1090 行，含 10 行非法注入）
  └─ parseCSV / cleanRows（输出保留非法行台账：行号 + 原因）
       ├─ 清洗后 1080 行：评分数 = 非缺考且分数/三能力均合法 → 1044；缺考 36
       ├─ filterRows(rows, f)  ← 四维筛选（AND 交集）
       │     └─ 同一份筛选行分发给：computeMetrics / histogram / boxStats / radar /
       │        trendByExam / heatmapCells / gradeDistribution / movers / sigmaWarnings /
       │        明细表 / 导出
       └─ 状态条始终显示「清洗前/后/非法/缺考」的总量（不随筛选变）
```

所有统计函数都是 `src/stats.js` 中的**纯函数**，浏览器与 Node 共用；`verify/metrics.mjs` 直接导入它并与 `expected_metrics.json` 比对，保证「看到的就是算出来的」。

## 4. 视觉与设计决策

| 决策 | 理由 |
|---|---|
| 深蓝 `#0E2A47` 顶栏 + 浅灰蓝 `#F2F5F9` 背景 + 白卡 | 教育场景要安静、可信；深蓝顶栏做视觉锚点，避免花哨 |
| 图表主色 Okabe-Ito（蓝 `#0072B2`、橙 `#E69F00`、绿 `#009E73`、粉 `#CC79A7`、朱红 `#D55E00`、天蓝 `#56B4E9`） | 色弱友好且打印可辨；等级 A/B/C/D 与能力三维固定映射，全站颜色一致 |
| 热力图 5 阶单色蓝（低→高） | 连续量用顺序色阶，不用彩虹；无数据用虚线框「无数据」而非 0 色 |
| 关键百分比保留 1 位小数，分数保留 1 位，标准差 1 位 | 教学口径统一；空值一律「—」，不出现 NaN/Infinity |
| 缺考核不减分：KPI 分母=有分数人数；趋势折线在无场次处断开并写「未开考」 | 避免把缺考当 0 分误读；保留真实考勤信息 |
| 箱线用 n−1 分位数法；标准差与预警 sigma 均用样本口径（÷n−1） | 与口径文档和 `expected_metrics.json` 一一对应；文档中写明每个口径的用途 |
| 柱图 / 箱线 / 趋势 / 雷达 / 热力全部 **手写 SVG**（无库） | 零依赖、可导出 PNG、可被 e2e 查询 DOM；同时练习真实工程能力 |
| 表格每页 20 条、缺考置底、六种排序（学号升/降、分数升/降、姓名升/降）、搜索忽略大小写 | 真实教务场景需要；同时也是 rubric 的功能验收点 |
| 响应式：≥1180 三列图 → 760–1180 两列 → <760 单列 + 图表容器内横滚（min-width 660） | 手机上保证可读性，页面本身不横向滚动 |
| `overflow-x: hidden` 仅作用于 body，表格与图表各自容器内滚动 | 页面级不横滚（e2e 断言 `scrollWidth <= innerWidth`） |
| focus-visible 2px `#B45309` 轮廓；所有筛选器原生控件 | 键盘可操作；焦点可见 |
| 打印样式 + prefers-reduced-motion | 教师可打印；动效敏感用户友好 |
| 全部文案中文、页脚标注「数据为合成示例（种子 10965）」 | 合规、可追溯、不冒充真实数据 |

## 5. 关键实现

- **零运行时依赖**：`index.html` → `src/main.js` → `src/stats.js` / `src/charts/*`；无 CDN、无外部字体、无网络请求。
- **清洗台账**：`parseCSV` 保留原始行号（从 2 起），`cleanRows` 返回 `invalid:[{line, reason}]` 与 `rawCount`；状态条与台账面板由同一份数组渲染。
- **图表**：`chart-helpers.js` 负责坐标轴、刻度、网格、tooltip 命中；每个图表函数只接收「已筛选的 rows」，纯渲染，返回 `{svg, meta}`。
- **tooltip**：一个 `position:absolute` 的单例，跟随 focus/mouse，内容与 `aria-label` 同源；Escape 关闭。
- **CSV 导出**：BOM + RFC 4180 转义（含逗号/引号/换行）+ 固定 12 列顺序；导出的是**当前筛选行**，与明细表同源。
- **PNG 导出**：`buildPngCanvas()` 用 Canvas2D 绘制 1440×900 看板摘要图（页头、5 KPI、趋势、雷达、直方图、洞察摘要、页脚），`toBlob('image/png')` 下载 `暮课_学情看板_1440x900_<YYYYMMDD-HHMMSS>.png`。
- **空态**：四维筛选组合为空时，KPI 显示「—」、图表显示「无符合条件的数据」、洞察显示「当前筛选下没有…」、表格空行；仍可导出（CSV 仅表头 + 台账）。
- **性能**：1080 行 × 6 图渲染 < 30ms（Chromium 实测整页 < 120ms）；搜索 debounce 150ms。

## 6. 目录

```
02_参考成品/
├─ index.html           页面入口（零依赖）
├─ src/
│  ├─ app.js            启动与状态（筛选对象、当前页、排序、搜索）、渲染、明细表、导出、洞察
│  ├─ stats.js          纯统计函数
│  ├─ charts/           chart-helpers.js / histogram.js / boxplot.js / radar.js / line.js / stackbar.js / heatmap.js
│  ├─ data.js           数据清洗（parseCSV / cleanRows / 台账）
│  └─ theme.css         设计 token 变量、版式、响应式、打印样式
├─ data/                students_scores.js（内嵌 CSV，file:// 可用）
├─ README.md、DESIGN.md、AI开发轨迹.md
```

> 合成数据脚本在题包 `01_输入素材/data/gen_data.py`（种子 10965）；入口始终是 `index.html`，可直接 `python -m http.server 4173 -d 02_参考成品` 预览。

## 7. 验证与溯源

- `verify/metrics.mjs`：统计口径 7 项断言，与 `expected_metrics.json` 比对（含 4 组筛选组合、空组合）。
- `verify/e2e.spec.mjs`：12 个 Playwright 场景（默认、四维筛选、空态、搜索排序、分页、图表 tooltip、CSV/PNG 导出、响应式、无报错/无外链）。
- `verify/unit.test.mjs`：`node --test` 单元测试（stats.js 纯函数与数据清洗台账）。
- `verify/visual-diff.mjs`：6 张 golden 截图逐像素回归（0.0000% 差异）。
- `verify/export.mjs`：导出文件回读校验（CSV 行数/列序/BOM、PNG 尺寸/内容占比）。
- `README.md` 的 AC 对照表把题目 AC1–AC5 逐条映射到可点检的文件与命令。
