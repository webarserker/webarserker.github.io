---
title: 一天踩了十个坑：刷题站后端排序改造 + XSS 靶场七连破
date: 2026-12-29 23:30:00
tags:
  - MySQL
  - 后端开发
  - XSS
  - 靶场
  - 踩坑记录
categories:
  - 项目实战
abbrlink: sort-no-stable-order-xss-bypass
---

今天的活分两块：白天推刷题站的后端接口，晚上打 XSS 靶场。

两件事看着没关系，但踩的坑有一个共同点——**都是在跟"字符串"较劲**。SQL 里 `'w10'` 比 `'w1'` 大，HTML 里 `OnError` 和 `onerror` 是同一个东西，URL 里 `&` 和 `#` 有特殊身份。**同一个字符在不同语法层里有不同的命运**，今天所有的 bug 和绕过，都是从这儿来的。

先放一张今天的战果：

| 项目 | 状态 |
|---|---|
| 后端 `word` 表接口（目录 + 整组） | ✅ 验收通过 |
| 后端 `error_ref` 表接口（目录 + 整组） | ✅ 验收通过 |
| 表结构改造：`NOT NULL` + `sort_no` + 索引 | ✅ 已在库上执行 |
| XSS 靶场 level3 / level5 / level6 | ✅ 打穿 |
| XSS 靶场 level8 | ⚠️ 已定位原因（URL 编码吃 payload），待收尾 |
| `command_ref` / `compare_ref` 接口 | ⬜ 未开始 |

---

## 一、后端：把排序从 SQL 搬进表结构

### 起因：`w10` 排到了 `w1` 前面

刷题站的背词模块按组归类，组号是 `gid`：`w0`、`w1`、`w2` … `w14`，字段类型 `varchar`。

写目录接口时我顺手写了：

```sql
SELECT gid, title, COUNT(*) AS cnt
FROM word
GROUP BY gid, title
ORDER BY gid;
```

跑出来顺序是：

```
w0, w1, w10, w11, w12, w13, w14, w2, w3 …
```

`ORDER BY` 对字符串是**逐字符比较**：`'w1'` 和 `'w10'` 比到第三个字符时，`'w1'` 已经用完了，短的一方更小。所以在文本顺序里 `'w1' < 'w10'`。

**这不是 bug，是字符串排序的语义**——它排的是"文本顺序"，不是"编号顺序"。

### 第一反应：在 SQL 里算成数字

```sql
SELECT gid,
       SUBSTRING(gid, 2) AS 截出来的,
       CAST(SUBSTRING(gid, 2) AS UNSIGNED) AS 转成数字
FROM word
GROUP BY gid
ORDER BY 转成数字;
```

两个知识点：

1. `SUBSTRING(str, pos)` 的 **pos 从 1 开始**，`SUBSTRING('w10', 2)` = `'10'`
2. **`ORDER BY` 能用别名，`WHERE` 不能**，因为执行顺序是 `FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY`

能跑，但我不放心。因为这行 SQL 有个隐含前提：**`gid` 永远是 `w` + 纯数字**。这个前提没写在任何地方，只在我脑子里。

### 隐患：`CAST` 失败不报错，返回 0

```sql
SELECT CAST('_a' AS UNSIGNED);   -- 0
```

MySQL 的 `CAST` 很宽容，取不到数字前缀就返回 `0`，**不报错**。

于是 `w_a` 和 `w0` 的排序值都是 `0`，并列。而 MySQL 对**排序值相同的行不保证顺序**——换个执行计划、加个索引、数据挪一挪，顺序就变了。

**这才是真正会出事的地方：不是报错，是静默的顺序漂移。** 前端今天看到 A 在 B 前面，明天刷新变成 B 在 A 前面。

### 决定：把编号抽成一个字段

```sql
ALTER TABLE word ADD COLUMN sort_no int NOT NULL DEFAULT 0 COMMENT '组序号，仅用于排序';
UPDATE word SET sort_no = CAST(SUBSTRING(gid, 2) AS UNSIGNED);
ALTER TABLE word ADD INDEX idx_sort_no (sort_no);
```

`UPDATE` 执行完，Navicat 提示 `Affected rows: 295`。表里明明 328 行——

> **`Affected rows` 是"实际发生变化的行数"，不是"匹配的行数"。**
> `w0` 组那 33 行本来就是 `0`，改完还是 `0`，不算变化。`328 - 33 = 295`，对得上。

### 坑一：`sort_no` 治的是"顺序漂移"，不是"SQL 注入"

加字段时我给自己找了个理由：「站在安全角度，前端 100% 会被人注入，不加这个字段，他们传个 `w_a`，我表格就瘫痪了。」

**这个因果是错的。**

```ts
await query(`SELECT ... FROM word WHERE gid = ?`, [gid]);
//                                          ↑ 参数化，w_a 只是一个字符串值
```

`w_a` 传进来会被当成**值**去比较，查不到就返回空数组。表一行都不会坏。

**注入的防线从来是参数化 + 格式校验**，跟"表里有没有 `sort_no`"没关系。

`sort_no` 的真实价值只有三个：

| 价值 | 说明 |
|---|---|
| 顺序确定 | 不依赖 `gid` 的文本格式 |
| 顺序可调 | 想让某组排第一，改个数字，不用改名 |
| 走索引 | `int` 排序能用索引，`CAST(SUBSTRING(...))` 是函数运算，索引失效 |

### 坑二：`sort_no` 是"组序号"，不是"组内序号"

`word` 表有**两个**排序概念：

| 字段 | 作用域 | 例子 |
|---|---|---|
| `sort_no` | 组序号 | w0 组 = 0，w1 组 = 1 |
| `sort` | 组内序号 | w0 组里第 0 个词 = 0，第 1 个 = 1 |

分工：

```sql
-- 组目录：按组序号
SELECT gid, title, sort_no, COUNT(*) AS cnt
FROM word GROUP BY gid, title, sort_no
ORDER BY sort_no;

-- 组内明细：按组内序号
SELECT id, en, zh, zh_main, sort
FROM word WHERE gid = ?
ORDER BY sort, id;
```

在第二张表 `error_ref` 上我真的混了一次——**组内明细**写成了 `ORDER BY sort_no`。而 `error_ref` 的 e0 组里，每行 `sort_no` 都是 `0`。

> `ORDER BY` 一个所有行都相等的字段，**等于什么也没排**。

### 坑三：`ORDER BY` 的键必须能唯一决定顺序

现在每条 SQL 都写成 `ORDER BY sort, id`。为什么要带 `id`？

我实测了两张表组内 `sort` 是否重复：

```sql
SELECT gid, sort, COUNT(*) AS c
FROM word GROUP BY gid, sort HAVING c > 1;
```

| 表 | 组数 | 总行数 | 组内有重复 sort 的组数 |
|---|---|---|---|
| `word` | 15 | 328 | 0 |
| `error_ref` | 4 | 44 | 0 |

**全都不重复**，所以现在加不加 `, id`，结果完全一样。

那为什么还加？因为"现在不重复"是**数据凑巧干净**，不是结构保证的。哪天导入脚本漏改一行、两条记录 `sort` 撞了，顺序就开始漂移——和 `CAST('_a')` 得 0 是同一个病根。

> **`ORDER BY` 只有在排序键能唯一决定顺序时，结果才是确定的。**

加 `id` 成本为零，换来顺序永远确定。这叫**稳定排序**，不是优化，是基本要求。

这个自查 SQL 值得存下来，以后每张新表都跑一遍：

- **返回空** → 排序键唯一，带 `, id` 是保险
- **返回有行** → 排序键重复，**必须**带 `, id`

### 坑四：从代码往 Navicat 抄 SQL，必查三种残留

在 Navicat 里跑一条 SQL，报：

```
1064 - You have an error in your SQL syntax ... near ')' at line 33
```

盯了半天才发现，把代码里**函数调用的收尾括号**一起复制过来了：

```ts
await query(`SELECT ... ORDER BY sort_no`);   // ← 这个 ) 不属于 SQL
```

从 TypeScript 模板字符串往 Navicat 抄，**必查三种残留**：

| 残留 | 长相 | 后果 |
|---|---|---|
| 多余右括号 | ``ORDER BY x`);`` | `1064 near ')'` |
| 反引号 | `` `SELECT …` `` | 语法错误 |
| `?` 占位符 | `WHERE gid = ?` | `?` 只有 `query()` 认识，Navicat 不认识 |

### 顺带修掉的三个小坑

**1. 接口路径，多一个 s 都是坑**

`word` 的组目录是 `/api/words/groups`，写 `error_ref` 时我起成了 `/grouperrors`，后来又改成 `/group`（单数）。

命名不一致的代价不是难看，是**每次调用都要猜**——我自己调接口时就在 `/groups` 上碰到了 `Cannot GET`。

**2. TypeScript 类型说谎**

```ts
interface GroupsRow {
  gid: string;
  title: string;
  cnt: string;   // ❌ 实际 mysql2 返回的是 number
}
```

类型写成 `string`，编译不报错，但前端拿到 `cnt: "14"` 做加法会变成字符串拼接 `"14" + 1 = "141"`。

还有 `number` 写成 `Number`、`string` 写成 `String`——`tsc` 也不报错（`Number` 是合法类型名，指的是"Number 对象"），但类型就不对了。

**接口类型是契约，写错等于契约撒谎。**

**3. 唯一索引才是真闸门**

注册接口是"先查有没有，没有再插"：

```ts
const exist = await query('select id from sys_user where username=?', [username]);
if (exist.length > 0) return res.status(409).json({ ... });
```

这个"先查"只是**友好提示**。两个请求同时到达，都查到"没有"，然后都去插。

真正的闸门在表上：

```sql
SHOW INDEX FROM sys_user;
-- username     Non_unique=0   ← 唯一索引
-- invite_code  Non_unique=0   ← 唯一索引
```

`Non_unique=0` 就是唯一索引，第二个 `INSERT` 会抛 `ER_DUP_ENTRY`。

但**这个异常得单独处理**，否则会被 `catch` 兜成 500：

```ts
} catch (e: any) {
  if (e?.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ code: 409, message: '用户名已被占用' });
  }
  // 其他才是真的 500
}
```

---

## 二、XSS 靶场：从"闭合"到"藏词"

晚上打靶场，七关下来其实只有两条主线：**先找到注入点，再想办法让关键字活下来**。

### level3：过滤漏了单引号

回显在属性里，且用单引号包裹：

```html
<input name=keyword value='[你在这里]'>
```

服务端转义了 `<` `>` `"`（`ENT_NOQUOTES` 风格），**单引号没转**。

所以 `value='''` —— 能闭合。payload：

```
' onfocus='alert(1)' autofocus='
```

解析成三个属性：`value=''`、`onfocus='alert(1)'`、`autofocus=''`。**整条 payload 没有一个尖括号**，那些 `&lt;` `&gt;` 完全拦不住它。

### level5：只拦了 `script` 这一个词

```html
<input name=keyword value=""><scr_ipt>alert(1)</script>">
```

`<script` 被替换成 `<scr_ipt`。但浏览器能执行代码的入口不止 `script`：

```
"><img src=x onerror=alert(1)>
```

`src=x` 加载失败 → 触发 `onerror` → 执行。**一个 `script` 字样都没有**，黑名单扫不到。

### 坑：`autofocus` 不是事件属性

我一开始写了 `"><img src=x autofocus="alert(1)>`，没反应。

原因：HTML 属性分两类：

| 类型 | 例子 | 浏览器行为 |
|---|---|---|
| 普通属性 | `src` `value` `autofocus` `id` | 只当配置读，**永不执行** |
| 事件属性 | `onerror` `onload` `onclick` | 值是 JS，事件发生时执行 |

**判断法：`on` 开头才是事件。** `autofocus` 有 `auto` 但不是 `on` 开头，写 `autofocus="alert(1)"` 一个字母都不会执行。

### level6：`script` 和 `on` 都被替换，用大小写绕

```html
<input name=keyword value=""><svg><scr_ipt>alert(1)</script></svg>">
```

两个关键词都被插 `_`：`script` → `scr_ipt`，`on` → `o_n`。

破绽在于**替换区分大小写，浏览器解析不区分**：

```
"><Script>alert(1)</Script>
```

- PHP 的 `str_replace('<script', ...)` 匹配不到 `<Script` → 原样放过
- 浏览器把 `<Script>` 当 `<script>` → 正常执行

### level8：`href` + `javascript:` 协议

这一关输出在 `<a href="...">`：

```html
<a href="javascr_ipt:alert(1)">友情链接</a>
```

三个要点：

1. **`href` 是地址属性**，可以放 `javascript:` 协议，**不需要任何 `on` 事件**
2. `javascript` 这个词里**含 `script`**，会被替换掉
3. 地址属性不需要闭合引号，直接把协议塞进去就是它的值

绕过方式：把 `script` 这几个字母藏起来。

```
javascrip&#116;:alert(1)
```

`&#116;` 是字母 `t` 的 HTML 实体。服务端看到的字符串是 `javascrip&#116;:`，**凑不出连续的 `script`**；浏览器先还原实体、再解析协议，得到 `javascript:`。

> 核心思路：**让关键字在传输过程中根本不存在**，等到了浏览器才拼出来。

### 今晚最大的坑：URL 编码把 payload 吃了

用 `&#116;` 的时候，服务端收到的却是 `javascrip`——后面全没了。

原因：`&` 和 `#` 在 URL 里**有特殊身份**：

| 符号 | URL 里的身份 | 后果 |
|---|---|---|
| `&` | 参数分隔符 | 后面的内容被当成另一个参数 |
| `#` | 锚点 fragment | `#` 之后的内容**根本不发给服务器** |

所以正确做法是：**从页面输入框提交**（浏览器自动编码），或者手动编码成 `%26` `%23`：

```
keyword=javascrip%26%23116%3B%3Aalert(1)
```

> **payload 里的特殊字符，要区分「哪一种语法在解析它」。**
> SQL 里 `#` 是注释、URL 里 `#` 是锚点、HTML 里 `#` 什么都不是。URL 编码层永远发生在服务端之前——你写进去的东西，**不一定是服务端收到的**。

### 七关的过滤规则一览

| 关卡 | 过滤了什么 | 绕过方式 |
|---|---|---|
| level3 | 转义 `<` `>` `"` | 单引号没转 → 属性注入 |
| level5 | 替换 `script` | 换标签 `<img onerror>` |
| level6 | 替换 `script` + `on` | 大小写 `<Script>` |
| level8 | 在 `href` 里替换 `script` | 实体编码 + `javascript:` 协议 |

---

## 三、今天真正学到的四句话

1. **规则写进表结构，实现才敢简单。**
   `NOT NULL`、唯一索引、`sort_no`——能落到表上的约束，就别靠后端 `if` 判断，更别靠前端不传空值。代码会漏，表不会。

2. **黑名单永远输，输出编码才治本。**
   要拦的标签有几十个，还能大小写、双写、换标签、换协议、实体编码绕。唯一可靠的是把 `<` `>` `&` `"` `'` 全部转成实体，让数据永远变不成语法。

3. **先测过滤，再定 payload。**
   今天有七八发都在"猜"过滤规则。正确顺序是：**输一个探测串 → 看哪几个字符活着 → 组合 payload**，一次就能中。

4. **同一个字符，在不同语法层里命运不同。**
   `'w10' < 'w1'` 是字符串语义；`OnError` = `onerror` 是 HTML 语义；`&` 是 URL 语义。**报错信息只告诉你"哪里错"，不告诉你"哪一层在解析"。**

---

## 明天

- `command_ref`（命令速查 186 条）：`LIKE` 模糊搜索怎么参数化——`%` 必须拼在参数值里，不能拼进 SQL
- `compare_ref`（易混对比 104 条）：返回结构要"一条记录 = 一组左右对照"
- XSS level8 收尾 + level9 / level10
- `index.ts` 三处遗留：`hashPassword.length` 应为 `password.length`、调试 `console.log` 未清、`ER_DUP_ENTRY` 未转 409
