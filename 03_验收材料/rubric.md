# 验收 rubric · 暮课 · 学情看板（教育成绩 · 数据看板 · 专家）

**判定规则**：以下每条均为「是 / 否」二元判定，**是**=满足全部判定条件；任何三条「否」即整题不通过（专家题验收线）。判定时只依据可重复执行的命令、截图与文件，不凭印象。所有断言均可用 `03_验收材料/verify/run-all.mjs` 复跑。

映射：需求条目见 `00_需求.md`（R1–R30）；平台验收准则见 `README.md` 的 AC1–AC5 对照；`mapping.csv` 给出 R → rubric / 验证命令的三列映射。

---

## 一、视觉验收（V）

| 编号 | 判定问题（是/否） | 对应需求 | 判定方法 / 证据 |
|---|---|---|---|
| V1 | 页面是否具备完整视觉层级：深蓝顶栏（含暮课标识与数据状态条）、浅灰蓝背景、白卡栅格，1440 宽下三列图表（宽卡 2 列）、卡片间距与标题层级统一，无遮挡/溢出/错位？ | R26 R29 | `verify/screenshots/shot_01_default.png` 目检 + `visual-diff.mjs` g1 golden 比对 |
| V2 | 图表是否使用固定语义色板（Okabe-Ito：蓝 `#0072B2`/橙 `#E69F00`/绿 `#009E73`/粉 `#CC79A7`/朱红 `#D55E00`/天蓝 `#56B4E9`），A/B/C/D 等级色全站一致，正文对比度 ≥ 4.5:1？ | R26 | `tokens.json`、`theme.css`、`chart-helpers.js` 的 PALETTE；目检截图 |
| V3 | 六张图表是否齐全且可读：直方图、分班箱线图、三能力雷达、历次趋势、班级等级堆叠、班级×知识点热力图；坐标轴/刻度/标签不重叠，长文本不截断，空数据格以「无数据」标注？ | R9–R14 | `verify/screenshots/shot_01_default.png`、`shot_02_filter_c3fex.png`；e2e T2/T3/T4 |
| V4 | 响应式是否达标：≥1180 三列、760–1180 两列、≤375 单列；375 宽无页面级横向滚动（`scrollWidth ≤ innerWidth`），表格与图表仅在容器内横滚，图内文字仍可读（`min-width:660px`）？ | R25 | e2e T11；`verify/screenshots/shot_05_mobile_375.png`；`visual-diff.mjs` g6 |
| V5 | 可访问性是否达标：筛选器为原生 checkbox/radio 且有可见标签；Tab 键可达全部交互控件且 `:focus-visible` 2px `#B45309` 可见；按钮/图表具 `aria-label`；`prefers-reduced-motion` 生效？ | R21 R26 | e2e T5/T9；`unit.test.mjs` 无；`theme.css` `:focus-visible` / `prefers-reduced-motion`；`app.js` aria 属性 |
| V6 | 空态与边界视觉是否统一：筛选组合为空时五张 KPI 显示「—」、六图显示统一空态文案、三洞察显示「当前筛选下没有…」、明细表空且不报错，界面不出现 NaN / Infinity / 破图？ | R24 | e2e T5；`verify/screenshots/shot_03_empty.png`；`visual-diff.mjs` g3 |

## 二、功能验收（F）

| 编号 | 判定问题（是/否） | 对应需求 | 判定方法 / 证据 |
|---|---|---|---|
| F1 | 数据清洗是否正确：读取 1090 行原始数据 → 有效 1080 行、非法 10 行并给出「行号+原因」台账（10 个注入行全部命中）、缺考 36 条；状态条显示「有效 1080 条 · 清理非法 10 行 · 缺考 36 条」（不随筛选变）？ | R2 R3 R4 | `metrics.mjs`；`unit.test.mjs`（parseCSV/cleanRows/1010）；台账面板目检 |
| F2 | 四维筛选（班级/性别/考试场次/知识点，多选取交集）是否全局联动：KPI、六图、三洞察、明细表、CSV/PNG 导出随筛选同步更新；筛选摘要为「当前筛选：…」；清空筛选可恢复全量？ | R5 R6 | e2e T3/T4/T6；`metrics.mjs` 组合断言（c1_mid / c1_mid_func / c3_f_ex / c2_exam / 空组合） |
| F3 | 五张 KPI 默认值与副注是否正确：人数 179（有效成绩 1044 条 · 缺考 36 条）、平均分 118.2（中位数 120.0 · 标准差 18.9）、及格率 92.7%（968 / 1044 人 ≥ 90 分）、优秀率 51.9%（542 / 1044 人 ≥ 120 分）、环比 +3.5 分（模拟考 较 期末考试）？ | R7 R8 | e2e T1/T4；`metrics.mjs`；截图 shot_01 |
| F4 | 直方图是否正确：分箱可切 5/10/15 箱；默认 10 箱（每箱 15 分，150 归入最后一箱）；各箱计数与期望一致（[0,15)…[135,150] 共 7 个非空柱），纵轴刻度、标签正确？ | R9 | e2e T8（分箱切换与计数）；`unit.test.mjs` histogram；`metrics.mjs` |
| F5 | 分班箱线图与雷达是否正确：三班箱线各有 min/q1/median/q3/max 与离群点（基于有效成绩，缺考不影响）；雷达三维均值 = 概念理解 78.9 / 逻辑推理 79.0 / 综合应用 78.6（0–100 轴）？ | R10 R12 | e2e T2/T3/T4（box data、radar data）；`metrics.mjs`（radar 均值） |
| F6 | 历次考试均分趋势是否正确：6 场按序绘制，值为各场均分（110.1/113.6/116.8/119.8/122.8/126.2）；无有效成绩的场次折线断开并标注「未开考」（如 c3_f_ex 仅期末一点，其余 5 场标未开考）？ | R11 | e2e T2/T4；`metrics.mjs`（trend counts）；截图 shot_02 |
| F7 | 热力图与等级分布是否正确：18 格（3 班 × 6 知识点）每格均值与评分数正确、5 阶蓝色阶映射正确、无数据格显示「无数据」；等级 A≥135 / B 120–134 / C 90–119 / D<90，缺考不计入，每班合计 348（A/B/C/D 见 expected_metrics）？ | R13 R14 | `metrics.mjs`（heatmap 18 格、gradeDistribution）；e2e T1/T3 |
| F8 | 三洞察是否正确：进步 TOP5（G1-02 +96、G3-37 +38、G3-28 +37、G2-27 +36、G2-38 +36）、退步 TOP5（G1-01 −25、G1-49 −17、G2-04 −12、G1-13 −7、G3-43 −7）、预警名单（个人均分 < 全体个人均分 − 1.5σ = 92.315 分，共 13 人，按偏离幅度排序，第 1 为 G2-21 肖书瑶 68.17）？ | R15 R16 | `metrics.mjs`（movers / sigmaWarnings）；e2e T1/T7 |
| F9 | 明细表是否正确：展示 11 列（学号/姓名/班级/性别/考试/知识点/总分/概念/逻辑/应用/等级），缺考行总分与三能力显示「缺考」、等级「—」；默认 20 条/页；全量 1080 条、54 页，文案「第 1 / 54 页 · 共 1080 条」；翻页按钮禁用/可用状态正确？ | R17 R20 | e2e T7；`smoke` 输出；截图 shot_01 表格底部 |
| F10 | 搜索与排序是否正确：搜索按学号或姓名子串、忽略大小写（含 g1-02）、命中高亮、自动回第 1 页、无结果显示空态；排序支持 学号升/降、总分升/降、姓名升/降 六种，按总分排序时缺考行始终置底？ | R18 R19 | e2e T7；截图 shot_04_sort_score_desc.png |
| F11 | 导出是否正确：CSV 含 UTF-8 BOM、固定 12 列顺序（EXPORT_COLUMNS）、RFC 4180 转义、导出的行与当前筛选/清洗结果逐行一致（全量 1081 行含表头 1080 条；c3_f_ex 12 行 11 条）；PNG 为 1440×900 且包含当前视图关键内容（非空白，背景占比 ≤ 95%）？ | R22 R23 | `export.mjs`（export_report.json PASS）；e2e T10 |
| F12 | 鲁棒性与空态交互是否正确：空筛选组合下所有模块不抛错、无 NaN/Infinity、筛选摘要/清空按钮可用、清空后恢复全量；快速连续切换筛选不出现错位或残留；页面零 console error / pageerror、零外部请求？ | R24 R1 | e2e T5/T6/T12（console/pageerror + 外部请求为零）；`verify/report.json` |

## 三、定量验收（Q）

| 编号 | 判定问题（是/否） | 对应需求 | 判定方法 / 证据 |
|---|---|---|---|
| Q1 | 统计口径是否与 `01_输入素材/data/expected_metrics.json` 完全一致（7 项断言全过：全量/筛选组合/空组合/台账/趋势/热力/等级/洞察）？ | R28 R7–R16 | `node verify/metrics.mjs` → 7/7 PASS，写 `metrics_report.json` |
| Q2 | 端到端 12 个场景是否全部通过（T1–T12）？ | R30 全部 | `node verify/e2e.spec.mjs`（由 run-all 驱动）→ 12 passed |
| Q3 | 视觉回归 6 个场景是否全部通过，逐像素差异 0.0000%？ | V1 V3 V4 V6 | `node verify/visual-diff.mjs` → 6/6 PASS，写 `visual_report.json`；golden 在 `verify/golden/` |
| Q4 | 导出回读校验是否通过（CSV 字节/行数/列序/BOM/与清洗数据逐行一致；PNG 尺寸 1440×900 且非背景占比 > 5%）？ | R22 R23 | `node verify/export.mjs` → PASS，写 `export_report.json` |
| Q5 | 是否零依赖、零外链、无网络请求：`index.html` 与 `src/**` 不含 `http(s)://` 资源，e2e 监听 request 外部请求数 = 0，全部文件可在无网络环境运行？ | R1 R30 | e2e T12；`grep` 静态扫描；`uniqueness.mjs` 的链接检查 |
| Q6 | 规模与性能是否达标：1090 行原始数据、180 学生、6 场考试下，首屏渲染（DOMContentLoaded → 全部卡片完成）< 1 s，无内存/重复渲染异常，1080 条明细分页/搜索在 200 ms 内响应？ | R27 | `verify/unit.test.mjs` 规模用例 + 浏览器实测（EVIDENCE.md 记录时间） |

## 四、平台 AC 对照（验收必过）

| 平台 AC | 判定（是/否） | 证据 |
|---|---|---|
| AC1 四部分齐全（原始需求、输入素材、参考成品、rubric），同一目录/仓库 | 是 / 否 | `00_需求.md`、`01_输入素材/`、`02_参考成品/`、`03_验收材料/rubric.md` |
| AC2 参考成品能在干净环境启动运行、逐条对应原始需求、达可交付水准 | 是 / 否 | `README.md` 快速开始 + `run-all.mjs` 全绿记录 + EVIDENCE.md |
| AC3 rubric 对视觉、功能、定量结果各有可判定（是/否）达标条件 | 是 / 否 | 本文件 V1–V6 / F1–F12 / Q1–Q6 |
| AC4 附素材来源与授权说明（覆盖训练并允许改写） | 是 / 否 | 根 `LICENSE.txt`、`素材清单.csv`、`素材清单.sha256`；全部素材原创/合成 |
| AC5 属指定场景与题型，不与其他单重复 | 是 / 否 | `03_验收材料/data/board-comparison.csv`；`verify/uniqueness.mjs`（看板快照 100 条，场景/题型指纹零重复） |
