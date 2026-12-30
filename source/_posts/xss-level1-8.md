---
title: 从直接插脚本到把关键字藏进实体编码：本地 XSS 靶场 level1–8 八关通关笔记
date: 2026-12-30 12:20:00
categories:
  - 技术
  - 网络安全
tags:
  - XSS
  - 跨站脚本
  - 反射型XSS
  - HTML注入
  - javascript伪协议
  - 靶场
  - Web安全
abbrlink: xss-level1-8
cover: /images/xss-level1-8/image-20261229230048438.png
top_img: /images/xss-level1-8/image-20261229230048438.png
---

> 免责声明：本文仅用于本地授权靶场的网络安全学习与练习，严禁对任何未授权的网站、系统进行渗透测试，请遵守《网络安全法》。

这篇记录本地 XSS 靶场 level1 到 level8 的通关过程。八关打下来其实只有两条主线：**先找到输入被回显到页面的哪个位置（正文、标签属性、链接地址），再想办法让被过滤的关键字在浏览器眼里仍然成立**。下面按关卡逐个记录输出位置、过滤规则、payload 和绕过要点。

## 一、先认 XSS

**XSS（Cross Site Scripting，跨站脚本）**攻击的是用户的浏览器：后端把用户可控的输入拼进页面返回，浏览器把这段数据当成 HTML/JS 解析执行，从而在受害者浏览器里跑恶意代码。它涉及 HTML、CSS、JavaScript 三种前端语言，常见用途是窃取 Cookie 等敏感信息、篡改页面内容、伪造钓鱼页面诱导输入账号密码。

按触发方式分三类：

| 类型 | 触发方式 | 特点 |
|---|---|---|
| 反射型 | 用户输入直接回显到当前页面，需要诱导点击带 payload 的链接 | 一次性、不入库 |
| 存储型 | 恶意代码先存进数据库，其他用户查询时取出并触发 | 持久、影响面大 |
| DOM 型 | 由前端 JS 操作 DOM 时执行恶意代码，不依赖服务器返回 | 服务端日志看不到 |

本篇八关都是本地靶场的反射型入口，重点练的是**回显位置判断**和**黑名单绕过**。

## 二、八关逐关记录

### Level 1：无过滤，直接插 script

`name` 参数原样输出到页面正文，没有任何过滤，直接插入 `script` 标签即可。

```text
http://192.168.40.130:8006/level1.php?name=<script>alert(1)</script>
```

![level1：name 参数无过滤，直接弹出提示](/images/xss-level1-8/image-20261229230048438.png)

**解析**：回显位置是页面文本节点，服务端没有转义 `<` `>`，浏览器把 `<script>` 当成正常脚本解析，是最基础的 XSS。

### Level 2：回显在 input 的 value 属性里，先闭合标签

`keyword` 被输出到 `<input>` 的 `value` 属性中，先用 `"` 闭合引号、用 `>` 闭合 input 标签，再插入 `script`。

```text
http://192.168.40.130:8006/level2.php?keyword="><script>alert(1)</script>
```

![level2：闭合引号和 input 标签后插入 script](/images/xss-level1-8/image-20261229230255416.png)

**解析**：这一关的关键不是脚本本身，而是**退出当前属性和标签**。不闭合的话，`<script>` 只会变成 value 属性里的一段普通文本，浏览器不会执行。

### Level 3：尖括号被转义，用事件属性绕过

回显在单引号包裹的属性里，尖括号被转义、无法再插标签。单引号没有转义，于是用 `onclick` 事件属性触发，整条 payload 不需要尖括号。

```text
http://192.168.40.130:8006/level3.php?keyword=' onclick='alert(1)
```

![level3：单引号闭合，onclick 事件属性触发](/images/xss-level1-8/image-20261229231235696.png)

**解析**：HTML 属性分两类——`onerror`、`onload`、`onclick` 这类 **`on` 开头的事件属性**，值是 JS，事件发生时执行；`src`、`value`、`autofocus` 这类普通属性只当配置读，永不执行。尖括号被转义时，事件属性是最常用的无标签绕过入口。

### Level 4：双引号闭合，同样走事件属性

和 level3 对应，这一关用双引号包裹，用 `"` 闭合后走 `onclick`。

```text
http://192.168.40.130:8006/level4.php?keyword=" onclick="alert(1)
```

![level4：双引号闭合，onclick 事件属性触发](/images/xss-level1-8/image-20261229231548954.png)

**解析**：判断用单引号还是双引号闭合，先看回显出来的属性引号样式；事件名本身在这一关没有被拦。

### Level 5：script 被过滤，改用 javascript 伪协议

`script` 标签和事件名被过滤，`<a href>` 的 `javascript:` 伪协议不需要 `on` 事件，也不需要新的 `<script>` 标签。

```text
http://192.168.40.130:8006/level5.php?keyword="><a href=javascript:alert(1)>
```

![level5：a 标签 href 走 javascript 伪协议](/images/xss-level1-8/image-20261229233050879.png)

**解析**：`href` 是地址属性，可以放 `javascript:` 协议，点击链接时浏览器执行后面的 JS。标签入口不止 `script` 一个，被封一个就换另一个能执行代码的位置。

### Level 6：过滤只认小写，大小写混合绕过

过滤规则只替换小写的 `script`，浏览器解析标签名却不区分大小写，用 `<Script>` 混写就能躲过匹配。

```text
http://192.168.40.130:8006/level6.php?keyword="><Script>alert(1)</Script>
```

![level6：Script 大小写混合绕过小写匹配](/images/xss-level1-8/image-20261229233858918.png)

**解析**：服务端的字符串替换区分大小写，浏览器的 HTML 解析不区分大小写，两边规则不一致就留下了口子。

### Level 7：过滤只做一次替换，双写拆开关键字

过滤器只做一轮替换，把 `script` 双写拆开：输入 `scrscriptipt`，第一层被替换后剩下的字符重新拼回 `script`，让黑名单抓不到完整关键字。

```text
http://192.168.40.130:8006/level7.php?keyword="><scrscriptipt>alert(1)</scrscriptipt>
```

![level7：双写 scrscriptipt 绕单次替换](/images/xss-level1-8/image-20261229234255350.png)

**解析**：如果过滤器是"全局替换且只替换一次"，双写、拆分这类手法就能让关键字在替换后重新成型。判断依据是先看回显：被过滤的词是被删除、被插字符，还是只被处理了一遍。

### Level 8：关键字被过滤，HTML 实体编码藏起字母

`javascript` 关键字被过滤，把其中字母 `t` 换成 HTML 实体 `&#116;`（即字母 t 的数字实体）。服务端看到的字符串凑不出连续的 `script`；浏览器先还原实体、再解析协议，得到 `javascript:`。

页面输入框直接提交的 payload：

```text
javascrip&#116;:alert(1)
```

从地址栏直连时，`&` 和 `#` 在 URL 里有特殊身份（`&` 是参数分隔符，`#` 是锚点 fragment，后面内容不发给服务器），必须先 URL 编码成 `%26` `%23`：

```text
http://192.168.40.130:8006/level8.php?keyword=javascrip%26%23116%3B%3Aalert(1)
```

![level8：实体编码 t 绕关键字过滤，href 解析为 javascript 伪协议](/images/xss-level1-8/image-20261229235419669.png)

**解析**：核心思路是**让关键字在传输过程中根本不存在，等到了浏览器里才拼出来**。另外要注意，payload 里的特殊字符属于哪一层语法在解析很关键——URL 编码层永远发生在服务端之前，写进地址栏的东西不一定就是服务端收到的。

## 三、八关规则与绕过对照

| 关卡 | 回显位置 | 过滤点 | 绕过手法 | 关键 payload |
|---|---|---|---|---|
| level1 | 页面正文 | 无 | 直接插脚本 | `<script>alert(1)</script>` |
| level2 | input value 属性 | 未拦属性闭合 | 闭合引号 + 标签后插脚本 | `"><script>alert(1)</script>` |
| level3 | 单引号属性 | 尖括号被转义 | 单引号 + 事件属性 | `' onclick='alert(1)` |
| level4 | 双引号属性 | 尖括号被转义 | 双引号 + 事件属性 | `" onclick="alert(1)` |
| level5 | 可写 a 标签 | 拦 script、事件 | javascript 伪协议 | `"><a href=javascript:alert(1)>` |
| level6 | 页面正文 | 只替换小写 script | 大小写混合 | `<Script>alert(1)</Script>` |
| level7 | 页面正文 | 单次替换 script | 双写拆分 | `<scrscriptipt>alert(1)</scrscriptipt>` |
| level8 | a 标签 href | 过滤 javascript 关键字 | HTML 实体编码 + 伪协议 | `javascrip&#116;:alert(1)` |

## 四、实战思路与防御

**打靶顺序**：先输一个探测串，观察回显里哪些字符活着、哪些被转义或替换，再组合 payload。一上来就堆完整脚本，很容易在"猜过滤规则"上反复试错。

**黑名单天然打不完**：要拦的标签、事件、协议有几十个，还能靠大小写、双写、换标签、换协议、实体编码绕。真正治本的是**输出编码**——把 `<` `>` `&` `"` `'` 全部转成 HTML 实体，让数据永远变不成语法，再配合 CSP、对富文本做白名单过滤。

**两条容易记混的判断**：

- 属性名 `on` 开头才是事件属性，`autofocus` 不是事件，写成 `autofocus="alert(1)"` 不会执行；
- 伪协议走 `href` 时不需要事件属性，地址本身就是可执行入口。

以上八关均在本地授权靶场完成，未接触任何真实系统。
