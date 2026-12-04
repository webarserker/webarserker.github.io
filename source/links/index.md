---
title: 文章地图
type: page
top_img: /img/cover-everest.jpg
comments: false
---

同一篇内容，多个阵地。这里集中放我在各平台的发布入口和文章索引，一处跳转，不用到处翻。

## 发布阵地

<div class="link-grid">
  <a class="link-card" href="https://webarserker.github.io/" target="_blank" rel="noopener">
    <span class="link-card-name">本站 · 上山打靶，下班写码</span>
    <span class="link-card-desc">Hexo + Butterfly 主站，长文与完整教程首发地</span>
  </a>
  <a class="link-card" href="https://github.com/webarserker" target="_blank" rel="noopener">
    <span class="link-card-name">GitHub</span>
    <span class="link-card-desc">站点源码、靶场实验仓库与踩坑记录</span>
  </a>
  <a class="link-card" href="https://blog.csdn.net/webimmortal" target="_blank" rel="noopener">
    <span class="link-card-name">CSDN</span>
    <span class="link-card-desc">教程类长文的同步发布地</span>
  </a>
  <a class="link-card" href="https://juejin.cn/post/7714906316322865195" target="_blank" rel="noopener">
    <span class="link-card-name">稀土掘金</span>
    <span class="link-card-desc">技术文章的掘金分发，前端与安全并重</span>
  </a>
  <a class="link-card" href="https://www.cnblogs.com/" target="_blank" rel="noopener">
    <span class="link-card-name">博客园</span>
    <span class="link-card-desc">技术随笔与读书笔记的备份阵地</span>
  </a>
</div>

## 文章索引

按发布时间倒序。同一篇文章如果在多个平台发布，会分多行列出。

| 日期 | 标题 | 平台 | 链接 |
| --- | --- | --- | --- |
| 2026-12-03 | Windows 搭建 DVWA 靶场完整教程（含 2 种数据库方案） | 本站 | [阅读](https://webarserker.github.io/2026/12/03/dvwa-setup-tutorial/) |
| 2026-12-03 | Windows 搭建 DVWA 靶场完整教程（含 2 种数据库方案） | CSDN | [阅读](https://blog.csdn.net/webimmortal/article/details/171817358) |
| 2026-12-03 | Windows 搭建 DVWA 靶场完整教程（含 2 种数据库方案） | 掘金 | [阅读](https://juejin.cn/post/7714906316322865195) |

## 怎么维护

这个页面就是一份普通 Markdown，加新内容只需两步：

1. 打开 `source/links/index.md`，在「文章索引」表格末尾加一行：`| 日期 | 标题 | 平台 | [阅读](链接) |`
2. 提交推送到 `main` 分支，GitHub Actions 会自动重新构建上线，一两分钟后刷新即可。

新增平台时，在「发布阵地」的 `link-grid` 里复制一个 `link-card` 块，改掉名字、描述和链接就行。

> 上山打靶，下班写码。内容散在各处，入口只留一个。