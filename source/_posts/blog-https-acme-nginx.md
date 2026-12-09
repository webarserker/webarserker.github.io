---
title: 博客上线 HTTPS 实录：从「443 连接被拒」到绿锁，顺手排掉三个坑
date: 2026-12-09 16:30:00
categories:
  - 技术
  - 运维
tags:
  - Nginx
  - HTTPS
  - Let's Encrypt
  - certbot
  - 阿里云
  - DNS
  - TLS
  - 运维实战
abbrlink: blog-https-acme-nginx
---

公安备案提交完那天晚上，我想着顺手把 HTTPS 补上，结果一路从 DNS 打到 Nginx，两小时才见到那把绿锁。这篇把过程完整记下来，包括踩的三个坑。

## 一、现象：域名解析好了，网站打不开

ICP 备案下号后，我把域名解析从原来的 GitHub Pages CNAME 删了，换成阿里云轻量服务器的 A 记录。加完去浏览器一看：

```
无法访问此网站
www.webarserker.com 拒绝了我们的连接请求。ERR_CONNECTION_REFUSED
```

第一反应是「解析还没生效」，但 `nslookup` 明明已经指到服务器 IP 了。

真正的原因分两层：

```bash
# 服务器上查端口
ss -lntp | grep -E ':80|:443'
LISTEN 0 511 0.0.0.0:80  users:(("nginx",...))
# 没有 443
```

**Nginx 只监听了 80，浏览器默认先试 https，撞在空气上。** 不是解析问题，是缺一扇门。

## 二、坑 1：只 pull 不 generate

原来自动化里是这样写的（每 10 分钟跑一次）：

```bash
cd /home/admin/blog && git pull --quiet && npx hexo generate
```

看起来没问题。但我改完 `_config.yml` 里的 `url`，push 上去，等了一刻钟，线上页面的 `og:url` 还是 `https://xxx.github.io`。

去服务器一看：`git log` 已经是最新提交，`public/` 目录的时间戳还是三小时前。

原因是那次 `hexo generate` 失败了但没阻断（`&&` 链只保证前一条成功）。后来手动跑了一次才看到真实报错。

**教训：自动化里的每一步都要看日志。** `>> /tmp/blog-deploy.log 2>&1` 加了日志，但没人看日志等于没加。

## 三、坑 2：nginx 1.24 没有 `http2 on;`

写 443 配置时，我按新语法写了：

```nginx
listen 443 ssl;
http2 on;
```

`nginx -t` 直接炸：

```
nginx: [emerg] unknown directive "http2" in /etc/nginx/sites-enabled/blog:66
```

查了一下才想起来：**`http2 on;` 是 nginx 1.25.1 才引入的新指令**，我这是 Ubuntu 自带的 1.24。

老写法：

```nginx
listen 443 ssl http2;
```

一条命令看出你的版本：

```bash
nginx -v
```

## 四、坑 3：`server_name _;` 让 certbot 的 --nginx 插件失效

前面证书我是用 `--webroot` 申请的，没用 `--nginx`。原因是原配置是这样的：

```nginx
server {
    listen 80 default_server;
    server_name _;      # 通配，任何域名都匹配
    ...
}
```

`certbot --nginx` 的工作原理是**去配置里找匹配域名的 server 块，然后帮你改**。`server_name _` 匹配一切，插件反而不知道该改哪个，容易报找不到 server 块。

`--webroot` 就简单粗暴得多：往网站根目录丢一个校验文件，让 CA 从 HTTP 上读回来。

```bash
sudo certbot certonly --webroot -w /home/admin/blog/public \
  -d webarserker.com -d www.webarserker.com \
  --agree-tos -m 你的邮箱 -n
```

输出：

```
Successfully received certificate.
Certificate is saved at: /etc/letsencrypt/live/webarserker.com/fullchain.pem
This certificate expires on 2027-03-09.
```

## 五、最终的 Nginx 配置

三个 server 块，各管一条路：

```nginx
# ① 80：只做证书校验 + 跳转
server {
    listen 80;
    server_name webarserker.com www.webarserker.com;

    location /.well-known/acme-challenge/ {
        root /home/admin/blog/public;   # 续期也要用，不能删
    }

    location / {
        return 301 https://$host$request_uri;
    }
}

# ② 80 兜底：IP 直连照样能开
server {
    listen 80 default_server;
    server_name _;
    root /home/admin/blog/public;
    index index.html;
    ...  # 原来的安全头、日志、try_files 都不动
}

# ③ 443：真正的 HTTPS 入口
server {
    listen 443 ssl http2;
    server_name webarserker.com www.webarserker.com;

    ssl_certificate     /etc/letsencrypt/live/webarserker.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/webarserker.com/privkey.pem;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:SSL:10m;
    ssl_session_tickets off;

    add_header Strict-Transport-Security "max-age=31536000" always;

    root /home/admin/blog/public;
    ...
}
```

改完别急着重启：

```bash
sudo nginx -t                 # 先测
sudo systemctl reload nginx   # 再 reload，不中断连接
```

## 六、别忘续期钩子

Let's Encrypt 的证书只有 **90 天**。certbot 会自动续，但有个坑：**续完不 reload，Nginx 还在用内存里的旧证书**，90 天后照样红锁。

```bash
sudo sed -i '/^\[renewalparams\]/a renew_hook = systemctl reload nginx' \
  /etc/letsencrypt/renewal/webarserker.com.conf

sudo certbot renew --dry-run
```

看到 `Congratulations, all simulated renewals succeeded` 才算真正做完。

关于为什么只有 90 天：短有效期 + 强制自动化，比「一年一换 + 靠人记」更安全，私钥泄露的风险窗口更小。整个行业都在往这个方向走。

## 七、验证清单

```bash
curl -I https://www.webarserker.com      # 200
curl -I http://www.webarserker.com       # 301 -> https
curl -s https://www.webarserker.com | grep 鄂ICP
```

浏览器点地址栏小锁 → 颁发者 `Let's Encrypt`，有效期 90 天 → 收工。

## 八、复盘

| 问题 | 根因 | 一句话解法 |
|---|---|---|
| 域名通了但打不开 | Nginx 没监听 443 | 加 443 server 块 + 证书 |
| 页面一直是旧的 | 只 pull 没 generate | 拉完必须重建，日志要看 |
| `http2` 指令报错 | nginx 1.24 版本老 | `listen 443 ssl http2;` |
| certbot 插件找不到站点 | `server_name _` 通配 | 用 `--webroot` |
| 90 天后可能红锁 | 续期没 reload | 加 `renew_hook` |

最后一句心得：

> **HTTPS 不是「装个证书」就完了，是一条链：DNS → 防火墙 → Nginx 监听 → 证书 → 跳转 → 续期。中间任何一环断了，用户看到的都是「打不开」。**

排查的时候别猜，从下往上一条条 `curl`、`ss`、`tail`，比刷新浏览器一百次有用。
