---
title: 从零搭建并加固个人博客：阿里云轻量服务器 + Hexo + Nginx 全流程实战
date: 2026-12-05 15:00:00
categories:
  - 技术
  - 运维
tags:
  - 阿里云
  - Nginx
  - Hexo
  - Linux
  - 安全加固
  - SSH
  - 运维实战
  - 自动化部署
abbrlink: blog-deploy-hardening
cover: /images/deploy/deploy-cover.jpg
top_img: /images/deploy/deploy-cover.jpg
---

之前博客一直挂在 GitHub Pages 上，访问速度看运气，而且遇到问题只能干等平台修。这次趁着新人特惠 79 块钱一年，把站点挪到了阿里云轻量应用服务器上，从装系统到安全加固全部手工走了一遍。

这篇文章记录完整过程，包括踩的每一个坑——尤其是**我误判内核升级那一段**，值得单独拎出来讲。

## 一、目标与整体架构

最后要达成的状态：

| 项目 | 目标 |
|---|---|
| 访问 | 公网 IP 可访问静态博客 |
| Web 服务 | Nginx，隐藏版本号，带 4 个安全响应头 |
| SSH | 只允许密钥登录，禁用密码和 root |
| 系统 | 补丁追平仓库，内核版本已核验 |
| 合规 | 路径穿越、敏感目录全部 404 |

架构非常简单，就一层：

```
用户浏览器  →  Nginx (80)  →  /home/admin/blog/public (Hexo 构建产物)
```

没有数据库、没有后端、没有登录——**纯静态站，攻击面天然很小**。这也是为什么选 Hexo 而不是 WordPress：WordPress 光是插件漏洞就够头疼的。

## 二、域名与备案前置

域名在阿里云万网买的 `.com`，120 块一年。选 `.com` 而不是 `.link`、`.net`，理由就两条：**认知度高**，以及**能正常备案**（部分新后缀不在工信部白名单里）。

这里有个必须提前知道的硬约束：

> **境内服务器 + 域名访问 = 必须备案。备案要求服务器是包年包月且剩余时长 ≥ 3 个月，试用版和按量付费实例不发放备案服务号。**

所以我的顺序是：先买域名（占坑，域名注册满 3 天才能提备案）→ 再买服务器 → 用 IP 裸跑把站搭好 → 备案号下来后再解析域名。

**备案期间铁律：域名不能解析到这台服务器，站点也不能对外开。** 否则被扫到未备案开站，轻则驳回，重则影响主体后续备案。测试一律用 `http://公网IP`。

备案要准备的信息里，网站简介这类文案建议提前写好，避免临时凑：

> 本站为个人技术学习笔记展示站点，内容为前端开发与网络安全学习记录，纯静态图文展示，不提供用户注册、留言评论、内容发布等交互功能，不涉及任何经营活动，不发布时政、新闻类信息。

个人主体如果勾"博客/论坛"这类交互型服务，审核会严格得多，静态站直接按"其他 → 个人技术学习笔记分享"报更省事。

## 三、服务器与环境

配置：**2 vCPU / 2 GiB / ESSD 40 GiB，Ubuntu 24.04，杭州节点，79 元/年**。跑一个静态站绰绰有余，内存常年空闲一大半。

登录用户是 `admin` 而不是 `root`——阿里云的 Ubuntu 镜像默认锁了 root，所有提权操作走 `sudo`。这个设计其实挺好，日常操作误伤系统的概率低很多。

### 坑 1：apt 被占锁

装 git / node / npm 的时候卡在这里：

```
Waiting for cache lock: Could not get lock /var/lib/dpkg/lock-frontend.
It is held by process 4564 (unattended-upgr)
```

`unattended-upgr` 是 Ubuntu 开机的自动安全更新，正在升级系统包，占着 dpkg 的锁。

**正确做法是等。** 网上很多教程让你 `kill -9 4564` 或者 `rm /var/lib/dpkg/lock*`，这是**极其危险的操作**——杀掉升级进程会让 dpkg 状态数据库处于半完成状态，后续所有 apt 操作都会报错，严重时系统装不上任何软件。

我等了大概十几分钟，进程自己跑完，锁自动释放。期间去吃了个午饭。

```bash
ps -p 4564        # 只剩表头，说明进程已结束
```

![apt install 被 unattended-upgr 占锁，反复 Waiting for cache lock](/images/deploy/apt-lock.png)

### 坑 2：Node 版本引发的 ESM 报错

Ubuntu 24.04 自带的 `nodejs` 是 v18.19.1。用它跑 `npx hexo generate`，直接炸：

```
FATAL Something's wrong. Maybe you can find the solution here: https://hexo.io/docs/troubleshooting.html
Error [ERR_REQUIRE_ESM]: require() of ES Module .../strip-ansi/index.js from ... not supported.
```

原因：`strip-ansi` 新版本是**纯 ESM 包**，而 Node 18 的 CommonJS `require()` 不能直接加载 ESM。Hexo 8 依赖链里带了它，于是炸了。

解法是换 Node 22：

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # v22.23.5
```

换成 Node 22 之后 `npm install` + `hexo g` 一次通过，生成了 143 个文件。

![npx hexo generate 报 ERR_REQUIRE_ESM：strip-ansi 是纯 ESM 包](/images/deploy/err-esm.png)

> **注意**：NodeSource 装的 nodejs 覆盖了 apt 自带的版本，包名后缀变成 `-1nodesource1`。这意味着它**不再接受 Ubuntu 的安全更新**，以后要手动关注 NodeSource 的发版。这是个长期隐患，记一笔。

### 坑 3：npm registry 配错

想换国内源加速，结果命令被误敲成了一个短链：

```bash
npm config set registry shturl.cc/Jqvi4Mtx3VZ291Sr6iZV   # 报错 invalid config registry
```

正确写法：

```bash
npm config set registry https://registry.npmmirror.com
```

换源之后 `npm install` 278 个包 13 秒装完，比官方源快一个数量级。

## 四、Hexo 部署到 Nginx

### 权限的第一个坑

Nginx 配置指向 `/home/admin/blog/public`，访问直接 403。用 `namei` 查链路权限：

```bash
namei -l /home/admin/blog/public
```

输出里有一行：

```
drwxr-x---  admin admin  /home/admin
```

`/home/admin` 是 `750`，**`www-data` 用户（Nginx 工作进程）没有执行权限，进不去这个目录**，所以下面的文件再开放也没用。

```bash
chmod 755 /home/admin
```

改完立刻能访问。这是 Linux 权限链路里最经典的坑：**目录的 x 权限才是"能不能穿过"的开关**，只给目标文件读权限是不够的。

![namei -l 显示 /home/admin 是 drwxr-x---，www-data 进不去](/images/deploy/namei.png)

### Nginx 站点配置

```nginx
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;

    root /home/admin/blog/public;
    index index.html;

    # 隐藏版本号
    server_tokens off;

    # 四个安全响应头，always 保证 404 等异常响应也带
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;

    access_log /var/log/nginx/blog.access.log;
    error_log  /var/log/nginx/blog.error.log;

    location = /.well-known/security.txt {
        alias /home/admin/blog/static/.well-known/security.txt;
        default_type text/plain;
        charset utf-8;
        etag off;                    # 关闭 ETag，避免泄露 inode 与文件大小
    }

    location / {
        try_files $uri $uri/ =404;
    }
}
```

写完 `sudo nginx -t` 校验语法，再 `sudo systemctl reload nginx` 生效。站点配置放在 `sites-available/blog`，软链到 `sites-enabled/`，同时删掉 `default` 的软链，避免抢 `default_server`。

## 五、安全加固

### 5.1 隐藏 Nginx 版本号

这件事为什么要做？我做了个对照实验：临时起一个 8080 端口、**没有任何加固**的 server，然后两个端口各发一次 `curl -I`。

裸奔的那个：

```
Server: nginx/1.24.0 (Ubuntu)
```

加固后的：

```
Server: nginx
```

![同屏对比：8080 裸奔暴露 nginx/1.24.0 (Ubuntu)，80 加固后只剩 Server: nginx，且多出四个安全头](/images/deploy/headers-compare.png)

差别看起来只是少了个版本号，但攻击者的做法是：**先用扫描器找出所有暴露版本号的主机，再拿版本号去查对应 CVE，最后批量打。** 版本号一暴露，你就从"未知目标"变成了"已知漏洞的可打目标"。

Nessus、OpenVAS 这类扫描器都会报一条 **`Nginx version disclosure`**，虽然只是信息泄露级别，但它常常是后续攻击链的起点。

### 5.2 四个安全响应头

| 响应头 | 作用 |
|---|---|
| `X-Content-Type-Options: nosniff` | 禁止浏览器猜 MIME 类型，防上传文件被当脚本执行 |
| `X-Frame-Options: SAMEORIGIN` | 禁止被其他站点 iframe 嵌套，防点击劫持 |
| `Referrer-Policy: strict-origin-when-cross-origin` | 跨域时只发送源站，不泄露完整路径 |
| `Permissions-Policy` | 关闭地理位置、麦克风、摄像头权限 |

`always` 这个参数很关键——不加的话，Nginx 只在 `200/201/204/206/301/302/303/304/307/308` 这些状态码上添加响应头，**4xx/5xx 的响应就不带头了**。攻击者专挑错误页探测，这时候信息泄露反而更严重。

### 5.3 security.txt 与 RFC 9116

`security.txt` 是个给安全研究者的"名片"——**声明"发现漏洞该找谁"**。它由 RFC 9116 定义，2022 年 4 月发布，注意类别是 **Informational（信息性）**，不是 Standards Track 正式标准，属于业界广泛采纳的约定。

#### 规范硬性要求

| 项 | 要求 |
|---|---|
| 位置 | `/.well-known/security.txt`（老位置 `/security.txt` 兼容，两者都有以 well-known 为准） |
| 协议 | **必须 HTTPS** 访问 |
| Content-Type | `text/plain`，charset `utf-8` |
| 必填字段 | `Contact`（至少一个）+ `Expires`（**恰好一个**） |
| Expires 格式 | RFC 3339 时间戳，建议**不超过一年** |
| Contact 格式 | 必须是 URI：`mailto:` / `tel:` / `https:` |
| 排序 | 多个 Contact **按偏好排序**，第一条为首选 |
| 作用域 | 只对检索它的那个域名/IP 生效，不含子域 |

#### 我第一版就踩了三个坑

一开始我照网上教程写了个"看起来对"的版本：

```
Contact: https://github.com/webarserker
Contact: mailto:2268886872@qq.com
Expires: 2027-12-31T23:59:59.000Z
Preferred-Languages: zh, en
Canonical: https://webarserker.com/.well-known/security.txt
```

**语法全对，语义全错。** 三个问题：

**① `Canonical` 自相矛盾（最严重）**

规范里写得很明确：

> 如果文件中出现 Canonical 字段，而检索该文件的 URI 不在任何 Canonical 列表中，则文件内容 SHOULD NOT 被信任。

当时域名还没备案、没解析，实际只能通过 `http://121.196.209.106/.well-known/security.txt` 访问。而 Canonical 写的是域名版本——**检索 URI 不在列表里，扫描器直接判这个文件不可信**。

等于自己写了一份声明，却没法自证。

**② Contact 顺序反了**

规范要求按偏好排序。我把 GitHub 主页放在第一位，但**GitHub 主页不是有效的漏洞报告渠道**——别人点进去只能看到一堆仓库，不知道该发什么。应该把能真正收到报告的邮箱放第一。

**③ Expires 略超一年**

`2027-12-31` 距发布日约 1 年零 26 天。规范是 RECOMMENDED 不是 MUST，但既然要规范就规范到位。

#### 修正后的版本

```
Contact: mailto:2268886872@qq.com
Contact: https://github.com/webarserker
Expires: 2027-12-04T00:00:00Z
Preferred-Languages: zh, en
Canonical: http://121.196.209.106/.well-known/security.txt
```

改了三处：邮箱提到第一位、Expires 压进一年内、**Canonical 改成当前实际可访问的 IP 地址**。

等备案通过、域名解析上线并配上 HTTPS 证书后，再把最后一行换回 `https://webarserker.com/.well-known/security.txt`，那时才算完全合规。

#### 顺带关掉 ETag

改完 `curl -i` 复查，发现响应头里有这么一行：

```
ETag: "6b13b28f-c0"
```

Nginx 的 ETag 格式是 `"<inode十六进制>-<字节数>"`。`6b13b28f` 是文件在磁盘上的 inode 号，`c0` 是 192 字节——**陌生访问者能从中推断出文件系统的 inode 分配情况**，属于轻微信息泄露。

在 location 块里加一行即可关掉：

```nginx
location = /.well-known/security.txt {
    alias /home/admin/blog/static/.well-known/security.txt;
    default_type text/plain;
    charset utf-8;
    etag off;
}
```

注意**只对这一个 location 关，不要全局关**。ETag 配合 `If-None-Match` 能让回头客走 304 省流量，全局关掉反而损失性能。只有这种"内容几乎不变、也不在乎缓存"的单文件才值得关。

![服务器上实际的 location 配置：alias + default_type + charset + etag off](/images/deploy/nginx-loc.png)

#### Hexo 的坑：忽略点开头目录

**Hexo 默认忽略以 `.` 和 `_` 开头的目录**，所以把 `security.txt` 放在 `source/.well-known/` 里，构建完 `public/.well-known/` 根本不存在。

解法是绕开构建流程：文件放 `~/blog/static/.well-known/security.txt`，由 Nginx 用精确匹配的 `location` 直接 alias 出去。

![hexo clean && hexo g 生成 143 files，但 public/.well-known/ 目录根本不存在](/images/deploy/hexo-wellknown.png)

#### 最终验证

```bash
curl -i http://127.0.0.1/.well-known/security.txt
```

```
HTTP/1.1 200 OK
Server: nginx
Content-Type: text/plain; charset=utf-8
Content-Length: 192

Contact: mailto:2268886872@qq.com
Contact: https://github.com/webarserker
Expires: 2027-12-04T00:00:00Z
Preferred-Languages: zh, en
Canonical: http://121.196.209.106/.well-known/security.txt
```

![最终 curl -i 结果：200 + text/plain; charset=utf-8 + 四个安全头，ETag 已消失](/images/deploy/sec-txt-noetag.png)

八项检查里过了七项：位置 ✅、Content-Type ✅、Contact 必填且排序 ✅、Expires 必填且一年内 ✅、Canonical 一致 ✅、无 ETag 泄露 ✅、版本号隐藏 ✅。**唯一剩的 HTTPS 是 MUST，得等证书。**

`robots.txt` 反而没 Hexo 这个问题，直接放 `source/robots.txt` 就能正常生成。

### 5.4 敏感路径自检

加固完总要自己打自己一下。我逐个请求了这些：

```bash
curl -I http://127.0.0.1/_config.yml
curl -I http://127.0.0.1/node_modules/
curl -I http://127.0.0.1/source/
curl -I http://127.0.0.1/../../etc/passwd
```

全部返回 `404`，而且**响应头里四个安全头一个不少**，说明 `always` 生效了。

![请求 /_config.yml、/node_modules/、/source/ 三个路径全部 404，且响应头仍带安全头](/images/deploy/404-test.png)

其中 `/../../etc/passwd` 这条最有意思：Nginx 在解析 URI 时会做规范化（`merge_slashes`、`ignore_invalid_headers`），把 `../` 直接吃掉，所以路径穿越到不了 `/etc/passwd`。这一层是 Nginx 自带的防护，不用额外配置。

![/../etc/passwd 返回 404，路径穿越被 Nginx 规范化拦截](/images/deploy/traversal.png)

## 六、SSH 加固

### 6.1 密钥登录

本地 Windows 生成密钥（如果还没有）：

```powershell
ssh-keygen -t ed25519 -C "你的邮箱"
```

把 `~/.ssh/id_ed25519.pub` 的内容贴到服务器 `~/.ssh/authorized_keys`。

这里我犯了个低级错误：**两把公钥粘在了同一行**，导致 SSH 认不出来。`authorized_keys` 是**一行一把钥匙**，一行里有多个公钥会整行失效。

排查时用 `cat -A` 看不可见字符，能明显看出行尾没有 `$`，说明两把粘一起了。

![cat -A authorized_keys：两行公钥，第二把是 ecdsa-nistp521，注释 swas-imported-key](/images/deploy/authkeys.png)

### 6.2 那把"陌生公钥"要不要删

`authorized_keys` 里发现第二把钥匙，类型 `ecdsa-nistp521`，注释是：

```
swas-imported-key
```

一开始我以为是入侵痕迹，准备删。查了一下才确认：**`swas` 是阿里云轻量应用服务器（Simple Web Application Server）的缩写**，这是你在控制台点"远程连接"时，平台自动导入的运维公钥。

**删了会导致控制台远程连接失效。** 保留。

这也是个值得记住的教训：排查陌生公钥时，先看注释里的来源标识，别一上来就往"被入侵"上想。

### 6.3 禁用密码登录

新建 `/etc/ssh/sshd_config.d/99-hardening.conf`：

```
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
```

三行的作用：

- `PasswordAuthentication no` — 关掉密码认证
- `KbdInteractiveAuthentication no` — 关掉键盘交互认证（PAM 那条路，**只关第一行不够**，很多人漏这个）
- `PermitRootLogin no` — 禁止 root 直接登录

改之前务必确认**密钥能正常登录**，否则改完自己就被锁在门外了。稳妥做法是开第二个终端保持连接，验证新终端能进再关掉旧的。

然后：

```bash
sudo sshd -t                    # 校验配置语法
sudo systemctl restart ssh      # 注意 Ubuntu 的服务名是 ssh 不是 sshd
```

验证：

```bash
ssh -o PreferredAuthentications=password admin@121.196.209.106
```

返回：

```
admin@121.196.209.106: Permission denied (publickey).
```

**密码通道彻底关闭，只认公钥。**

## 七、系统补丁与内核核验（重点）

这一段是我这次折腾最久、也最值得写的地方。

### 7.1 我的误判

系统一直提示：

```
*** System restart required ***
82 upgrades can be applied immediately.
```

执行 `sudo apt upgrade -y` 之后，`uname -r` 还是 `6.8.0-63-generic`，`ls /boot/vmlinuz*` 也只有一个 `63`。

我就判断："内核没升上去，肯定是上次更新被打断了。"

于是带了一串组合拳：`apt full-upgrade -y`、`reboot`、再 `full-upgrade`、再 `reboot`……内核版本纹丝不动。

### 7.2 真相

直到我查了这一条：

```bash
apt policy linux-image-$(uname -r)
```

输出：

```
linux-image-6.8.0-63-generic:
  Installed: 6.8.0-63.66
  Candidate: 6.8.0-63.66
```

**`Installed` 和 `Candidate` 完全一样。**

再查 dpkg 日志：

```bash
grep "linux-image" /var/log/dpkg.log
```

**没有任何输出。**

结论很清楚：**这台机器的内核出厂就是最新的 `6.8.0-63.66`，从来没升级过，也不需要升级。**

![apt policy 显示 Installed 与 Candidate 完全一致：6.8.0-63.66](/images/deploy/verify-policy.png)

我一直在拿 `uname -r` 判断，但 `uname -r` 只显示 ABI 版本号（`6.8.0-63-generic`），**补丁版本 `.66` 它根本不显示**。所以内核从 `.60` 补到 `.66`，`uname -r` 的输出一模一样。这就是误判的根源。

> **教训：`uname -r` 不能用来判断内核补丁是否到位，必须查包版本。**

### 7.3 五条交叉验证

从那以后我固定用这套方法验证，比单看任何一条都可靠：

**① 已装版本 vs 仓库候选版本**

```bash
apt policy linux-image-$(uname -r) | head -4
```

`Installed` 与 `Candidate` 一致 = 已追平仓库。

**② 还有没有待升级的包**

```bash
apt list --upgradable 2>/dev/null
```

只剩 `cloud-init`（开机初始化工具，非安全组件），其余为空。

**③ 是否需要重启才生效**

```bash
[ -f /var/run/reboot-required ] && echo "需要重启" || echo "不需要重启，补丁已生效"
```

输出 `不需要重启，补丁已生效` —— 说明所有补丁都已在运行中的系统里生效，没有挂起项。

**④ 实际升级了哪些包**

```bash
grep "Upgrade:" /var/log/apt/history.log | tail -3 | cut -c1-140
```

输出：

```
Upgrade: rsync:amd64 (3.2.7-1ubuntu1.2, 3.2.8-0ubuntu24.04.1)
Upgrade: nodejs:amd64 (18.19.1+dfsg-6ubuntu5, 22.23.5-1nodesource1)
Upgrade: tcpdump:amd64 (4.99.4-3ubuntu4.24.04.1, 4.99.4-3ubuntu4.24.04.4)
```

**左边是旧版本，右边是新版本，版本号右移了就是补丁打上了。**

![apt history 中的 Upgrade 记录：openssh-client、systemd、tcpdump、wget、rsync 等版本号右移](/images/deploy/apt-upgrade.png)

这里要注意区分 `Install:` 和 `Upgrade:` 两个关键字：

- `Install:` 是**新装的包**（比如装 nodejs 时带进来一堆 `node-*` 依赖）
- `Upgrade:` 才是**已有包被修复**

我在一开始被 `apt history.log` 那一大屏吓到了，仔细看才发现一整片 `Install` 全是 npm 的依赖，跟安全补丁没关系。

**⑤ 安全支持状态**

```bash
sudo pro security-status | head -14
```

输出关键部分：

```
1097 packages installed:
  819 packages from Ubuntu Main/Restricted repository
  269 packages from Ubuntu Universe/Multiverse repository
  1 package from a third party
  8 packages no longer available for download

This machine is receiving security patching for Ubuntu Main/Restricted
repository until 2029.
```

- 819 个 Main/Restricted 包 = 官方核心组件，支持到 2029 ✅
- 1 个第三方 = NodeSource 的 nodejs，不归 Ubuntu 管
- 8 个"不再可下载" = 历史遗留，已被新版本取代，无害
- Universe 里还有 **4 个待更新**，需要启用 `esm-apps`（Ubuntu Pro）才能补

![pro security-status：819 个 Main/Restricted 包支持到 2029，未订阅 Ubuntu Pro](/images/deploy/pro-status.png)

**五条命令一起跑完的完整证据链**：

![五条交叉验证一次性执行：内核追平、仅剩 cloud-init、无需重启、有 Upgrade 记录、Main 安全支持至 2029](/images/deploy/verify-all.png)

### 7.4 关于 Ubuntu Pro

Universe 那 4 个包想补的话，注册免费 Ubuntu Pro 即可（个人最多 5 台机器）：

```bash
sudo pro attach <你的token>
sudo pro enable esm-apps
sudo apt update && sudo apt upgrade
```

不过说实话，**Universe 里多是工具类软件，不是系统内核和服务核心**。基础加固到 Main/Restricted 全绿，已经足够说"安全基线达标"了。

## 八、自动部署：让服务器自己跟上

站搭好了、加固完了，但有个新问题冒出来：

**我 push 到 GitHub 之后，GitHub Pages 一秒就更新，阿里云那边的 `~/blog` 纹丝不动。**

原因很简单——GitHub Pages 能自动，是因为 GitHub 自己就是源，Actions 在它内部跑。而我的服务器是**一台外部机器**，GitHub 不会主动把代码推过来，除非专门配一条通道。

```
GitHub 仓库（唯一源）
   ├── GitHub Actions → Pages 自动更新 ✅
   └── 阿里云 ~/blog  → 只是个克隆，没人通知它 ⚠️
```

### 三条路，选了最笨但最稳的

| 方案 | 难度 | 延迟 | 安全性 |
|---|---|---|---|
| **cron 定时拉取** | 低 | 5-10 分钟 | 高（服务器主动出站） |
| Actions 远程 SSH 部署 | 中 | 秒级 | 中（需暴露 22 端口给 GitHub） |
| 手动 `git pull` | 零 | 看心情 | 高 |

**我选 cron。** 理由很简单：它是唯一不用给服务器开放任何入站端口的方案。服务器自己定时出去看一眼有没有新东西，有就拉下来，没有就什么都不做——**攻击面完全没有增加**。

Actions 部署那套虽然秒级，但要把 22 端口对 GitHub 的 IP 段开放，还要把服务器私钥存进仓库 Secrets。对一个两核两 G 的个人博客来说，这个代价换几秒的时效性不值。

### 写进 crontab

**第一步，先确认 npx 的绝对路径。**

```bash
which npx
# /usr/bin/npx
```

这一步不能跳。cron 执行时的 `PATH` 和登录 shell 完全不一样（通常只有 `/usr/bin:/bin`），直接写 `npx` 会报 command not found。

**第二步，编辑定时任务。**

```bash
crontab -e
```

第一次执行会让你选编辑器，选 nano（对应序号 1）。在文件末尾加一行：

```
*/10 * * * * cd /home/admin/blog && git pull --quiet >> /tmp/blog-deploy.log 2>&1 && /usr/bin/npx hexo generate >> /tmp/blog-deploy.log 2>&1
```

**第三步，确认写入正确。**

```bash
crontab -l | grep -v '^#' | grep -v '^$'
```

只过滤出真正生效的任务行。**如果输出两行，说明长命令被误插入了换行**，cron 会把第二行当成一条独立任务，直接报 `bad minute`。

用 `cat -A` 更能看清楚行尾在哪里：

```bash
crontab -l | tail -3 | cat -A
```

![crontab -l 内容：任务行末尾只有一个 $，说明是一整行](/images/deploy/crontab-list.png)

### 这行命令拆开看

| 片段 | 含义 |
|---|---|
| `*/10 * * * *` | 五个字段：分、时、日、月、周。`*/10` = 每 10 分钟 |
| `cd /home/admin/blog` | 进仓库目录 |
| `git pull --quiet` | 拉最新代码 |
| `&&` | 前一条成功才执行后一条 |
| `/usr/bin/npx hexo generate` | 重新生成静态文件 |
| `>> /tmp/blog-deploy.log 2>&1` | 输出追加进日志，出问题能查 |

**注意没有 `hexo clean`。** `generate` 是增量的，只重建变化的文件；`clean` 会把 `public/` 整个删掉重来，构建那几秒站点会短暂 404，而且完全没必要。

### 验证：三步定位法

改完别干等，按这个顺序查，能精准定位问题出在哪一层。

**① 调度层——cron 到底执行了没有**

```bash
sudo grep CRON /var/log/syslog | tail -5
```

看到这种行就说明**定时器确实触发了**：

```
2026-12-05T15:10:01.889710+08:00 ... CRON[6736]: (admin) CMD
(cd /home/admin/blog && git pull --quiet >> /tmp/blog-deploy.log 2>&1 &&
/usr/bin/npx hexo generate >> /tmp/blog-deploy.log 2>&1)
```

![syslog 里的 CRON 记录：15:10:01 准时触发，命令完整](/images/deploy/cron-log.png)

**② 命令层——命令本身跑不跑得通**

```bash
cd ~/blog && git pull --quiet && /usr/bin/npx hexo generate
```

手动跑一遍最直接。**cron 失败 90% 不是命令写错，而是环境变量不对**，所以先把“命令本身没问题”这个变量排除掉。

**③ 结果层——日志里有没有东西**

```bash
cat /tmp/blog-deploy.log
```

有 `INFO Generated: ...` 就是成了。

### 为什么用 HTTPS 而不是 SSH

```bash
git remote -v
# origin  https://github.com/webarserker/webarserker.github.io.git
```

因为**公开仓库用 HTTPS 拉取不需要任何凭据**。如果克隆时用的是 SSH 地址（`git@github.com:...`），cron 执行时找不到对应的密钥环境，`git pull` 会直接失败——那时候要么给服务器配 deploy key，要么改成 HTTPS。

**HTTPS 这一步省掉了密钥管理，也省掉了一次凌晨三点的排查。**

### 最终效果

```
本地写完 → git push
        ├── GitHub Actions → Pages（1-2 分钟）
        └── 阿里云 cron    → 每 10 分钟自动 pull + 构建
```

**推一次，两边都更新。** 而且服务器只读不写，永远不会产生本地修改，所以 `git pull` 不可能冲突——这种“单向同步”的架构是最省心的。

## 九、遗留项

| 项目 | 状态 | 说明 |
|---|---|---|
| HTTPS | 未做 | 需备案完成后才能签域名证书，现阶段 IP 直连是 HTTP 明文 |
| ICP 备案 | 待提交 | 域名注册满 3 天后可提，走湖北管局 |
| Ubuntu Pro | 未订阅 | 可选，用于补 Universe 的 4 个包 |
| NodeSource 的 nodejs | 需关注 | 不受 Ubuntu 补丁体系覆盖 |
| 安全组 | 待收紧 | 建议把 22 端口限制到常用 IP |
| 自动部署 | ✅ 已完成 | cron 每 10 分钟 `git pull` + 构建，见第八节 |

## 十、这套流程的价值

回头看，这次最值钱的不是"搭起来一个站"，而是**把每一步的判断依据讲清楚了**：

- 权限不通，用 `namei -l` 看整条链路，而不是瞎猜
- 版本不对，查包版本而不是内核 ABI 号
- 补丁到没到，查日志里的版本变化而不是"我敲过 upgrade 了"
- 陌生公钥，先看来源标识再判断好坏

这些方法放到任何一台 Linux 服务器上都成立，不局限于阿里云。

**工具会换，判断方法不会。**

---

> 本文所有操作均在本人已付费的云服务器上进行，不涉及任何第三方系统。服务器安全加固请务必遵守《网络安全法》及云服务商的使用协议，未经授权不得对他人系统进行任何测试行为。
