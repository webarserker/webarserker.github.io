# 刷题站 Backlog（遗留待办，不参与当前轮判定）

> 协议：新发现/本轮未触及的问题统一进 Backlog，阶段闭环后由协调方排序再升为下一阶段 P0/P1。

## 安全 / 隐私
- **P1-3** 在线 TTS 兜底外发 dict.youdao.com，与「轨迹只存本机」口径有落差；建议默认离线或加第三方明示。
- **P1-A** CSP 仍含 `'unsafe-inline'`，内联 onerror 可执行；需把内联 script 拆外部 JS、内联事件改 addEventListener，去掉 unsafe-inline，并由 nginx 下发 CSP 头（工作量中～大）。
- **P1-5** `shuffleQOpts` 直接改写全局题库 opts/ans，重复文本选项 + indexOf 会假阴性判分；应在 batch 拷贝上生成 orderMap 按原始下标比较；d25 第 142 题重复选项需修正。

## 产品 / 口径
- **P1-4** 掌握度与「只刷未掌握」口径冲突：masteryOf 看连对 2 次，isUnmastered 只看最近一次；答错自动收藏会覆盖手动取消。需统一「待复习 = 未毕业 + 最近答错」，尊重手动收藏。
- **P1-6** 题库录入错误与自相矛盾答案（session_destory 拼写、过期 meta Set-Cookie 列正确、CSRF 归类争议、g4 `aler t` 拼写等）；建校验脚本 + 人工复核争议题。
- **P2-4** 部分 ✅ R8 已施工（待 WorkBuddy 复评）：键盘提示已对齐为 1–5/A–E。剩余未处理：复习优先级无时间衰减、默认全选口径文案与实现不符。
- **P3-2** 成绩页 0% 柱图几乎不可见；「0/1 题」「另有 9 题未答」「0/10」口径需统一为「答对 X / 已答 Y / 共 Z」。

## 前端工程 / 体验
- **P2-2** 621KB 单文件 + no-store 每次全量重下；按分组拆 hash JS/JSON 长缓存。
- **P2-3** store.set 静默 catch；导入无备份、无二次确认；写入失败应 toast 引导导出。
- **P2-5** ✅ R3 已处理：收紧 tab 内边距/间距/字号，7 个模块在 1360/1440/1920 三档 scrollW=clientW 无裁切，网络基础完整可见可点。（若窄屏仍需横滚再补渐隐/「更多」下拉）。
- **R3-P2-1** ✅ R3 hotfix 已处理：答题态切回刷题/点顶栏搜题不再把已折叠的 quizControls/filterZone/actionZone 重新展开；switchView 答题态分支不再调 restoreConfig。
- **R4-1** ✅ 已处理：答题态补「返回配置 / 调整范围」按钮；步骤条在配置区隐藏时点击直接退出批次，不再是死链。
- **R4-2** ✅ 已处理：答题态点顶栏搜题先退出当前批次到配置区并聚焦搜索框。
- **R4-3** ✅ 已处理：切走其他模块再切回刷题时，自动定位到第一道未作答题卡，不再停在页首；本轮不做精确滚动位置恢复。
- **R4-4** ✅ 已处理：答题态隐藏首屏继续学习卡，避免未交卷批次被「开始刷题」无提示覆盖。
- **R4-N1** ✅ 已处理：答题态步骤条吸顶时被 `.meta-sticky.is-stuck` 同层级遮挡、步骤项点击落在 meta 条上；步骤条 z-index 提到 31，meta 吸顶偏移到步骤条下方（桌面 70px / 移动 60px），两条栏上下错开、互不遮挡。
- **R5-1** ✅ 已处理（R4「返回后无法改范围」的真正根因）：`renderCards()` 末尾用全局 `document.querySelectorAll(".linkbtn"/".opt"/"[data-act=multiSubmit]"/"[data-eval]")` 批量绑题卡事件；其中全局 `.linkbtn` 会在首次出题渲染后覆盖配置区 `selAll/selInvert/selClear/collapseAll/recentMore/export/import` 等按钮用 `onclick` 绑定的处理函数（这些按钮无 `data-act`，被覆盖成空操作），表现为答题/交卷返回配置后「展开其余 N 组、全选、清空、全部折叠、导出导入」点了没反应。已把四个选择器统一收窄到 `#cards` 容器内，题卡事件与配置区互不污染。WorkBuddy R5-1 复评通过、闭环（三条返回路径 × 7 按钮、桌面/移动各 3 轮循环、题卡操作均正常，无新回归），commit 8886300。
- **P2-8** ✅ 已处理（R6，待 WorkBuddy 复评）：搜题原来直接扫全量 `QUESTIONS`，现抽出 `filteredQuestions()`（selected 分组 + 题型 + 错题/收藏筛选），`poolQuestions()` 与 `renderQuizSearch()` 共用同一口径；结果头显示「命中 N／当前范围 M」，并区分未选分组、筛选为空、范围内无命中三种空态，placeholder 同步改为「在当前勾选分组内检索」。WorkBuddy R6 复评通过；其提出的 P3 残留（有搜索词时改分组/题型不实时重算）也已修复：搜索结果激活期间，分组 chip、全选/反选/清空、类别/题型下拉变更后静默重算（不抢滚动），错题/收藏按钮因会直接出题并清空搜索而自动跳过。
- **V1-4** ✅ 已处理（R6，待 WorkBuddy 复评）：full 动效档下主 CTA hover 260ms 窄扫光（`::before` + `v1Sheen`）、`:active` 下沉 1px；`.tab.on/.chip.on` 顶部 1px 内高光（刷题区淡底 chip 用主色混合线，实心控件用白色线）；精简档与系统减弱动态下不播放位移/扫光。
- **V1-5** ✅ 已处理（R6，待 WorkBuddy 复评）：成绩环加 `.donut-fg`，用 `--rc/--off` 变量做 320ms 描边；柱体用 `scaleY` 生长并按 `i*25ms` 交错；终值仍由内联 `stroke-dashoffset`/`height` 决定，系统减弱动态时动画关闭、直接显示终值，不与 submit() 内联值冲突。
- **V1-OBS-1** 待核实：pro 紧凑模式下顶栏 padding/字号覆盖关系，确认 R3 响应式规则是否被主题样式反向覆盖；仅在实际裁切时升级。
- **V1-OBS-2** `.step-track` 半透明背景在特定滚动内容下可能透字；若复现，改为不透明/更高底色或加强 backdrop 处理。
- **V1-OBS-3** 单选点击后立即判分，`.opt.on` 选中指示条停留时间极短；属现有判分流程，不算缺陷，后续可评估 `:active` 按压反馈是否足够。
- **V1-OBS-4** pro 模式仍显示渐变阅读进度线；若要严格贴合扁平主题，可在 `data-uimode="pro"` 下改为纯色 `--accent` 并去除渐变/阴影。
- **P2-6** ✅ R8 已施工（待 WorkBuddy 复评）：类别/题型/题量/模式 change 时 `resetOrderPointer()` 清零 `orderOffset/orderDone`，顺序模式不再跳题；`orderSelect` onchange 同步补 `orderDone=0`。
- **P2-7** ARIA 不全：tabs 缺 aria-selected/controls 与方向键导航；选项用 div role=radio/checkbox。
- **P3-1** 每答一题全量重建整批卡片并重跑术语正则；吉祥物气泡 4.2s 常驻轮换。
- **R7-P3** ✅ 已处理并闭环（2026-12-31，WorkBuddy R7-P3 复判通过）：搜索结果停留时勾选/取消分组 chip 不再漏算。根因：`renderChips()` 用 innerHTML 重建整组 chip 后，冒泡到 document 的委托 `closest('#quizControls .chip')` 在脱离文档的旧节点上匹配失败；改为在 `toggleSel/selectAll/invert/clear` 四个改 `selected` 的函数末尾直调 `refreshQuizSearchIfActive()`。commit c81c383。
- **P3-3** 390 窄屏下配置区批量按钮、多选题卡操作按钮、答题底部按钮会折成 2–3 行（flex-wrap 既有行为，无横向溢出）；仅当“操作按钮一行排下”被列为硬性验收时再收紧，R7-P3 未改动，记为既有体验项。
