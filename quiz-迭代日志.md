# 刷题站迭代日志

> 协议：一轮 = 改 → 部署 → 复评，三步全部完成；评审对象始终是线上已部署版本。

## R1（2026-12-30）
- 已修：P0-1 导入 JSON 白名单；P0-3 结果页转义 + CSP；P1-1 出题定位滚动；P1-2 搜题全库化；P2-1 术语词边界（P0-2 尝试幂等去重，但未生效）。
- WorkBuddy 复判：P0-1 ✅ 通过；P0-2 ❌ 未通过；P0-3 ✅ 转义生效（CSP 强度不足，记 P1-A）；P1-1 滚动 ✅、配置区隐藏阻断 ❌；P1-2 ✅；P2-1 ✅。
- 新增 backlog：见 quiz-backlog.md。
- 结论：未闭环（阻塞 P0-A、P0-B）。

## R2（2026-12-30，commit 148b489）
- 已修：
  - P0-A 防重复计分根因：recordAnswer 按数值归一化键；recordedIds 统一存 Number(id)，消除 Set 字符串/数字严格相等 miss。
  - P0-B 补回配置区恢复路径：新增 restoreConfig()；结果页加「返回配置 / 调整范围」按钮；switchView("quiz") 与顶栏搜题入口先恢复配置区再聚焦。
  - P1-B 导入白名单补强：ok 三态真值 coerce；id 限非负整数且 < QUESTIONS.length；t 校验可解析日期且 ≤40 字符；questions ≤728、exams ≤30、单题 history ≤500；异常日期/超界正确率/非法模式归一化。
  - P2-A 答题态折叠 quizControls；步骤锚点在目标区隐藏时拦截默认跳转，避免死链。
- 本地验证：node --check OK；冒烟桌面/移动 errors=[]；P0-A 交卷后 history 不翻倍；P0-B 返回配置与切 tab 回刷后配置区可见；P1-B 非法 id 被拒、"false" 判否、异常字段归一化。
- 线上：https://www.webarserker.com/quiz/ （621,380 字节，与本地一致，no-store 新鲜拉取）。
- WorkBuddy R2 复判：P0-A ✅、P0-B ✅、P1-B ✅（主路径）、P2-A ✅；结论**闭环**，无 P0 阻塞。
- R2 新定位问题（转入 R3）：P1-N1 答题中切模块往返丢本批界面；P1-N2 顶栏「网络基础」三档裁切点不到；P2-N1 重复 id 合并绕过 history≤500 上限。

## R3（2026-12-30，commit 935f9c7 + hotfix d15a06c）
- 已修：
  - P1-N1 答题态切模块保留本批：新增 batchActive 标记；startBatch 置 true、submit/exitToConfig 置 false；restoreConfig 只恢复配置区不再强隐答题区/成绩区；switchView("quiz") 答题态保留 quizArea、否则 exitToConfig；结果页「返回配置」走 exitToConfig；顶栏搜题在答题态不重新展开配置区。
  - P1-N2 顶栏适配：.tab 横向 padding 15→10、字号 14→13.5、tabs gap 8→6；三档宽度 scrollW=clientW，网络基础完整可见可点。
  - P2-N1 导入合并封顶：跨条目合并后 r.history.slice(-500)，重复 id 不再绕过上限制。
- 本地验证：node --check OK；冒烟桌面/移动 errors=[]、无横向溢出；P1-N1 答题后切背单词再切回，quizArea=block、batch=10、已答 1 题保留；P1-N2 三档 net 标签 right≤tabs right、netVisible=true；P2-N1 真实导入 30×500 重复 id，record[0].history=500。
- WorkBuddy R3 复判：P1-N1 ✅、P1-N2 ✅、P2-N1 ✅；结论**闭环**，无 P0/P1 阻塞。
- R3 新定位：R3-P2-1（P2，界面状态回归）——答题态切回/点搜题会把已折叠的三区重新展开，顶掉 P2-A。hotfix：switchView 答题态分支不再调 restoreConfig，仅非活跃态 exitToConfig；本地复测三区保持 none、批次保留，冒烟 errors=[]。
- 结论：闭环（R3 为本阶段第 3 轮，后续遗留项进 Backlog 待下一阶段排期）。

## V1 视觉质感阶段（2026-12-30，commit da78aa0，WorkBuddy 复判闭环）
- WorkBuddy 提案：三级表面微光边、选项三态微交互、吸顶景深 + 阅读进度线为首批 P0；主 CTA 扫光、成绩图表入场为可选 P1（转入 Backlog：V1-4/V1-5）。
- 已施工：
  - V1-1 柔和主题新增 elev/hairline 阴影 token，卡片/容器/选中 chip 增加轻微厚度与内高光；pro 紧凑主题保持原扁平口径。
  - V1-2 答题选项增加焦点光环、选中左侧指示条、判分标记/解析淡入与进度条缓动；动画仅在 data-motion="full" 下播放，reduced-motion 直接呈现终态。
  - V1-3 顶部 2px 阅读进度线（rAF + passive scroll），`.step-track/.meta-sticky` 吸顶后增加景深阴影；进度线 pointer-events:none，不新增可点击元素。
- 本地验证：node --check OK；hexo generate 成功（626,597 字节）；桌面/移动冒烟 errors=[]，390 宽无横向溢出；滚动 650px 后进度线 scaleX≈0.1398、meta-sticky 带 is-stuck；截图检查无遮挡、无浮夸光污染。
- 待 WorkBuddy 复评：仅 V1-1/V1-2/V1-3 的视觉效果、性能、可达性与是否引入回归。
- WorkBuddy V1-R1 复判：三项均通过。实测三套皮肤 color-mix 联动、pro 保持扁平；full/reduced 动效切换与键盘焦点正常；连续答 10 题 0.54s 无阻塞；滚动 60 帧平均 16.55ms；390px 无横向溢出，控制台 errors=[]；无 V1 新增 P0/P1/P2 问题。
- 非阻塞观察转入 Backlog：V1-OBS-1 pro 顶栏覆盖待核实、V1-OBS-2 step-track 半透明透字、V1-OBS-3 单选 .on 瞬时态、V1-OBS-4 pro 进度线渐变可改纯色。V1-4/V1-5 仍为后续可选增强。

## R4-UX 点击回归（2026-12-30，R4-R1/R4-N1 均已复评闭环）
- 并行探测：本地隔离浏览器跑多轮真人路径；WorkBuddy 桌面 1360px 连跑 3 轮 + 390px 移动端 1 轮，console 0 报错。
- 探测结论：交卷后「返回配置 → 改范围 → 重新生成」主链路正常；判分方向、记录归属、移动端无溢出稳定。问题集中在答题中途：
  - R4-1：答题态无返回配置入口，步骤条点击是死链，未交卷无法重新选题库/筛选。
  - R4-2：答题态点顶栏搜题，焦点留在按钮上，搜索框仍隐藏。
  - R4-3：切到背词等模块再切回刷题，滚动位置回到页首，需要重新找刚才的题。
  - R4-4：首屏继续学习卡在答题态仍可点，会无提示覆盖未交卷批次。
- 已施工：
  - 答题页底部新增「↩ 返回配置 / 调整范围」按钮，绑定 exitToConfig()；步骤条在目标区隐藏时点击直接退出批次。
  - 答题态点搜题先 exitToConfig() 到配置区，再聚焦搜索框。
  - 切回刷题批次时自动定位到第一道未作答题卡（单选/多选/默写分别判断未禁用控件）。
  - 答题态隐藏 resumeCard 继续学习卡，避免覆盖未交卷批次。
- 本地验证：内联脚本 node --check OK；hexo generate 成功；R4 专项回归 issues=[]、errors=[]；既有冒烟桌面/移动 errors=[]，390px 无横向溢出。
- 遗留：题目检索目前在全题库匹配，未严格限定当前 selected 分组，记入 P2-8。

### R4-R1 复评 + R4-N1 hotfix（2026-12-30）
- WorkBuddy R4-R1 复判：R4-2 ✅、R4-3 ✅、R4-4 ✅；R4-1 底部返回按钮 ✅，但步骤条退出路径被吸顶 meta 条遮挡不可达；新增 R4-N1（P1）。
- R4-N1 根因：答题态 `.step-track` 与 `.meta-sticky` 同为 sticky、z-index 30，DOM 在后的 meta-sticky 盖住步骤条，步骤项 elementFromPoint 命中 meta-sticky。
- 已施工：步骤条 z-index 30→31；meta-sticky 吸顶 top 偏移到步骤条下方（桌面 70px、移动 60px），两条栏上下错开不重叠。
- 本地验证：桌面步骤条 10–64 / meta 70–131、步骤项 onTop=st-label；移动步骤条 6–54 / meta 60–152、无横向溢出；R4 专项回归 issues=[]、errors=[]；既有冒烟桌面/移动 errors=[]；截图两条栏无遮挡。
- WorkBuddy R4-N1 复判：**闭环**。桌面/移动步骤条三入口 elementFromPoint 均命中 st-label、点击退出到配置；全档位 overlap=False 无遮挡；搜题退出批次、切模块定位未答题、返回配置二次生成链路正常，console/pageerror 为空、390px 无横向溢出，无新引入回归。
- 提交：commit 740ecb4；线上 627,388 字节。

## R5 配置区按钮失效根因修复（2026-12-30，WorkBuddy 复评闭环）
- 用户实测：配置区「展开其余 2 组 ▾」点不开；要求与 WorkBuddy 并行回归并把上一轮遗留一并收尾。
- 探测：桌面/移动、线上初始态点击 `#recentMoreBtn` 均正常；一旦「开始出题」触发 `renderCards()` 后，答题中途/交卷返回配置，`recentMoreBtn` 点击不再加 `expanded`。诊断发现 `btn.onclick` 已被替换成题卡 `data-act` 处理函数（hint/why/ask/fav），`btn.click()` 后 class 无变化。
- 根因：`renderCards()` 末尾用全局 `document.querySelectorAll(".linkbtn")`（以及 `.opt`、`[data-act="multiSubmit"]`、`[data-eval]`）批量绑定；`.linkbtn` 是通用 class，配置区 `selAllBtn/selInvertBtn/selClearBtn/collapseAllBtn/recentMoreBtn/exportBtn/importBtn` 全部命中。它们用 `onclick=` 赋值的原始处理在首次出题渲染后被题卡 handler 覆盖；题卡 handler 只读 `dataset.act`，配置按钮无该属性，于是变成空点击。addEventListener 绑定的按钮不受覆盖，但会被额外挂一次空 handler。
- 影响：这是 R4「开始出题后没法回去改范围」在按钮事件层的真正根因——R4 修好了返回入口、显隐和步骤条，但返回后批量操作/分组展开/导出导入仍是哑按钮。
- 已施工：四个题卡批量选择器统一收窄为 `#cards ...`（`#cards .opt`、`#cards [data-act="multiSubmit"]`、`#cards .linkbtn`、`#cards [data-eval]`），只绑定题卡，不碰配置区。
- 本地验证（桌面 1440 + 移动 390，答题并作答后返回配置）：展开其余组 expanded+2 个 chip 可见；清空=0 选中、全选=19/19、反选正确；全部折叠/展开切换正常；导出仍是 exportJSON、导入仍触发 fileInput；题卡「提示/解析」仍能展开；两视口无横向溢出、pageerror=[]。既有冒烟与 R4 专项回归 errors/issues 均为空。
- WorkBuddy R5-1 复判（2026-12-30 10:18）：**通过、闭环、无新回归**。桌面 1360 与 390 移动，分别走答题页底部返回、点吸顶步骤条、交卷结果页返回三条路径，7 个配置按钮（展开其余组/全选/反选/清空/全部折叠展开/导出/导入）均 `onclick` 有效且点击生效；桌面+移动各连跑 3 轮「出题→返回→改分组/题型/题量→再出题」，筛选与勾选保留、单次点击只翻转一次；题卡提示/解析/收藏/多选提交/默写自评均正常；console/pageerror 为空、390px 无横向溢出。
- 提交：commit 8886300；线上 627,582 字节。

## R6 搜题范围收口 + 视觉微交互（2026-12-30，WorkBuddy 复评闭环，含 P3 联动重算）
- P2-8：`renderQuizSearch()` 原来直接 `QUESTIONS.map(...)` 全库打分，与出题范围脱节。抽出 `filteredQuestions()` 承载 selected 分组 + 题型 + 错题模式 + 收藏筛选，`poolQuestions()` 复用后只保留排序；搜题候选、命中数、结果卡全部来自该函数。结果头新增「当前范围 M 题」，空态区分：未选分组（引导勾选）、筛选叠加后为空（扩大/取消筛选）、范围内无命中（换词/扩分组）；搜索框 placeholder 改为「在当前勾选分组内检索」。
- V1-4：仅 `html[data-motion="full"]` 下，主 CTA `.btn-hero` 用 `::before` 斜向窄高光做 260ms hover 扫光、`:active` 下沉 1px；`.tab.on/.chip.on` 用 `::before` 画顶部 1px 高光线，`#quizView .chip.on` 为淡底深字，改用主色混合线而非白线。精简档不启用，系统 `prefers-reduced-motion:reduce` 媒体块再兜底关闭。
- V1-5：成绩环进度圆加 `.donut-fg` 与 `--rc/--off`，320ms `v1DonutDraw` 描边；柱状图改 `transform:scaleY` 生长（`v1BarGrow .42s`，`transform-origin:bottom`）并按 `i*25ms` 加 `animation-delay`。内联 `stroke-dashoffset`/`height` 终值保留，减弱动态时 `animation:none` 直接显示终值，避免与 submit() 渲染冲突。
- 本地与线上验证：R6 专项脚本桌面 1440 + 移动 390 各 13 项全 PASS（SQL 命中 36/36 且无池外卡；取消 g7 候选 534→455、命中 36→34；清空选择出引导文案；扫光/高光/动画名/交错 delay/系统减弱关闭且保留终值；无 pageerror、无横向溢出）；既有 smoke 桌面+移动 errors=[]。
- 部署：commit 89d75e8 已 push main/fromvm；服务器 GitHub 恢复可达，`git checkout -- .` 清掉上次 scp 临时改动后 `merge --ff-only` 到 89d75e8，`hexo g` 成功；线上 630,647 字节，标记齐全，生产 URL 重跑 R6 全 PASS。
- WorkBuddy R6 复评（13m01s）：P2-8、V1-4、V1-5、回归 D 四项全部通过，无新回归，R6 闭环。实测 SQL 默认 36/534、取消 g7 后 34/455、三种空态、题型/错题/收藏口径与 poolQuestions 一致；扫光 0.26s 位移、按压 1px、淡底 chip 主色高光线；环 320ms 描边（326.7→终值）、柱体 25ms 交错、连跑 8 批 delay 递增且柱高与历史一致；减弱动态直出终值；R5 按钮排与题卡交互正常、无报错、390 零溢出。
- WorkBuddy 附带 P3（不阻断）：搜索框已有词时切换分组/题型，结果与计数不自动重算。已修复：新增 `refreshQuizSearchIfActive()`，仅在搜索结果可见且有关键词时，对分组 chip、全选/反选/清空、类别/题型 change 以 `renderQuizSearch({silent:true})` 静默重算（不触发滚动定位）；错题/收藏按钮会直接出题并清空搜索，激活门槛下自然跳过。桌面+移动实测 SQL 36→清空出引导空态→全选恢复 52→切单选 31，计数与 `filteredQuestions()` 完全一致，无 pageerror；smoke 回归 errors=[]。

## R7-P3 搜题分组 chip 静默重算 hotfix（2026-12-31，WorkBuddy 复评闭环）
- 用户实测（R6 遗留 P3 残留）：搜索框已有词、结果停留时，再勾选/取消分组 chip，结果卡片与“命中 N／当前范围 M”不跟随更新，仍是旧分组范围；全选/反选/清空按钮却能刷新。
- 根因：chip 点击处理 `toggleSel`（及批量选择）末尾 `renderChips()` 用 `innerHTML` 把整组 chip 节点重建移除；事件冒泡到 document 上的统一委托（`refreshQuizSearchIfActive` 入口）时，目标节点已脱离文档，`closest('#quizControls .chip')` 沿断裂父链匹配失败，委托静默漏掉 chip 分支。全选/反选/清空按钮不在被重建容器内、节点未失效，故旧委托对它们仍生效。
- 已施工：在 `toggleSel`、`selectAllQuizGroups`、`invertQuizGroups`、`clearQuizGroups` 四个改 `selected` 集合的处理函数末尾，直接调用 `refreshQuizSearchIfActive()` 静默重算，不再依赖冒泡到 document 时的节点状态；题型下拉 change、错题/收藏分支维持原逻辑。
- 本地验证：内联 JS `node --check` OK；hexo generate 成功；本地 8901 与线上 ?v=r7p3 真实点击复现——两组 11/121、取消一组后范围下降、勾回回升、全选 63/728、反选/清空落空态；既有 smoke 桌面 1440 + 移动 390 errors=[]，判分/收藏/成绩/默写/大考正常，390 无横向溢出。
- 部署：commit c81c383，push main/fromvm，生产 ff-only merge + hexo g；线上 631,713 字节，/?v=r7p3 真实点击回归通过。
- WorkBuddy R7-P3 复判（10m02s）：**通过、本轮闭环**。版本核验差异仅为四函数末尾直调；旧路径回归（两组→取消→勾回→全选→反选→清空）、多轮循环无残留、相邻功能（单选/多选判色、收藏、成绩卡、默写、大考）、控制台 pageerror/console error=0 均通过；无 P0–P2 回归。遗留 1 项 P3（既有，非本轮引入）：390 下批量按钮/多选卡操作/底部按钮存在换行，属 flex-wrap 既有行为，不阻断。

## R8 顺序模式跳题指针重置 + 键盘文案对齐（2026-12-31，WorkBuddy 复评闭环）
- 范围：backlog P2-6（顺序模式切换类别/题型/题量/模式后 orderOffset 不重置，会跳过前若干题）+ P2-4（键盘提示文案写 1–4/A–D，实际已支持 1–5/A–E）。
- P2-6 根因：`orderOffset`/`orderDone` 只在切换「出题顺序」下拉时清零；类别、题型、题量、作答模式下拉变更只触发搜题重算，未重置顺序指针。`poolQuestions()` 随筛选变化后，`pickBatch()` 仍按旧 `orderOffset` 切片，顺序模式下一批会从池中段续接、跳过开头若干题。
- 已施工：新增 `resetOrderPointer()`（`orderOffset=0; orderDone=0`）；把 `typeSelect/qtypeSelect/batchSize/modeSelect` 的 change 监听统一收口，回调里先重置顺序指针再静默重算搜题；`orderSelect` 的 onchange 补 `orderDone=0`。未触碰判分、存储、批次生成与随机模式逻辑。
- P2-4 文案：kbd-hint 由 `1–4 / A–D` 改为 `1–5 / A–E`，与 6330–6331 行实际按键 `1–5`、`a–e` 一致。
- 本地验证：内联 JS `node --check` OK；hexo generate 成功；专项脚本——文案 `1–5/A–E` 且无旧 `1–4/A–D`；顺序模式首批 194–198（池最小起头）、不改设置重抽 199–203 正常推进；切 single / 切 tech / 切题量 20+默写后，重抽首题均回落为当前池最小 `_id`（指针归 0）；过滤口径独立探针 single 176 / multi 160 / judge 198 合计 534 正常。既有 smoke 桌面 1440 + 移动 390 errors=[]，无横向溢出。
- 部署：commit dc2fc42，push main/fromvm，生产 ff-only merge + hexo g；线上 631,836 字节，`/?v=r8` 线上回归 errors=[]。
- WorkBuddy R8 复判（6m28s）：**通过、本轮闭环，无 P0–P3 新回归**。版本核验差异仅顺序指针重置 + 键盘文案，未改判分/存储/批次生成。顺序连续出题首批 194–198、二批 199–203 无重叠无回跳（offset 5→10、orderDone 0→5）；切单选/多选/判断/技术题/题量 20/默写后均从新池下标 0 起、orderDone=0；随机模式两批不同、指针保持 0/0，切多选仍只抽多选；键盘文案 1–5/A–E，真实按 5 选中第 5 项（.opt.on=1）；相邻功能（单选/多选判色、收藏、成绩卡、默写自评、大考、搜题计数）正常；pageerror/console error=0，390 横向溢出 0。
