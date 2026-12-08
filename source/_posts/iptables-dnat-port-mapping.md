---
title: iptables DNAT 端口映射实战：双网卡网关把内网 Tomcat 服务对外暴露
date: 2026-12-08 23:24:00
categories:
  - 技术
  - 网络安全
tags:
  - iptables
  - DNAT
  - NAT
  - 端口映射
  - Linux
abbrlink: iptables-dnat-port-mapping
cover: /images/iptables-dnat/cover.png
top_img: /images/iptables-dnat/cover.png
---

> 免责声明：本文记录的是本地虚拟机环境下的网络实验，仅用于技术学习。请勿对任何未授权的系统、网络进行配置变更或渗透测试，遵守《中华人民共和国网络安全法》。

内网服务对外暴露，最朴素的两种做法：在网关上做**四层端口映射（DNAT）**，或者在前面挂一个**七层反向代理（Nginx）**。两者长得像，原理完全不同。这篇用一台双网卡网关把内网 Tomcat 上的「蜗牛进销存」映射出去，顺手把报文怎么走、坑坑在哪都记清楚。

## 一、实验目的

- 理解 iptables DNAT（目标地址转换）的工作原理与生效位置；
- 用网关 A 的公网地址访问内网 B 上 8080 端口的 Tomcat 服务；
- 走通一条完整双向链路：去包 DNAT、回包 MASQUERADE；
- 分清四层 NAT 与七层反向代理的边界。

## 二、实验环境

| 主机 | 网卡与 IP | 角色 | 部署内容 |
| ---- | ---- | ---- | ---- |
| A（网关服务器） | ens33：192.168.40.10（对外网卡）<br>ens36：192.168.64.10（内网网关网卡） | NAT 网关 | iptables，开启内核 IP 转发 |
| B（后端业务服务器） | ens33：192.168.64.139 | 业务服务器 | Tomcat，8080 端口，部署 woniusales 进销存 |
| 客户端 | 与 192.168.40.0/24 网段互通 | 测试访问端 | 浏览器访问 `http://192.168.40.10/woniusales/` |

业务真实访问地址是 `http://192.168.64.139:8080/woniusales/`，映射后客户端只需要记住网关的 80 端口。

实验配套截图共 6 张：网关 A 的 `ip a`、`route -n`、NAT 规则，后端 B 的 `ip a`、`route -n`，以及客户端访问成功的页面。

## 三、实验原理

DNAT 挂在 nat 表的 `PREROUTING` 链上，在**内核做路由判断之前**就改掉报文的目标 IP 和目标端口。

完整一次访问是这样走的：

1. 客户端发出请求，目标 `192.168.40.10:80`，路径 `/woniusales/`；
2. 报文到达 A 的 ens33，`PREROUTING` 命中 DNAT，目标被改写成 `192.168.64.139:8080`；
3. A 内核重新做路由查询，从 ens36 把报文送进内网，到达 B；
4. B 的 Tomcat 处理请求并生成响应，回包交给自己的默认网关 A；
5. A 在 `POSTROUTING` 做 `MASQUERADE`（SNAT 的动态形式），把回包源地址改成 `192.168.40.10`；
6. 客户端收到响应，全程只觉得自己在和网关 A 通信。

> **划重点**：iptables NAT 是四层功能，只改 IP 和端口，**不解析、也不改写 HTTP 应用层的 URL**。`/woniusales/` 是原样透传给后端的。想改路径、拆请求、做负载均衡，那是七层反向代理（Nginx / HAProxy）的活。

实验成立的四个必要条件：

1. 网关内核开启 `ip_forward`，否则报文进了网卡也过不去另一张网卡；
2. 后端服务器配好指向网关的默认网关，否则回包找不到路；
3. 防火墙、SELinux 放行对应流量；
4. 两条 NAT 规则配合：去包 DNAT，回包 SNAT/MASQUERADE。

## 四、实验步骤

### 步骤 1：配置后端服务器 B

先写网卡配置文件：

```bash
vim /etc/sysconfig/network-scripts/ifcfg-ens33
```

内容如下：

```ini
BOOTPROTO="static"
ONBOOT="yes"
IPADDR=192.168.64.139
NETMASK=255.255.255.0
GATEWAY=192.168.64.10
DNS1=114.114.114.114
DNS2=8.8.8.8
```

重启网络并确认默认路由的下一跳是 `192.168.64.10`：

```bash
systemctl restart network
route -n
```

![后端 B 网卡配置（ip a）](/images/iptables-dnat/b_ip_a.png)

图 1：后端 B `ip a`，ens33 地址为 192.168.64.139/24

![后端 B 默认路由（route -n）](/images/iptables-dnat/b_route.png)

图 2：后端 B `route -n`，默认网关指向 192.168.64.10（网关 A）

接着把业务服务拉起来并自测：

```bash
ss -tlnp | grep 8080
curl http://127.0.0.1:8080/woniusales/
```

实验环境为了排除干扰，先关掉本机拦截策略：

```bash
systemctl stop firewalld
setenforce 0
```

最后 `ping 192.168.64.10` 确认到网关 A 可达。

### 步骤 2：配置网关服务器 A

第一步永远是开转发，这是整个实验的地基。

临时开启（调试用，重启失效）：

```bash
echo 1 > /proc/sys/net/ipv4/ip_forward
```

永久开启：

```bash
vim /etc/sysctl.conf
# 添加下面一行
net.ipv4.ip_forward = 1
sysctl -p
```

校验：`cat /proc/sys/net/ipv4/ip_forward` 输出 `1` 即成功。

![网关 A 双网卡配置（ip a）](/images/iptables-dnat/a_ip_a.png)

图 3：网关 A `ip a`，ens33 为 192.168.40.10/24（对外），ens36 为 192.168.64.10/24（内网网关）

![网关 A 路由表（route -n）](/images/iptables-dnat/a_route.png)

图 4：网关 A `route -n`，默认路由走 ens33（192.168.40.2），内网 64.0/24 走 ens36

第二步写 NAT 规则：

```bash
# 清空 nat 表旧规则（实验环境使用）
iptables -t nat -F

# 放行转发链流量
iptables -F FORWARD
iptables -A FORWARD -j ACCEPT

# DNAT：访问 A 的 ens33 80 端口，转发到 B 的 8080
iptables -t nat -A PREROUTING -p tcp --dport 80 -d 192.168.40.10 -j DNAT --to-destination 192.168.64.139:8080

# 源地址伪装，保证回包能正常回到客户端
iptables -t nat -A POSTROUTING -s 192.168.64.0/24 -j MASQUERADE
```

第三步核对规则有没有落位：

```bash
iptables -t nat -L -n --line-numbers
```

![网关 A NAT 规则（iptables -t nat -L）](/images/iptables-dnat/a_iptables.png)

图 5：PREROUTING 链 DNAT 把 192.168.40.10:80 转发到 192.168.64.139:8080；POSTROUTING 链 MASQUERADE 对内网 64.0/24 做源地址伪装

第四步，网关 A 本机也要放行 80 端口（关闭 firewalld 或单独放行端口均可）。

### 步骤 3：验证实验

客户端浏览器访问 `http://192.168.40.10/woniusales/`，页面正常加载出蜗牛进销存登录页，实验成功。

![客户端访问成功页面](/images/iptables-dnat/success_page.png)

图 6：客户端通过 192.168.40.10 访问，成功打开蜗牛进销存登录页面

## 五、报文流转过程

| 序号 | 位置 | 动作 |
| ---- | ---- | ---- |
| 1 | 客户端 | 发起请求，源 IP 为客户端，目标 `192.168.40.10:80`，路径 `/woniusales/` |
| 2 | A 的 ens33 → PREROUTING | 命中 DNAT，目标改写为 `192.168.64.139:8080` |
| 3 | A 内核路由 + ens36 | 报文转发进入内网，送达 B |
| 4 | B 的 Tomcat | 接收请求、生成响应，回包发给默认网关 A |
| 5 | A 的 POSTROUTING | MASQUERADE，回包源 IP 改成 `192.168.40.10` |
| 6 | 客户端 | 收到响应，一次完整访问闭环 |

## 六、实验中遇到的问题与解决

| 现象 | 原因 | 解决 |
| ---- | ---- | ---- |
| NAT 规则写对了但服务依然访问不了 | 内核 IP 转发没开，报文无法跨网卡转发 | `echo 1 > /proc/sys/net/ipv4/ip_forward`，或写进 `sysctl.conf` 永久生效 |
| 请求发出后一直超时 | B 没配正确的默认网关，回包不知道往哪走 | 配 `GATEWAY=192.168.64.10` 并重启网络 |
| 转发端口混乱，行为时好时坏 | 多条 DNAT 规则同时匹配同一流量 | `iptables -t nat -L -n --line-numbers` 看清顺序，清理多余冲突规则 |
| 流量到不了服务 | firewalld 或 SELinux 拦截 | 实验环境临时 `systemctl stop firewalld` + `setenforce 0` |
| 以为 DNAT 能改写 URL 路径 | 混淆了四层 NAT 与七层反向代理 | 记牢：DNAT 只动 IP 和端口，改路径要靠 Nginx 这类七层代理 |

## 七、实验总结

这次实验里，网关 A 用两张网卡分工：ens33 对外、ens36 做内网网关，靠 iptables DNAT 做端口映射，把内网 Tomcat 服务对外暴露。DNAT 负责改访问目标，MASQUERADE 负责让回包找得回来；而**内核 IP 转发、后端默认网关、防火墙放行**这三件事，任何一件没做到位，实验都会失败。

NAT 站在四层，只认 IP 和端口，不碰 HTTP 应用层内容。这一轮下来，端口映射的配置思路和排错顺序基本就通了：先看转发、再看默认网关、最后看防火墙和规则顺序。
