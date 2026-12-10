---
title: 裸 IP 访问报「不安全」？不是站点坏了——一次 Nginx 静默加固实录
date: 2026-12-10 17:50:00
categories:
  - 技术
  - 运维
tags:
  - Nginx
  - HTTPS
  - TLS
  - SNI
  - Let's Encrypt
  - 证书
  - 网络安全
  - 运维实战
abbrlink: nginx-bare-ip-hardening
---

备案全部通过那晚，我顺手在浏览器里敲了一下 `https://121.196.209.106`，地址栏一片红：「不安全」。

那一刻我以为站点出事了。查完才明白：**站点一点没坏，是我自己敲错了门。**

这篇把整件事记下来——为什么裸 IP 必然告警、只能「连上了但不放心」到什么程度、怎么用两个 `default_server` 把它静默掉，以及顺手纠正我在这件事上想错的两个地方（80 端口到底关没关、webroot 里那个校验文件能不能被人拿去签证书）。

## 一、先定性：这不是故障，是数学问题

证书是签给**域名**的，不是签给 IP 的。

我这张 Let's Encrypt 证书的 SAN（Subject Alternative Name）里只有两条：`webarserker.com`、`www.webarserker.com`。**没有 IP。**

浏览器访问 HTTPS 时会做一件事：拿到证书后，检查「证书里有没有我请求的这个主机名」。我用 IP 请求，证书里没有这个 IP，检查失败 → 弹警告。这个逻辑和服务器健不健康完全无关，**证书里没有的东西，它永远对不上**。

顺便说一个常见误解：公网 IP 也是能签 IP 证书的，但要走专门的 IP 证书流程，价格高、审核严，DV（域名验证）证书根本不发。个人博客完全没必要碰。

## 二、为什么以前「连得上」

这里有个细节值得掰开，因为它解释了「为什么警告不是连不上」。

改造前，我的 443 只有一个 server 块，配置大致是：

```nginx
server {
    listen 443 ssl http2;
    server_name webarserker.com www.webarserker.com;
    ssl_certificate     /etc/letsencrypt/live/webarserker.com/fullchain.pem;
    ...
}
```

`server_name` 写着域名，看起来「只认域名」。但实际上 **nginx 在 443 上只有一个 server 块时，它会成为隐式的默认块**：不管客户端送来什么 SNI（或者干脆不带 SNI），只要没有更精确的匹配，请求就落到它身上。

于是流程变成：

1. TCP 三次握手 —— 成功
2. TLS 握手 —— 成功，nginx 把 `webarserker.com` 的证书递过来
3. 浏览器校验 —— 证书里没有这个 IP，**告警**

所以那天的真实情况是：**能连上，只是浏览器不放心。** 我一开始以为是站点暴雷，纯属自己吓自己。

一句话对比：

> 以前是「门开了，但你不认识路，进去心里发毛」；
> 现在是「门压根不开」。

## 三、加固：两个 `default_server`

思路很简单——**把「报不出名字的访客」单独接走，别让他们挤进正门。**

```nginx
# ① 裸 IP 的 HTTP：直接掐断
server {
    listen 80 default_server;
    server_name _;
    return 444;
}

# ② 裸 IP 的 HTTPS：握手阶段就拒
server {
    listen 443 ssl default_server;
    server_name _;
    ssl_certificate     /etc/letsencrypt/live/webarserker.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/webarserker.com/privkey.pem;
    ssl_reject_handshake on;
}
```

几个点值得说清楚：

**为什么是 `return 444`，不是 403 / 404？**
`444` 是 nginx 私有的状态码，含义是「不返回任何响应，直接关闭连接」。客户端看到的就是连接被掐断，连状态码都收不到。相比返回 403，它更省资源，也不给扫描器留下任何指纹——**你连我是什么服务器都别想知道。**

**为什么 `ssl_reject_handshake on` 还要带那两行证书？**
因为 nginx 要求任何 `listen 443 ssl` 的 server 块都必须能定位到证书，否则 `nginx -t` 直接过不去。加上 `ssl_reject_handshake` 之后，这个块在任何握手开始前就把连接拒了，**证书根本不会发出去**，那两行只是为了让配置合法。

**为什么一定要 `default_server`？**
这是兜底标记。nginx 靠 Host / SNI 选块，选不到的时候落到标了 `default_server` 的那个。不标，它就会随机挑一个当默认——那正是改造前的隐患。

改完照例：

```bash
sudo nginx -t && sudo systemctl reload nginx
```

**记住：改之前先备份** `cp /etc/nginx/sites-available/blog /etc/nginx/sites-available/blog.bak.$(date +%Y%m%d%H%M)`。配置这活儿，手一抖就是整站下线，备份是唯一的安全网。

## 四、最容易搞错：80 端口到底关没关

加固完，我第一反应是「完了，80 被我挡了，那 CA 还怎么来续期？」

**答案是：80 端口一个没关。**

看配置：兜底块写的是 `listen 80 default_server;`——**端口是开着的，监听着，只是不认的人一律不理。**

真正决定「谁能进来」的，是下面这条匹配顺序：

1. 客户端连上 80
2. nginx 读 `Host` 头
3. 带 `webarserker.com` → 命中域名那个 server 块
4. 不带 / 是 IP → 命中兜底块 → `return 444`

而 ACME 来验证时，带的是**正确域名**，所以它走的是第 3 条，落在域名块里。域名块里那条 ACME location 还写在 `return 301` 之前：

```nginx
location /.well-known/acme-challenge/ {
    root /home/admin/blog/public;
}
location / {
    return 301 https://$host$request_uri;
}
```

location 的匹配优先于 `return` 的前提是——**顺序写对**。ACME 这条必须在跳转之前，否则 CA 还没读到文件就被 301 踢到 443 去了。

拿实测说话：

```bash
sudo certbot renew --dry-run
```

输出 `Congratulations, all simulated renewals succeeded`，说明这条路是通的。

**但这里有个硬约束必须记住：HTTP-01 挑战要求 80 端口对公网可达。** 哪天真把 80 关死（比如上了 CDN 或者强制防火墙），续期会立刻失败，那时候只能改用：

- **DNS-01**：往 DNS 加一条 `_acme-challenge` 的 TXT 记录
- **tls-alpn-01**：走 443 端口

所以「关 80 更安全」这句话，对 HTTP-01 来说是**直接断粮**。

## 五、顺手纠正两个想错的地方

### 1. webroot 里那个校验文件，被人拷走也没用

我一开始担心：`.well-known/acme-challenge/` 下那个文件名古怪的小文件，万一泄露了，别人是不是能拿它去申请我的域名证书？

想错了。那个文件不是凭证，是**「我能控制这个域名」的一次性证据**。

验证时 CA 是这么干的：它给客户端一个**新随机 token** → 客户端把 token 写到网站根目录 → CA 从 `http://你的域名/.well-known/acme-challenge/<token>` 读回来逐字比对。

关键在最后一步：**CA 访问的是「这个域名解析到的服务器」。** 域名还指向你的机器，CA 读到的就是你的机器上的内容。别人手里捏着几份旧文件，域名不指向他，一点用没有。

真正的风险从来不是文件泄露，而是：**能改 DNS 解析，或者已经拿下了你的服务器。** 后者等于控制了域名，直接就能签，根本不用偷文件。

### 2. 私钥永远不出那台机器

顺着上面聊到私钥，这里补一句最该记住的：

**私钥就是一个数字，生成在本地，一辈子不该离开生成它的机器。**

- 提交给 CA 的是 **CSR**（公钥 + 域名 + 用私钥做的签名），不是私钥本身
- 签名是「**私钥签、公钥验**」，和「公钥加密、私钥解密」方向**相反**
- 验签成功恢复出来的是**哈希**，不是私钥；公钥在数学上反推不出私钥
- 存放权限 `600`、属主 `root`，放 `/etc/letsencrypt/live/<域名>/`

还有一个坑：**别把私钥放进 Hexo 的 `source/`**。`hexo clean` 和构建都会动那个目录，哪天顺手一起提交上 GitHub，就是另一个故事了。

## 六、验证：四式打完收工

| 访问方式 | 期望结果 | 命令 |
| --- | --- | --- |
| 域名 https | 200 | `curl -I https://www.webarserker.com` |
| 域名 http | 301 → https | `curl -I http://www.webarserker.com` |
| 裸 IP http | 连接被掐断 | `curl -m 5 http://121.196.209.106` |
| 裸 IP https | 握手失败（000） | `curl -m 5 -k https://121.196.209.106` |

再顺手看一眼协议层，确保证书和加密套件都是好的：

```bash
echo | openssl s_client -connect www.webarserker.com:443 \
  -servername www.webarserker.com 2>/dev/null \
  | grep -E "Protocol|Cipher|Server Temp Key"
```

输出里有 `Server Temp Key: X25519, 253 bits`，说明用的是 ECDHE 临时密钥，**前向保密（PFS）是开着的**——以后就算私钥泄露，也解不开今天录下来的流量。

## 七、复盘

| 问题 | 根因 | 解法 |
| --- | --- | --- |
| 裸 IP 访问报「不安全」 | 证书只签域名，SNI 对不上 | 属正常现象，不是故障 |
| 以为站点暴雷 | 443 只有一个块，隐式兜底 | 加 `default_server` 明确兜底 |
| 裸 IP 还能进站 | 默认块把站点喂给了 IP | 兜底块 `return 444` |
| 裸 IP https 递证书 | 没有拒绝握手 | `ssl_reject_handshake on` |
| 担心 80 关了 CA 进不来 | 混淆「关端口」和「不认人」 | 80 仍 `listen`，只挡 Host 不对的 |
| 想换 DNS-01 时续期失败 | HTTP-01 必须 80 可达 | 真要关 80，必须先切挑战方式 |

最后一句心得：

> **加固不是把门焊死，是把门卫换成只认名单的那种。** 焊死门，自己的钥匙也进不来；换门卫，认的人照进，不认的人连话都说不上一句。

顺便，这也是我这段学安全最上头的地方：**很多「看起来像故障」的东西，剥开都是协议设计上的必然。** 判断它是故障还是设计，靠的不是刷新浏览器，是知道这个链条上每一环在干什么。
