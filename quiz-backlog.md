# 刷题站 Backlog（遗留待办，不参与当前轮判定）

> 协议：新发现/本轮未触及的问题统一进 Backlog，阶段闭环后由协调方排序再升为下一阶段 P0/P1。

## 安全 / 隐私
- **P1-3** 在线 TTS 兜底外发 dict.youdao.com，与「轨迹只存本机」口径有落差；建议默认离线或加第三方明示。
- **P1-A** CSP 仍含 `'unsafe-inline'`，内联 onerror 可执行；需把内联 script 拆外部 JS、内联事件改 addEventListener，去掉 unsafe-inline，并由 nginx 下发 CSP 头（工作量中～大）。
- **P1-5** `shuffleQOpts` 直接改写全局题库 opts/ans，重复文本选项 + indexOf 会假阴性判分；应在 batch 拷贝上生成 orderMap 按原始下标比较；d25 第 142 题重复选项需修正。

## 产品 / 口径
- **P1-4** 掌握度与「只刷未掌握」口径冲突：masteryOf 看连对 2 次，isUnmastered 只看最近一次；答错自动收藏会覆盖手动取消。需统一「待复习 = 未毕业 + 最近答错」，尊重手动收藏。
- **P1-6** 题库录入错误与自相矛盾答案（session_destory 拼写、过期 meta Set-Cookie 列正确、CSRF 归类争议、g4 `aler t` 拼写等）；建校验脚本 + 人工复核争议题。
- **P2-4** 文案与实现不符：复习优先级无时间衰减、键盘提示写 1–4/A–D 实际支持 1–5/A–E、默认全选口径。
- **P3-2** 成绩页 0% 柱图几乎不可见；「0/1 题」「另有 9 题未答」「0/10」口径需统一为「答对 X / 已答 Y / 共 Z」。

## 前端工程 / 体验
- **P2-2** 621KB 单文件 + no-store 每次全量重下；按分组拆 hash JS/JSON 长缓存。
- **P2-3** store.set 静默 catch；导入无备份、无二次确认；写入失败应 toast 引导导出。
- **P2-5** ✅ R3 已处理：收紧 tab 内边距/间距/字号，7 个模块在 1360/1440/1920 三档 scrollW=clientW 无裁切，网络基础完整可见可点。（若窄屏仍需横滚再补渐隐/「更多」下拉）。
- **R3-P2-1** ✅ R3 hotfix 已处理：答题态切回刷题/点顶栏搜题不再把已折叠的 quizControls/filterZone/actionZone 重新展开；switchView 答题态分支不再调 restoreConfig。
- **V1-4** 主 CTA 扫光与选中态内高光：主按钮 hover 窄高光 260ms、按下 1px 下沉，`.tab.on/.chip.on` 顶部 1px 内高光；需在 full motion 下启用并尊重 reduced-motion。
- **V1-5** 成绩图表入场描绘：环形进度 320ms 描边、柱体按 25ms 交错生长；实现时避免与 submit() 内联 stroke-dashoffset 冲突，reduced-motion 直接显示终值。
- **V1-OBS-1** 待核实：pro 紧凑模式下顶栏 padding/字号覆盖关系，确认 R3 响应式规则是否被主题样式反向覆盖；仅在实际裁切时升级。
- **V1-OBS-2** `.step-track` 半透明背景在特定滚动内容下可能透字；若复现，改为不透明/更高底色或加强 backdrop 处理。
- **V1-OBS-3** 单选点击后立即判分，`.opt.on` 选中指示条停留时间极短；属现有判分流程，不算缺陷，后续可评估 `:active` 按压反馈是否足够。
- **V1-OBS-4** pro 模式仍显示渐变阅读进度线；若要严格贴合扁平主题，可在 `data-uimode="pro"` 下改为纯色 `--accent` 并去除渐变/阴影。
- **P2-6** 顺序模式切换类别/题型/题量后 orderOffset 不重置，会跳过前若干题。
- **P2-7** ARIA 不全：tabs 缺 aria-selected/controls 与方向键导航；选项用 div role=radio/checkbox。
- **P3-1** 每答一题全量重建整批卡片并重跑术语正则；吉祥物气泡 4.2s 常驻轮换。
