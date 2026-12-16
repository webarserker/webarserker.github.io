---
title: MySQL 聚合查询报 1140 / 1055？把 ONLY_FULL_GROUP_BY 这个"错答案"守护者讲透
date: 2026-12-16 23:20:00
categories:
  - 技术
  - 数据库
tags:
  - MySQL
  - SQL
  - 聚合查询
  - 踩坑记录
abbrlink: mysql-group-by-only-full-group-by
---

> 本文围绕 `select 普通列, max(列) from 表` 这类聚合查询，讲清 1140 / 1055 两个报错码为什么是同一个机制（`ONLY_FULL_GROUP_BY`），为什么非严格模式返回的"错答案"比报错更危险，再给出四种合法写法、严格模式怎么开，最后附上自查清单和口诀。

## 一、先说现象

写了一句"查最贵的书"的 SQL：

```sql
select bookname, max(price) from book;
```

MySQL 5.6 报了：

```
1140 - Mixing of GROUP columns (MIN(),MAX(),COUNT(),...) with no GROUP columns
is illegal if there is no GROUP BY clause
```

MySQL 8.0 报的是：

```
1055 - Expression #1 of SELECT list is not in GROUP BY clause and contains
nonaggregated column 'school_test.book.bookname' which is not functionally
dependent on columns in GROUP BY clause; this is incompatible with
sql_mode=only_full_group_by
```

**同一个问题，两个报错码。** 这篇就把它讲透。

---

## 二、一句话结论

你让 MySQL 干了两件互相矛盾的事：

- `max(price)` —— 从"一堆值"里算出"一个值"；
- `bookname` —— 一个普通列，它不知道该取哪一行。

**没有 `GROUP BY` 告诉它"按什么分组"，它就没法回答"这一行的 bookname 配哪个 price"。**

---

## 三、先把环境复现出来

```sql
create database if not exists demo_group default charset utf8mb4;
use demo_group;

create table book(
    id int auto_increment primary key,
    bookname varchar(30) not null unique,
    author varchar(50) not null,
    price decimal(10,2) not null default 0.00,
    pnum int not null default 0
) engine=innodb default charset=utf8mb4;

insert into book(bookname, author, price, pnum) values
('三体',     '刘慈欣',   45.80, 12),
('活着',     '余华',     28.50,  8),
('百年孤独', '马尔克斯', 55.00,  3),
('围城',     '钱钟书',   32.80,  0),
('白夜行',   '东野圭吾', 46.60,  9);
```

现在跑：

```sql
select bookname, max(price) from book;
```

直接报 1140（5.6 / 5.7）或 1055（8.0）。

---

## 四、打开严格模式之前，它会给你一个"错答案"

这里有个更危险的阶段：**MySQL 5.6 默认没有开 `ONLY_FULL_GROUP_BY`**。

关掉它，同样的 SQL 不报错，返回：

| bookname | max(price) |
|---|---|
| 三体 | 55.00 |

**55.00 是《百年孤独》的价格，但书名给的是《三体》。**

两个值各自都对，拼在一起毫无意义 —— 因为 MySQL 在非严格模式下**随便挑了一行**填 `bookname`。

### 打个比方

> 你问："我们班最高分是多少？"
> 再问："我们班第一个到教室的人叫什么？"
>
> MySQL 答："**张三，最高分 98 分。**"

张三考了多少？没说。98 分是谁考的？也不是张三。

### 为什么这个"错答案"更可怕

- 不报错，你以为对；
- 换一天、换个索引、删掉一条数据，"随便挑的那一行"就变了，结果跟着变；
- 上线后数据对不上，回头排查要从几百条 SQL 里找。

**报错是好事，静默出错才是灾难。**

---

## 五、正确写法（四种思路）

### 写法一：只要最高价，不要书名

```sql
select max(price) as 最高价 from book;
```

| 最高价 |
|---|
| 55.00 |

### 写法二：要书名，用子查询（推荐）

```sql
select bookname, price
from book
where price = (select max(price) from book);
```

| bookname | price |
|---|---|
| 百年孤独 | 55.00 |

**优势：如果有多本书并列最高价，它们会全部返回。**

### 写法三：排序取第一条

```sql
select bookname, price from book order by price desc limit 1;
```

**简单，但并列最高时只返回一条。**

### 写法四：真的想按书名分组统计（合法）

```sql
select bookname, max(price) from book group by bookname;
```

这句**不报错**，因为 `bookname` 在 `group by` 里。

但它回答的是"**每本书各自多少钱**"，不是"最贵的是哪本" —— 每行只有一个书名，`max` 就是它自己的价。

**语法合法 ≠ 逻辑正确，看清需求再写。**

---

## 六、1140 和 1055 的区别

| 版本 | 报错码 | 特点 |
|---|---|---|
| MySQL 5.6 / 5.7 | **1140** | 提示简略：聚合列与普通列混用，缺少 GROUP BY |
| MySQL 8.0 | **1055** | 提示详细，还会指出"不满足函数依赖" |

**本质是同一个机制：`sql_mode` 里的 `ONLY_FULL_GROUP_BY`。**

---

## 七、怎么确认和开启严格模式

### 查看当前设置

```sql
select @@sql_mode;
```

如果结果里**没有** `ONLY_FULL_GROUP_BY`，说明校验关着，危险。

### 临时开启（当前会话）

```sql
set session sql_mode='ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';
```

### 全局开启（新连接生效）

```sql
set global sql_mode='ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';
```

> ⚠️ `set session` 一断开就失效；`set global` 只对新连接生效；两者重启都可能丢。

### 永久生效：写进配置文件

```ini
[mysqld]
sql_mode=ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION
```

改完重启 MySQL。

---

## 八、同一家族的其他"静默坑"

`ONLY_FULL_GROUP_BY` 只是其中一条，SQL 里还有一堆不报错但算错的地方：

| 写法 | 你以为 | 实际 |
|---|---|---|
| `select 列, max(列) from 表` | 最贵那行的信息 | 随便一行的列 + 最大值 |
| `sum(price)` 全为 NULL | 0 | **NULL** |
| `avg(price)` 有 NULL | 按总行数除 | **忽略 NULL**，分母变小，均价偏高 |
| `count(列)` | 总行数 | **只数非 NULL 的** |
| `delete from 表` | 删一条 | 删全部 |

防护写法：

```sql
select ifnull(sum(price), 0) as 总价 from book;
select count(*) as 总行数, count(price) as 有价的行数 from book;
```

---

## 九、三条自查清单

```text
① select 里的每个列：在 group by 里？还是被聚合函数包着？
② 聚合遇到 NULL 会怎样？count / sum / avg 的结果符合预期吗？
③ update / delete 有 where 吗？条件先用 select 验过吗？
```

---

## 十、面试可以这么答

**问：遇到过 1055 报错吗？**

> 遇到过。本质是 `sql_mode` 开了 `ONLY_FULL_GROUP_BY`，`select` 里出现了既不在 `group by`、又没被聚合函数包裹的列。
> MySQL 5.6 / 5.7 报 1140，8.0 报 1055，是同一个机制。
> 修复思路是把非聚合列放进 `group by`，或者改用子查询拿具体行，实在不需要分组就干脆不写 `group by`。
> 早期 5.6 默认没开这个校验，会返回一个"随便挑一行"的错答案，比报错更危险，所以生产环境建议开启严格模式。

---

## 十一、口诀

> **聚合函数只吃"一堆值"，吐"一个值"。**
> **旁边跟一个普通列，它就不知道取哪行了，随便挑一行给你。**
> **要具体那行，先用子查询找值，再拿值查行。**
> **开 `ONLY_FULL_GROUP_BY`，让错误当场暴露。**
> **`sum` 遇 NULL 不返回 0，`count(列)` 不算 NULL。**

---

## 参考

- MySQL 官方文档：`Server SQL Modes` → `ONLY_FULL_GROUP_BY`
- MySQL 官方文档：`GROUP BY` 与聚合函数处理规则
