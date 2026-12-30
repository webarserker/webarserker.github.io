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
- 待 R3 复评：仅上述 R2 修复是否成立，及本轮是否引入新问题。
- 结论：待复评。
