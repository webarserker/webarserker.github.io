---
title: 文章地图
type: page
top_img: /img/china-huangshan.webp
comments: false
---

同一篇内容，多个阵地。鼠标移到卡片上（手机点一下）就会展开该平台已收录的文章，直接点标题跳转，不用先进主页再翻。

## 发布阵地

<div class="stage-grid">

  <div class="stage-card">
    <div class="stage-head">
      <span class="stage-name">本站 · 上山打靶，下班写码</span>
      <span class="stage-meta">1 篇</span>
    </div>
    <ul class="stage-list">
      <li><a href="https://webarserker.github.io/2026/12/03/dvwa-setup-tutorial/" target="_blank" rel="noopener"><span class="stage-no">01</span><span class="stage-title">Windows 搭建 DVWA 靶场完整教程（含 2 种数据库方案）</span></a></li>
    </ul>
    <div class="stage-foot"><a href="https://webarserker.github.io/" target="_blank" rel="noopener">进入主页 →</a></div>
  </div>

  <div class="stage-card">
    <div class="stage-head">
      <span class="stage-name">CSDN</span>
      <span class="stage-meta">1 篇</span>
    </div>
    <ul class="stage-list">
      <li><a href="https://blog.csdn.net/webimmortal/article/details/171817358" target="_blank" rel="noopener"><span class="stage-no">01</span><span class="stage-title">Windows 系统搭建 DVWA 靶场完整教程（含 2 种数据库方案）</span></a></li>
    </ul>
    <div class="stage-foot"><a href="https://blog.csdn.net/webimmortal" target="_blank" rel="noopener">进入主页 →</a></div>
  </div>

  <div class="stage-card">
    <div class="stage-head">
      <span class="stage-name">稀土掘金</span>
      <span class="stage-meta">1 篇</span>
    </div>
    <ul class="stage-list">
      <li><a href="https://juejin.cn/post/7714906316322865195" target="_blank" rel="noopener"><span class="stage-no">01</span><span class="stage-title">Windows 系统搭建 DVWA 靶场完整教程（含 2 种数据库方案）</span></a></li>
    </ul>
    <div class="stage-foot"><a href="https://juejin.cn/user/3937768156177163" target="_blank" rel="noopener">进入主页 →</a></div>
  </div>

  <div class="stage-card">
    <div class="stage-head">
      <span class="stage-name">博客园</span>
      <span class="stage-meta">待接入</span>
    </div>
    <ul class="stage-list">
      <li class="stage-empty">暂未收录，账号接入后这里会出现文章列表</li>
    </ul>
    <div class="stage-foot"><a href="https://www.cnblogs.com/" target="_blank" rel="noopener">平台首页 →</a></div>
  </div>

</div>

## 完整索引

跨平台对照用，同一篇文章在几个平台发过就列几行。

| 日期 | 标题 | 平台 | 链接 |
| --- | --- | --- | --- |
| 2026-12-03 | Windows 搭建 DVWA 靶场完整教程（含 2 种数据库方案） | 本站 | [阅读](https://webarserker.github.io/2026/12/03/dvwa-setup-tutorial/) |
| 2026-12-03 | Windows 系统搭建 DVWA 靶场完整教程（含 2 种数据库方案） | CSDN | [阅读](https://blog.csdn.net/webimmortal/article/details/171817358) |
| 2026-12-03 | Windows 系统搭建 DVWA 靶场完整教程（含 2 种数据库方案） | 掘金 | [阅读](https://juejin.cn/post/7714906316322865195) |

## 怎么维护

加新文章只需在对应平台的 `stage-list` 里加一行，序号顺手往下排：

```html
<li><a href="文章链接" target="_blank"><span class="stage-no">02</span><span class="stage-title">文章标题</span></a></li>
```

同时 `stage-meta` 的篇数改成实际数字。改完推送到 `main`，GitHub Actions 会自动重新构建上线。

> 上山打靶，下班写码。内容散在各处，入口只留一个。