# verify/ —— 自动化验收脚本（T1–T12）

环境：Node ≥ 20（本机 v24.9.0）+ Playwright 1.56.1（Chromium）。首次使用在本目录执行
`npm ci && npx playwright install chromium`（仅装验收器，不参与参考成品运行）。

| 脚本 | 验收内容 | 对应条目 | 输出 |
|---|---|---|---|
| `lib.mjs` | 起本地静态服务器 + 启 headless Chromium 的公共助手（随机空闲端口，不依赖已占端口） | — | — |
| `metrics.mjs` | 用独立对照组（R/F 重算）核对 1080 条有效数据下全部指标：5 张 KPI、10 档直方图、3 组箱线、三能力雷达、6 场次折线、等级堆叠、3×6 热力图、进退步 5+5、预警（样本 σ）13 人、筛选 C3∩女∩期末∩概率统计 11 人断言 | F1–F12、Q1–Q4 | `metrics_report.json` |
| `unit.test.mjs` | 纯函数单测：校验行、清洗规则、统计函数（含 σ 样本口径）、筛选/排序/分页、CSV 解析与导出、格式化 | F2、F4、F5、F6、Q1–Q4 | `report_unit.json` |
| `e2e.spec.mjs` | 浏览器端到端 12 用例：首屏渲染与 20 行/页、四维筛选交集、清空、空态、排序、搜索、分页、PNG 导出、CSV 导出、键盘/焦点、移动 375px 无横向溢出、reduced-motion、截屏 | F1–F12、Q5、Q6 | `e2e_report.json`、`screenshots/shot_0*.png`（每次运行重生成，不纳入素材哈希清单） |
| `visual-diff.mjs` | 生成 6 张 golden（默认 / C3 女 期末 概率统计 / 空态 / 总分降序 / 图例键盘焦点 / 移动 375）并自比对（自建基线，差异像素 0） | F9、Q5 | `visual_report.json`、`golden/` |
| `export.mjs` | 读真实导出的 PNG（1440×900，非白像素占比）与 CSV（全量 1081 行、筛选 12 行）回读断言 | F8、Q3、Q4 | `export_report.json`、`output/` |
| `mapping.mjs` | R1–R30 与 rubric 条目（V1–V6/F1–F12/Q1–Q6/AC1–AC5）、验证脚本、证据文件三方对齐断言 | 平台 AC2、AC4 | `mapping_report.json` |
| `uniqueness.mjs` | 离线比对看板快照（100 条公开单）：无同名、字段完整、同场景同题型同难度=0、已有单难度非专家；`--live` 可重抓快照 | AC5 | `uniqueness_report.json` |
| `check-hashes.mjs` | 按根目录 `素材清单.csv` 复核每题包文件的 SHA-256 与字节数 | AC4、AC5 | `hashes_report.json` |
| `run-all.mjs` | 顺序运行以上 8 项并汇总 | 全部 | `report.json`（总报告） |

一键复验：
```bash
cd 03_验收材料
npm ci
npx playwright install chromium
node verify/run-all.mjs
```
期望输出末行 `ALL: PASS — 8/8 steps`。各报告均为实际运行结果，不含手填数字。
