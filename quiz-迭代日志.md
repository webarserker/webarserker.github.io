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

## R3（2026-12-30，待部署 commit）
- 已修：
  - P1-N1 答题态切模块保留本批：新增 batchActive 标记；startBatch 置 true、submit/exitToConfig 置 false；restoreConfig 只恢复配置区不再强隐答题区/成绩区；switchView("quiz") 答题态保留 quizArea、否则 exitToConfig；结果页「返回配置」走 exitToConfig；顶栏搜题在答题态不重新展开配置区。
  - P1-N2 顶栏适配：.tab 横向 padding 15→10、字号 14→13.5、tabs gap 8→6；三档宽度 scrollW=clientW，网络基础完整可见可点。
  - P2-N1 导入合并封顶：跨条目合并后 r.history.slice(-500)，重复 id 不再绕过上限制。
- 本地验证：node --check OK；冒烟桌面/移动 errors=[]、无横向溢出；P1-N1 答题后切背单词再切回，quizArea=block、batch=10、已答 1 题保留；P1-N2 三档 net 标签 right≤tabs right、netVisible=true；P2-N1 真实导入 30×500 重复 id，record[0].history=500。
- WorkBuddy R3 复判：P1-N1 ✅、P1-N2 ✅、P2-N1 ✅；结论**闭环**，无 P0/P1 阻塞。
- R3 新定位：R3-P2-1（P2，界面状态回归）——答题态切回/点搜题会把已折叠的三区重新展开，顶掉 P2-A。hotfix：switchView 答题态分支不再调 restoreConfig，仅非活跃态 exitToConfig；本地复测三区保持 none、批次保留，冒烟 errors=[]。
- 结论：闭环（R3 为本阶段第 3 轮，后续遗留项进 Backlog 待下一阶段排期）。
