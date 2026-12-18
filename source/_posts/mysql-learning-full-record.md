---
title: 从 0 到实战：MySQL 学习全记录（查询 · 索引 · 事务 · 锁 · 备份 · 权限 · 安全视角）
date: 2026-12-18 23:30:00
categories:
  - 技术
  - 数据库
tags:
  - MySQL
  - SQL
  - 索引
  - 事务
  - 备份恢复
  - 最小权限
  - 网安视角
abbrlink: mysql-learning-full-record
---

> 永久链接：https://www.webarserker.com/2026/12/18/mysql-learning-full-record/

> 本文是从单表查询一路练到权限管理、备份恢复的完整学习笔记，包含每一关的写法、踩过的报错、易错点，以及从网安视角看到的攻击面与防御。适合复习，也可作为后续项目开发的数据库底子参考。

---

## 目录

- [一、环境与练习数据](#一环境与练习数据)
- [二、单表查询与基础约束](#二单表查询与基础约束)
- [三、聚合查询：GROUP BY 与 HAVING](#三聚合查询group-by-与-having)
- [四、多表连接 JOIN](#四多表连接-join)
- [五、子查询四类](#五子查询四类)
- [六、索引与 EXPLAIN](#六索引与-explain)
- [七、事务](#七事务)
- [八、锁](#八锁)
- [九、备份与恢复](#九备份与恢复)
- [十、权限管理](#十权限管理)
- [十一、综合查询：UNION 与分组取首](#十一综合查询union-与分组取首)
- [十二、网安视角专题](#十二网安视角专题)
- [十三、报错码大全](#十三报错码大全)
- [十四、踩坑实录（按做题顺序）](#十四踩坑实录按做题顺序)
- [十五、后续深化清单](#十五后续深化清单)
- [十六、口诀速查](#十六口诀速查)

---

## 一、环境与练习数据

### 1.1 环境信息

| 项 | 值 |
|---|---|
| 容器名 | `quiz-mysql` |
| 镜像 | `mysql:5.6.46`（InnoDB） |
| 端口映射 | `0.0.0.0:3308 -> 3306` |
| 账号 / 密码 | `root` / `123456` |
| 练习库 | `school_test`、`quiz_db` |
| 旧容器 | `mysql56`（3307，已存在，不要动） |
| 连接方式 | Navicat：`192.168.40.10:3308` |

> 注意：本机另有已退出的 `tomcat`、`mysql156` 容器，练习时不要误操作。

### 1.2 练习表结构

#### `book`（图书表）

| 字段 | 说明 |
|---|---|
| `id` | 主键、自增 |
| `bookname` | 书名 |
| `author` | 作者 |
| `price` | 价格 `decimal(10,2)` |
| `pnum` | 库存 |
| `bookstats` | 状态（1 / 0） |

示例数据：三体 / 刘慈欣 / 45.8 / 库存 12；三体Ⅱ / 刘慈欣 / 52 / 3；围城 / 钱钟书 / 32.8 / 0；活着 / 余华 / 28.5 / 8；白夜行 / 东野圭吾 / 46.6 / 9；百年孤独 / 马尔克斯 / 55 / 3；盗墓笔记 / 南派三叔 / 39.9 / 5。

#### `reader`（读者表）

| 字段 | 说明 |
|---|---|
| `id` | 主键 |
| `rname` | 姓名 |
| `sex` | 性别（1 / 0） |
| `created_at` | 注册时间 |

数据：1 张三、2 李四、3 王五、4 赵六。**赵六刻意没有借阅记录**，用来验证 `left join` 与 `not exists`。

#### `borrow`（借阅记录表）

| 字段 | 说明 |
|---|---|
| `id` | 借阅记录编号（主键） |
| `reader_id` | 读者编号，关联 `reader.id` |
| `book_id` | 图书编号，关联 `book.id` |
| `borrow_date` | 借阅时间 |

数据：(reader_id 1, book_id 3)、(1, 7)、(2, 8)、(3, 12)。

#### `account`（账户表，事务演示用）

| 字段 | 说明 |
|---|---|
| `id` | 主键 |
| `name` | 户名 |
| `balance` | 余额 `decimal(10,2)` |

> 曾把列名 `balance` 拼成 `banlace`，不影响运行但建议改回正确拼写。

---

## 二、单表查询与基础约束

### 2.1 常用查询骨架

```sql
select 列名 from 表名 where 条件 order by 排序列 desc/asc limit 条数;
```

### 2.2 字段类型选型

| 类型 | 适用 |
|---|---|
| `int` | 整数、编号 |
| `tinyint(1)` | 布尔 / 状态位 |
| `varchar(n)` | 短字符串 |
| `text` | 长文本（注意：`text` 不能设默认值，报 1101） |
| `decimal(10,2)` | 金额，避免用 `float` 存钱 |
| `datetime` | 时间；默认值用 `current_timestamp` |

### 2.3 约束

- `primary key`：主键，唯一且非空
- `auto_increment`：自增
- `not null`：必填
- `default`：默认值
- `unique`：唯一约束
- 保留字做字段名要加反引号，如 `` `explain` ``

### 2.4 易错点

- `''`（空字符串）和 `NULL` 是两回事；`NULL` 不参与普通比较。
- `count(列)` 只统计非 NULL；`count(*)` 统计总行数。
- `sum` / `avg` 遇到 NULL：`sum` 忽略 NULL，结果可能不是 0；`avg` 忽略 NULL 会让分母变小、均价偏高。需要兜底：

```sql
select ifnull(sum(price), 0) as 总价 from book;
```

---

## 三、聚合查询：GROUP BY 与 HAVING

### 3.1 聚合函数

| 函数 | 作用 |
|---|---|
| `count(*)` | 行数 |
| `sum(列)` | 求和 |
| `avg(列)` | 平均值 |
| `max(列)` / `min(列)` | 最大 / 最小 |

### 3.2 分组与过滤顺序

```sql
select author, sum(pnum) as total_pnum
from book
group by author
having sum(pnum) > 5;
```

执行顺序：`from` → `where` → `group by` → `having` → `select` → `order by`。

- `where`：分组前过滤行，**不能用聚合函数**
- `having`：分组后过滤组，可以用聚合函数

### 3.3 裸列违规（1140 / 1055）

`select` 里出现的每一列，要么在 `group by` 里，要么被聚合函数包裹，否则就是裸列违规。

- MySQL 5.6 / 5.7 报 **1140**
- MySQL 8.0 报 **1055**（`ONLY_FULL_GROUP_BY`）

**危险场景：** 老版本关掉严格模式时不报错，但会“随便挑一行”填普通列，给出一个看起来正常、实际错配的结果。**报错是好事，静默出错才是灾难。**

### 3.4 常见错法对照

| 错法 | 问题 | 改法 |
|---|---|---|
| `where count(*) >= 2` | 聚合函数写进 where | 改 `having count(*) >= 2`（1111） |
| `group by 本数` | 用别名分组，识别不到 | 改 `group by author`（1054） |
| `having pnum > 5` | 裸列，不是聚合结果 | 改 `having sum(pnum) > 5` |
| `group by bookstats, price` | 分组粒度被切碎，语义错 | 按真实统计粒度分组 |
| `select * group by bookstats` | 大量裸列 | 只留分组列与聚合列 |

### 3.5 查看 / 开启严格模式

```sql
select @@sql_mode;
```

结果里应包含 `ONLY_FULL_GROUP_BY`。生产环境建议开启，让错误当场暴露。

---

## 四、多表连接 JOIN

### 4.1 三种连接

| 写法 | 含义 |
|---|---|
| `inner join`（即 `join`） | 只保留两表都匹配上的行 |
| `left join` | 保留左表全部，右表匹配不上补 NULL |
| `right join` | 保留右表全部；`A left join B` 等价 `B right join A` |

> 实战统一用 `left join`，`right join` 很少用。

### 4.2 两表连接

```sql
select b.bookname, br.book_id
from borrow br
join book b on br.book_id = b.id;
```

### 4.3 三表连接：读者 → 借阅 → 图书

```sql
select r.rname, b.bookname
from reader r
join borrow br on r.id = br.reader_id
join book b on br.book_id = b.id;
```

### 4.4 踩坑：关联字段写错会整表错位

新手容易把连接条件写成 `reader.id = borrow.id`——`borrow.id` 是借阅记录编号，不是读者编号。正确写法是：

```sql
on r.id = br.reader_id
```

两个编号数字范围巧合接近时，第一行看似正确，实际全部错位。**关联字段一定要看清是“哪张表的哪个编号”。**

### 4.5 LEFT JOIN 与 NULL 传播

- 左表保留，右表匹配不上时右侧字段全为 `NULL`。
- NULL 会沿连接链传播：`left join` 之后再 `inner join`，前面的 `left` 可能被抵消。
- 筛“没有关联记录”的行：

```sql
-- 找没借过书的读者
select r.rname
from reader r
left join borrow br on r.id = br.reader_id
where br.id is null;
```

### 4.6 NULL 判断要点

- 判断空值用 `is null` / `is not null`，**不能用 `= null`**。
- `NULL` 是“未知”，任何与 NULL 的普通比较结果都是 `unknown`，不等于 false。
- `0` 和 `NULL` 是两回事。

### 4.7 关联查询字段必须带表前缀

多表存在同名字段（如 `id`）时，不写前缀会报 **1052 字段歧义**。规范写法：`r.id`、`br.reader_id`。

---

## 五、子查询四类

### 5.1 标量子查询（返回单个值）

放在 `where` 后，返回一行一列：

```sql
select bookname, price
from book
where price > (select avg(price) from book);
```

### 5.2 列子查询（返回一列）

配合 `in`，返回多行一列：

```sql
select bookname from book
where id in (select book_id from borrow);
```

### 5.3 表子查询（返回一张临时表）

接在 `from` 后面，**派生表必须起别名**：

```sql
select author, total_pnum
from (
    select author, sum(pnum) as total_pnum
    from book
    group by author
) t
where total_pnum > 5;
```

要点：

- 临时表别名 `t` 不能漏，否则报 **1248**。
- 内层聚合列要起别名，外层才能引用。
- 外层筛的是内层别名，不是原始裸列。

### 5.4 EXISTS / NOT EXISTS

判断子查询结果集是否非空：

```sql
-- 没借过书的读者
select r.rname
from reader r
where not exists (
    select 1
    from borrow br
    where br.reader_id = r.id
);
```

要点：

- `exists` 不关心选哪一列，`select 1` 是占位符；选 `*` 也行。
- 内层引用外层 `r.id`，属于**相关子查询**：外层换一行，内层重新判断一次。
- `not exists` 与 `left join ... where br.id is null` 等价。

### 5.5 等价写法对照

| 需求 | 写法 A | 写法 B |
|---|---|---|
| 没借书的读者 | `left join` + `is null` | `not exists` |
| 查匹配上的数据 | `join` | `in` / `exists` |

### 5.6 什么时候用哪种

- **只问“有没有”**：用 `exists`，不带出从表数据，不产生重复行。
- **要带出从表字段**：用 `join`。

---

## 六、索引与 EXPLAIN

### 6.1 为什么需要索引

索引相当于书的目录：按索引列直接定位，不必一行行全表扫描。没有索引时，数据库只能逐行比对，即 `type=ALL` 全表扫描。

### 6.2 索引类型

| 类型 | 作用 | 典型场景 |
|---|---|---|
| 普通索引 `index` | 加速查询 | 分类、作者、状态 |
| 唯一索引 `unique` | 加速 + 约束列值不重复 | 用户名、邮箱、手机号 |
| 联合索引 | 多列打包一个索引 | 条件同时带多列 |
| 主键索引 | 自带，聚簇索引 | 主键 |

### 6.3 创建索引

```sql
-- 普通索引
create index idx_author on book(author);

-- 唯一索引
create unique index idx_rname on reader(rname);

-- 联合索引
create index idx_ba on book(bookstats, author);
```

唯一索引插入重复值报 **1062**；唯一索引列可以为 `NULL`，多个 `NULL` 不算重复。

### 6.4 最左前缀原则

联合索引 `(bookstats, author)` 先排 `bookstats`，再在内部排 `author`：

| 查询条件 | 能否用上索引 |
|---|---|
| 只带 `bookstats` | 能 |
| 带 `bookstats + author` | 能 |
| 只带 `author` | 不能（跳过最左列） |

> 联合索引从最左列开始用，左边断了右边用不上。

### 6.5 EXPLAIN 看执行计划

```sql
explain select * from book where author='余华';
```

重点四列：

| 列 | 含义 | 关注 |
|---|---|---|
| `type` | 访问类型 | `ALL` 全表扫最差；`ref` 索引定位；`const` 主键/唯一索引命中 |
| `key` | 实际用上的索引 | `Null` 表示没用索引 |
| `possible_keys` | 候选索引 | 理论上可用的有哪些 |
| `rows` | 预估扫描行数 | 越小越好 |

辅助列：`key_len` 判断联合索引用到了第几列；`Extra` 如 `Using where`、`Using index condition`（索引下推）。

`type` 从差到好：

```
system > const > eq_ref > ref > index > ALL
```

### 6.6 实战要点

- **低基数列**（只有两三个取值，如状态位）区分度差，放联合索引最左效果差。
- 小数据量优化器可能觉得全表扫更便宜，即使建了索引也不走索引，这是正常现象。
- `possible_keys` 是候选，`key` 是最终选择；优化器按成本选，不一定是你建的那个。
- 更新语句的 where 条件要走索引，否则可能锁放大（见第八节）。

### 6.7 待深化

覆盖索引、回表、索引下推细节，等项目里遇到慢查询再结合 `explain` 补。

---

## 七、事务

### 7.1 什么是事务

把一组操作捆成一个整体：**要么全部成功，要么全部回滚，不允许停在一半。**

经典例子：转账——扣款与入账必须同时成功或同时撤销，不能出现“钱扣了、对方没收到”的烂账。

### 7.2 ACID

| 特性 | 英文 | 含义 |
|---|---|---|
| 原子性 | Atomicity | 不可分整体，全做或全不做 |
| 一致性 | Consistency | 事务前后数据整体一致（转账前后总额不变） |
| 隔离性 | Isolation | 并发事务互不干扰 |
| 持久性 | Durability | 提交后永久保存，宕机不丢 |

### 7.3 事务命令

```sql
begin;            -- 开启事务（或 start transaction）
-- 若干 update / insert / delete
commit;           -- 提交，永久生效
rollback;         -- 回滚，撤销未提交的改动
```

要点：

- `begin` 后、`commit` 前的改动处于未提交状态，`rollback` 可撤销。
- 一旦 `commit` 落盘，就不能再用 `rollback` 撤。
- 演示环境：MySQL InnoDB 支持事务，MyISAM 不支持。

### 7.4 并发读问题

| 问题 | 成因 | 感受 |
|---|---|---|
| 脏读 | 读到对方未提交的数据，对方后来回滚 | 读到作废的脏数据 |
| 不可重复读 | 同一行被对方 update 并提交，两次读值不同 | 同一行值前后不一样 |
| 幻读 | 对方 insert/delete 符合条件的行，两次查行数不同 | 行数凭空多/少 |

区分：**不可重复读是改行（update），幻读是增减行（insert/delete）。**

### 7.5 四个隔离级别（从低到高）

| 隔离级别 | 脏读 | 不可重复读 | 幻读 |
|---|---|---|---|
| 读未提交 `Read Uncommitted` | 会 | 会 | 会 |
| 读已提交 `Read Committed` | 防住 | 会 | 会 |
| 可重复读 `Repeatable Read` | 防住 | 防住 | InnoDB 靠间隙锁基本防住 |
| 串行化 `Serializable` | 防住 | 防住 | 防住 |

- MySQL InnoDB 默认就是 **`Repeatable Read`**。
- 隔离级别越高越安全，但并发性能越低；`Serializable` 排队执行，生产很少用。

查看当前级别（5.6）：

```sql
show variables like 'tx_isolation';
-- 8.0 字段名为 transaction_isolation
```

---

## 八、锁

### 8.1 锁的作用

并发改同一批数据时，保证同一时刻只有一个事务能改特定数据，避免互相覆盖。

### 8.2 锁粒度

| | 表锁 | 行锁 |
|---|---|---|
| 范围 | 整张表 | 某一行 / 几行 |
| 并发 | 低 | 高 |
| 使用方 | MyISAM | InnoDB 默认行锁 |

### 8.3 行锁类型

| 锁 | 别名 | 触发 | 别人能干什么 |
|---|---|---|---|
| 共享锁 `S` | 读锁 | `select ... lock in share mode` | 能读，不能改 |
| 排他锁 `X` | 写锁 | `update/delete/insert` 自动加 | 不能改，按规则不能读 |

兼容关系：S 与 S 兼容；S 与 X、X 与 X 冲突排队。

### 8.4 间隙锁

可重复读级别下，为防幻读，在索引记录之间的间隙加锁，阻止别的事务往缝隙插新行。

### 8.5 死锁

两个事务互相攥着对方需要的锁，互等卡死。InnoDB 有死锁检测，会回滚其中一方打破僵局。

避免习惯：事务尽量短、加锁顺序固定、更新语句走索引。

### 8.6 关键实战：行锁依赖索引

> **where 条件走索引，才锁对应行；没走索引，会扫全表，锁大量行，接近表锁。**

所以更新/删除语句的过滤条件尽量带上有索引的列，否则并发一上来锁范围被放大，别人全卡住。

---

## 九、备份与恢复

### 9.1 备份类型

| 类型 | 工具 | 特点 |
|---|---|---|
| 逻辑全量备份 | `mysqldump` | 导出 SQL 文本，跨版本方便，适合中小库 |
| 物理备份 | `xtrabackup` | 直接拷数据文件，大库快 |
| 增量备份 | 靠 `binlog` | 记录全量之后的每笔变更，可恢复到任意时间点 |

### 9.2 导出（逻辑备份）

```bash
# 整库导出
docker exec quiz-mysql mysqldump -uroot -p123456 school_test > /root/backup.sql

# 单表导出
docker exec quiz-mysql mysqldump -uroot -p123456 school_test account > account.sql
```

常用参数：

| 参数 | 作用 |
|---|---|
| `--single-transaction` | InnoDB 一致性快照，导出不锁表（生产推荐） |
| `--no-data` | 只导结构，不导数据 |
| `--routines` | 一并导出存储过程 / 函数 |

### 9.3 恢复

```bash
docker exec -i quiz-mysql mysql -uroot -p123456 school_test < /root/backup.sql
```

注意：

- 恢复用 `mysql`，不是 `mysqldump`。
- `docker exec` 的 `-i` 不能少，否则 `<` 重定向进不去容器。
- `<` 是读文件入库，与导出的 `>` 方向相反。

### 9.4 命令位置：SQL 与系统命令分清

| 类型 | 在哪跑 | 例子 |
|---|---|---|
| SQL 语句 | Navicat 查询窗口 | `select`、`insert`、`begin` |
| 系统命令 | 终端 shell | `mysqldump`、`mysql`、`docker` |

`mysqldump` 是操作系统命令行工具，在 Navicat 查询窗口敲会报 1064；`>` 是 shell 重定向，SQL 里没有这个语法。

### 9.5 容器名 / 库名 / 表名分清

```bash
docker exec quiz-mysql mysqldump -uroot -p123456 school_test > backup.sql
```

| 片段 | 层次 |
|---|---|
| `quiz-mysql` | 容器名（Docker 盒子） |
| `school_test` | 数据库 |
| `account` 等 | 表 |

`docker ps` 的 `NAME` 列是容器名；Navicat 左侧列表才是库和表。

### 9.6 备份文件位置

`>` 重定向由宿主机 shell 解析，文件落在**宿主机当前目录**，不在容器内部。进容器 `ls` 看不到宿主机文件，要 `exit` 退出后再找。

### 9.7 废备份识别

**0 字节文件不能用来恢复。** 导出后先 `ls -lh` 看大小；若 `mysqldump` 因库名、密码问题失败，报错走 stderr、stdout 为空，文件就是 0 字节。

### 9.8 备份策略

- 定期全量（每天 / 每周）+ binlog 增量；
- 备份异地 / 离线留存，别和库放同一台机器；
- 定期恢复演练：能真恢复才算备份有效；
- 生产恢复前，先把当前现状再备一份，避免覆盖到没退路。

### 9.9 安全视角（详见第十二节）

备份文件含整库数据、表结构，甚至注释里的账号密码，是高价值目标：不能放 Web 目录、不能被 URL 下载、权限收紧、敏感备份加密。

---

## 十、权限管理

### 10.1 为什么分账号

`root` 是超级管理员。业务程序若也用 root 连库，一旦被注入或打穿，对方直接拿到整库最高权限。要给应用开独立低权账号，只给干活必需的权限。

### 10.2 账号 = 用户名 + host

```
'app'@'localhost'      只能本机连
'app'@'%'               任意主机
'app'@'192.168.40.%'    只允许内网网段
'app'@'127.0.0.1'       只允许本机回环
```

`'app'@'localhost'` 与 `'app'@'%'` 是两个不同账号，别混。

### 10.3 常用命令（SQL，Navicat 可跑）

```sql
-- 查看用户
select user, host from mysql.user;

-- 创建用户
create user 'app'@'%' identified by 'App@123456';

-- 授权（库级：增删改查）
grant select, insert, update, delete on school_test.* to 'app'@'%';
flush privileges;

-- 查看权限
show grants for 'app'@'%';

-- 回收权限
revoke delete on school_test.* from 'app'@'%';
flush privileges;

-- 删除用户
drop user 'app'@'%';
```

### 10.4 权限层级

| 写法 | 范围 |
|---|---|
| `*.*` | 全局，所有库所有表 |
| `school_test.*` | 整个库 |
| `school_test.account` | 单张表 |

### 10.5 最小权限原则

- 业务账号只给用到的权限，不给 `drop`、`alter`、`grant`、`file`。
- 高危权限严控：

| 权限 | 风险 |
|---|---|
| `FILE` | 读服务器文件、可能写文件 getshell |
| `SUPER` | 超级操作、改配置、杀进程 |
| `GRANT` | 能给自己再授权限 |
| `DROP / ALTER` | 删表改结构 |

- 不同应用、不同环境用不同账号，避免一个被打穿连带全部。
- host 按环境限制，生产别图省事全用 `%`；数据库端口不要随便暴露公网。
- 定期 `show grants` 审计，不用 / 离职账号及时删除；密码用强口令，别写进代码、配置注释或备份文件。

### 10.6 报错对照

| 报错 | 原因 |
|---|---|
| 1141 | 用户不存在就查权限 / 授权（host 或名字写错） |
| 1396 | 重复创建已存在用户 |

---

## 十一、综合查询：UNION 与分组取首

### 11.1 UNION 合并结果集

把多条查询结果纵向拼成一张表：

```sql
select rname as name from reader
union
select bookname from book;
```

规则：

- 两边列数必须相同；对应列类型兼容；结果列名取第一条；`order by` 放最后。
- `union`：合并后去重；`union all`：不去重，性能更好。
- 两边本来就没有重复值时，两者结果一模一样；确定无重复就用 `union all`，省一次排序。

### 11.2 分组取每组第一条

需求示例：找出每个作者库存最多的书。

#### 方案一：表子查询 + join（直观）

```sql
select b.author, b.bookname, b.pnum
from book b
join (
    select author, max(pnum) as max_pnum
    from book
    group by author
) t on b.author = t.author and b.pnum = t.max_pnum;
```

#### 方案二：相关子查询（where 里套 max，不用临时表）

```sql
select author, bookname, pnum
from book b
where pnum = (
    select max(pnum) from book where author = b.author
);
```

#### 方案三：自连接（book 连自己）

```sql
select b1.author, b1.bookname, b1.pnum
from book b1
left join book b2
  on b1.author = b2.author
  and (b1.pnum < b2.pnum
       or (b1.pnum = b2.pnum and b1.id > b2.id))
where b2.author is null;
```

思路：找不到同作者里库存更高（或库存相同但 id 更小）的书，自己就是留下的那条。

#### 为什么不能纯 group by 带明细

```sql
select author, bookname, max(pnum) from book group by author;  -- ❌
```

`max(pnum)` 是对的，但 `bookname` 是裸列，MySQL 随机挑一行书名，不保证是最大值那本，书名错配。

### 11.3 并列最大值

若同作者两本书库存并列最大，等值匹配两条件都成立，**两种方案都会把并列的都列出来**：

- 需求是“所有达到最大值的书”：正确。
- 需求是“每组只留一条”：需要加排序裁判（如 id 小优先）打破并列。

### 11.4 窗口函数预告（MySQL 8.0+）

5.6 不支持窗口函数。升到 8.0 后分组取第一名可以一句话写：

```sql
select author, bookname, pnum
from (
    select author, bookname, pnum,
           row_number() over (
               partition by author
               order by pnum desc, id asc
           ) rn
    from book
) t
where rn = 1;
```

- `partition by`：分组；`order by`：组内排序；`row_number()`：组内排名。
- 并列想都保留用 `rank()`。

---

## 十二、网安视角专题

> 事务和锁保的是“数据一致性”，本身不是安全防线；注入、越权属于应用 / 安全层。下面是数据库相关的攻击面与防御。

### 12.1 竞态条件（Race Condition）

**多个请求同时抢同一份数据，靠先后顺序才有正确结果，攻击者钻时间差。**

典型模式 **TOCTOU**（检查时刻 → 使用时刻，中间有空窗）：

```
① 读余额判断够扣
② 并发请求也读到同一个值
③ 扣钱 → 超扣 / 超卖 / 重复兑换
```

常见场景：余额提现 / 转账、优惠券 / 积分兑换、库存秒杀、重复打卡签到。

防御手段：

| 手段 | 做法 |
|---|---|
| 原子更新 | 判断与扣减合成一条 SQL：`update account set balance=balance-100 where id=1 and balance>=100`，看影响行数 |
| 乐观锁 | 加 `version` 字段，更新时比对版本号 |
| 悲观锁 | `select ... for update` 先锁再改 |
| 唯一约束 | 防重复打卡 / 兑换：用户 + 目标对象联合唯一索引 |
| 幂等设计 | 同一请求带唯一单号，重复提交只生效一次 |

### 12.2 审计日志不能跟着回滚

关键操作（谁改了余额、谁换了券）要留审计日志。若日志写在同一事务里，`rollback` 会把审计记录一起撤掉，追责时致命。**审计日志要独立存储、异步落库，不参与业务事务回滚。**

### 12.3 锁放大导致可用性攻击

- 无索引更新会扫全表、锁大量行，接近表锁；攻击者构造这类语句可把整库锁住，造成数据库层 DoS。
- 长事务占锁不提交，阻塞后续所有碰该行的事务。
- 恶意构造相反加锁顺序触发死锁循环，频繁死锁让业务抖动。

排查点：更新语句走没走索引、事务是否又长又大、加锁顺序是否统一、锁等待超时配置是否合理。

### 12.4 备份文件泄露

备份 SQL 含整库数据、表结构，甚至注释里的账号密码。泄露备份 ≡ 整库泄露。

- 备份文件不放 Web 目录，不能被 URL 下载；
- 文件权限收紧（如 600，仅 root 可读）；
- 敏感备份加密存放；
- 离线 / 异地留存，防攻击者连库带备份一起删。

### 12.5 业务安全排查清单

1. 扣钱、扣库存、加分是否原子 SQL，有没有先查后改的空窗；
2. 防重复提交有没有唯一约束 / 幂等键；
3. 更新语句走没走索引，会不会锁放大；
4. 事务是否短事务，有没有包无关操作；
5. 数据库账号是否最小权限，有没有用 root 跑业务；
6. 审计日志是否独立留存，不被回滚；
7. 所有 SQL 是否参数化，杜绝字符串拼接注入。

### 12.6 落到业务系统的风险点

| 功能 | 风险 | 防御 |
|---|---|---|
| 打卡签到 | 重复提交刷天数 / 积分 | 用户 + 目标对象联合唯一；接口幂等 |
| 计分交卷 | 并发交卷重复加分 | 原子更新 + 幂等单号 |
| 记录去重写入 | 重复插入同一条记录 | 唯一约束去重 |
| 登录注册 | 弱口令、账号枚举 | 唯一索引约束用户名；密码加密存储 |
| 所有 SQL | 字符串拼接导致注入 | 全部参数化查询，禁止拼 SQL |

### 12.7 学习方法边界

- 攻防练习只在自己拥有的环境（本地、个人服务器、专用靶场）做，未经授权不碰别人系统；
- 练习项目不放真实个人信息；上线版本密码加密、账号最小权限、端口不暴露公网。

---

## 十三、报错码大全

| 报错码 | 含义 | 典型原因 / 处理 |
|---|---|---|
| 1064 | SQL 语法错 | 保留字未加反引号、关键字拼写、把系统命令当 SQL、多行插入写了两个 `values` |
| 1054 | 字段 / 别名不存在 | 列名或别名写错、group by 用了别名 |
| 1052 | 字段歧义 | 多表同名字段未加表前缀 |
| 1062 | 主键 / 唯一重复 | 唯一约束撞已有记录 |
| 1101 | TEXT 不能设默认值 | 长文本去掉默认值 |
| 1067 | 时间默认值非法 | `datetime` 默认值用 `current_timestamp` |
| 1264 | 数值超范围 | `decimal` 长度 / 精度存不下 |
| 1140 / 1055 | 裸列违规 | 非聚合列不在 group by（5.6 报 1140，8.0 报 1055） |
| 1111 | 聚合函数用法非法 | 聚合写进了 where，应移到 having |
| 1701 | 外键指向的表不能 truncate | 有外键引用只能 `delete` |
| 1248 | 派生表必须有别名 | `from` 子查询后漏写 `) t` |
| 1141 | 用户无授权记录 | 用户不存在或 host / 名字写错 |
| 1396 | 创建用户失败 | 重复创建已存在用户 |
| 1364 | 字段没有默认值 | 必填列没给值，严格模式拦截 |
| 1048 | 列不能为 NULL | 插入 NULL 违反 `not null` |
| 1452 | 外键指向不存在记录 | 父表没有对应 id |
| 1451 | 父表被子表引用不许删 | 删前先清子表记录 |

---

## 十四、踩坑实录（按做题顺序）

1. **where 里用聚合**：`where count(*)>=2` 报 1111，改 `having count(*)>=2`。
2. **group by 用别名**：`group by 本数` 报 1054，改回字段名 `author`。
3. **having 裸列**：`having pnum>5` 不是聚合结果，改 `having sum(pnum)>5`。
4. **分组粒度切碎**：`group by bookstats, price` 把不该拆的列拆进去，语义错误。
5. **select * 分组**：大量裸列违规，只留分组列与聚合列。
6. **三表关联字段错位**：误写 `reader.id=borrow.id`，应为 `reader.id=borrow.reader_id`；编号范围巧合接近时结果看似正确、实际全错位。
7. **NULL 判断写错**：用 `=null` 不成立，必须 `is null`。
8. **派生表漏别名**：表子查询没起 `t`，报 1248。
9. **exists 内层没勾外层**：相关子查询要引用外层 `r.id`，逐行判断。
10. **多行插入重复 values**：一条 insert 只写一个 `values`，后续行直接 `(...)` 逗号分隔。
11. **mysqldump 敲进 Navicat**：系统命令要在终端跑，查询窗口只认 SQL。
12. **容器名当成表 / 库**：`quiz-mysql` 是容器名，`school_test` 才是库。
13. **0 字节废备份**：导出失败 stdout 为空，先看文件大小再恢复。
14. **进容器找不到宿主机文件**：重定向文件在宿主机当前目录，`exit` 后再 `ls`。
15. **删完用户再查权限**：`drop user` 后 `show grants` 报 1141，删除永远放最后。
16. **重复建用户**：已存在再 `create user` 报 1396。
17. **联合索引最左列缺席**：跳过最左列，右边列用不上联合索引。
18. **低基数列放最左**：区分度差，优化器可能不选该索引。
19. **同名字段歧义**：多表查询必须带表前缀，否则 1052。

---

## 十五、后续深化清单

- [ ] 覆盖索引、回表、索引下推（ICP）细节
- [ ] binlog 按时间点 / 位置增量恢复
- [ ] 主从复制与读写分离概念
- [ ] MySQL 8.0 窗口函数（`row_number` / `rank` / `dense_rank`）
- [ ] 慢查询定位与 `explain` 综合调优
- [ ] 业务系统表设计：多用户、记录去重、打卡记录联合唯一
- [ ] Node + mysql2 参数化查询与连接池落地
- [ ] 备份异地留存、加密与恢复演练制度化

---

## 十六、口诀速查

> **聚合函数只吃一堆值，吐一个值；旁边跟普通列，它不知道取哪行。**
> **要具体那行，先用子查询找值，再拿值查行。**
> **关联字段看清是谁的编号，多表同名列要带前缀。**
> **只问有没有用 exists，要带数据用 join。**
> **联合索引从最左列开始用，左边断了右边用不上。**
> **type 看怎么扫，key 看用没用索引，rows 看扫多少行。**
> **脏读读未提交，不可重复读改行，幻读是行数变。**
> **行锁靠索引，写锁排他读锁共享；死锁要短事务、固定顺序。**
> **全量打底，binlog 追变更；备份要异地，定期做演练。**
> **备份文件当机密，别放网站目录里。**
> **关联字段必加索引，唯一字段上唯一索引；读多写少靠它提速，写多列别乱加。**
> **原子更新防竞态，唯一约束防重复，参数化查询防注入。**

---

> 学习路径：单表查询 → 聚合 → JOIN → 子查询 → 索引 EXPLAIN → 事务锁 → 备份恢复 → 权限 → UNION / 分组取首。
> 工程地基先打牢，网安核心（漏洞原理、工具、复现链路、应急响应）再随培训主线深入。
