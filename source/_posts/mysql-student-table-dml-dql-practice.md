---
title: MySQL 单表基础复盘：学生表 DDL / DML / DQL 全语句练习
date: 2026-12-12 21:30:00
categories:
  - 技术
  - 数据库
tags:
  - MySQL
  - SQL
  - DDL
  - DML
  - DQL
  - 入门练习
abbrlink: mysql-student-table-dml-dql-practice
---

> 本文是这周 MySQL 基础课的作业复盘，围绕一张学生信息表，把建表、改表、增删改查、模糊查询、排序、分页这一套单表操作串了一遍。语句均按课堂题面整理为可直接执行的正确版本，适合当作速查笔记抄写。

## 一、练习表结构

作业围绕学生表展开，最终表名 `student_basic_info`，字段如下：

| 字段 | 类型 | 约束 / 说明 |
| --- | --- | --- |
| id | INT | 主键，自增 |
| name | VARCHAR(20) | 非空 |
| age | TINYINT | 年龄 |
| gender | CHAR(1) | 性别 |
| entry_date | DATE | 入学时间（后被删除） |
| class | VARCHAR(30) | 班级 |
| phone | CHAR(11) | 联系方式，可空 |

字符集统一使用 `utf8mb4`，避免 `utf8`（实为 utf8mb3）对 emoji、生僻字支持不全的问题。

## 二、DDL：数据定义语言

### 1. 创建学生表

```sql
CREATE TABLE student_info (
    id          INT PRIMARY KEY AUTO_INCREMENT,
    name        VARCHAR(20) NOT NULL,
    age         TINYINT,
    gender      CHAR(1),
    entry_date  DATE,
    class       VARCHAR(20)
);
```

### 2. 新增联系方式字段

```sql
ALTER TABLE student_info
    ADD phone CHAR(11) NULL COMMENT '电话号码';
```

### 3. 修改班级字段类型为 VARCHAR(30)

```sql
ALTER TABLE student_info
    MODIFY class VARCHAR(30);
```

> `MODIFY` 只能改字段类型/约束，不能改字段名；要连名字一起改用 `CHANGE 旧名 新名 类型`。用 `MODIFY` 时原有的 `NOT NULL`、`DEFAULT`、`COMMENT` 必须一并写上，否则会被清空。

### 4. 删除入学时间字段

```sql
ALTER TABLE student_info
    DROP COLUMN entry_date;
```

### 5. 修改表名

```sql
RENAME TABLE student_info TO student_basic_info;
```

等价写法：

```sql
ALTER TABLE student_info RENAME TO student_basic_info;
```

> `ALTER DATABASE` 是改库属性的，不能用来改表名，改表名只能用 `RENAME TABLE` 或 `ALTER TABLE ... RENAME TO`。

### 6. 查看建表语句与表结构

```sql
-- 查看完整建表语句
SHOW CREATE TABLE student_basic_info;

-- 查看字段名、类型、是否为空、主键等信息
DESC student_basic_info;

-- 含字段注释（Comment）的完整结构
SHOW FULL COLUMNS FROM student_basic_info;
```

`DESC` 是 `DESCRIBE` 的简写，默认不输出注释列；需要看 `COMMENT` 时用 `SHOW FULL COLUMNS`。

## 三、DML：数据操作语言

### 1. 插入数据

```sql
INSERT INTO student_basic_info (id, name, age, gender, class, phone)
VALUES
    (1, '张三', 18, '男', '高三(1)班', '13800138000'),
    (2, '李四', 19, '女', '高三(2)班', NULL),
    (3, '王五', 18, '男', '高三(1)班', '13800139000');
```

- 字符串、日期必须加单引号，数字裸写；
- 没有值的空单元格写 `NULL`，不要写成字符串 `'null'`；
- 主键未设自增时需要手动给值。

### 2. 修改数据

把「高三(1)班」所有学生的年龄统一加 1：

```sql
UPDATE student_basic_info
SET age = age + 1
WHERE class = '高三(1)班';
```

把姓名为「李四」的联系方式更新为 `13700137000`：

```sql
UPDATE student_basic_info
SET phone = '13700137000'
WHERE name = '李四';
```

> 按姓名定位容易遇到重名误改，生产环境优先按主键 `id` 定位。`UPDATE` 一定要带 `WHERE`，漏了条件会把全表都改掉。

### 3. 删除数据

删除年龄为 19 岁的所有学生记录：

```sql
DELETE FROM student_basic_info
WHERE age = 19;
```

删除班级为空的所有学生记录：

```sql
DELETE FROM student_basic_info
WHERE class IS NULL OR class = '';
```

> 注意区分三个概念：`DELETE` 删行、可带条件、可回滚；`TRUNCATE` 清空整表、不可回滚；`DROP TABLE` 连表结构一起删掉。判断空值用 `IS NULL`，不能写 `class = NULL`。

## 四、DQL：单表查询

### 1. 指定列查询（不查学号和联系方式）

```sql
SELECT name, age, class
FROM student_basic_info;
```

不需要的字段不要用 `*` 查出来，列名清晰、效率也更好。

### 2. 模糊查询

姓名中包含「三」字（匹配任意位置）：

```sql
SELECT *
FROM student_basic_info
WHERE name LIKE '%三%';
```

联系方式以 `138` 开头：

```sql
SELECT name, phone
FROM student_basic_info
WHERE phone LIKE '138%';
```

`LIKE` 通配符：

| 通配符 | 含义 | 示例 |
| --- | --- | --- |
| `%` | 任意个（含 0 个）字符 | `'138%'` 开头、`'%三%'` 包含 |
| `_` | 单个字符 | `'__8%'` 第三位是 8 |

### 3. 多条件组合查询

班级为「高三(1)班」且性别为「男」：

```sql
SELECT name, age, phone
FROM student_basic_info
WHERE class = '高三(1)班'
  AND gender = '男';
```

### 4. 排序查询

按年龄升序，年龄相同则按学号降序：

```sql
SELECT *
FROM student_basic_info
ORDER BY age ASC, id DESC;
```

班级为「高三(2)班」的学生，按姓名降序：

```sql
SELECT *
FROM student_basic_info
WHERE class = '高三(2)班'
ORDER BY name DESC;
```

- `ASC` 升序（默认，可省略），`DESC` 降序；
- 多字段排序用逗号分隔，先按第一个字段排，相同再按第二个字段排。

#### NULL 值排在最后

按联系方式降序，空值排到最后：

```sql
SELECT *
FROM student_basic_info
ORDER BY IF(phone IS NULL OR phone = '' OR phone = 'null', 1, 0) ASC,
         phone DESC;
```

> 实操踩坑：如果字段里存的是字符串 `'null'` 或空串 `''`，`IS NULL` 是判不出来的，需要一并判断。想从根上解决，就把这类脏数据 `UPDATE` 成真正的 `NULL`。

### 5. 分页查询

分页公式：

```sql
LIMIT (页码 - 1) * 每页条数, 每页条数;
```

第 1 页、每页 2 条（仅显示前 2 条）：

```sql
SELECT *
FROM student_basic_info
ORDER BY age DESC
LIMIT 0, 2;
```

班级不为「高三(2)班」，按姓名升序，第 2 页、每页 3 条：

```sql
SELECT *
FROM student_basic_info
WHERE class <> '高三(2)班'
ORDER BY name ASC
LIMIT 3, 3;
```

年龄在 18~19 岁之间（含边界），按班级升序、年龄降序，第 1 页、每页 4 条：

```sql
SELECT *
FROM student_basic_info
WHERE age BETWEEN 18 AND 19
ORDER BY class ASC, age DESC
LIMIT 0, 4;
```

每页 3 条对应的偏移量：

| 页码 | 偏移量 | 写法 |
| --- | --- | --- |
| 第 1 页 | `(1-1)*3 = 0` | `LIMIT 0, 3` |
| 第 2 页 | `(2-1)*3 = 3` | `LIMIT 3, 3` |
| 第 3 页 | `(3-1)*3 = 6` | `LIMIT 6, 3` |

`BETWEEN 下限 AND 上限` 含两头边界；不等号 `!=` 和 `<>` 等价，标准写法推荐 `<>`。

## 五、易错点速记

- **改字段**：`MODIFY` 不改名字，`CHANGE` 改名字；
- **改表名**：`RENAME TABLE 旧 TO 新`，别用 `ALTER DATABASE`；
- **字符串/日期**加单引号，**数字**裸写，空值写 `NULL`；
- **`UPDATE` / `DELETE` 必须带 `WHERE`**，否则全表遭殃；
- **判空**用 `IS NULL`，不能用 `= NULL`；
- **模糊查询**：`%` 匹配任意多个字符，`_` 匹配一个字符；
- **排序**：`ASC` 升序默认，`DESC` 降序，多字段先主后次；
- **分页**：`LIMIT 偏移, 条数`，偏移 = `(页码-1) × 每页条数`，下标从 0 开始。
