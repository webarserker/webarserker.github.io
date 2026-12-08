---
title: iptables SNAT 实战：内网主机通过网关共享上网
date: 2026-12-08 23:55:00
categories:
  - 技术
  - 网络安全
tags:
  - iptables
  - SNAT
  - NAT
  - Linux
  - CentOS
  - MASQUERADE
  - 网络转发
abbrlink: iptables-snat-source-nat
cover: /images/snat/ping-test.png
top_img: /images/snat/ping-test.png
---

> 免责声明：本文仅用于本地虚拟机环境的网络技术学习与练习，所有操作均在自建靶场内完成，严禁对任何未授权的网络进行地址转换或转发配置，请遵守《网络安全法》。

> 手把手｜用 iptables SNAT（源地址转换）让内网主机通过网关共享上网，并对比 SNAT 与 DNAT 的区别。

## 一、实验环境

| 主机 | 网卡与 IP | 角色 | 说明 |
| ---- | ---- | ---- | ---- |
| Linux-A（网关服务器） | ens36：`192.168.64.10` | NAT 网关 | 开启内核转发，配置 SNAT 规则 |
| Linux-B（内网测试主机） | ens33：`192.168.64.139` | 内网主机 | 网关指向 `192.168.64.10`，通过 A 访问外网 |

> 说明：本次实验为简化演示，两台机器放在同一个网段；标准生产环境的 SNAT 一般是内网、外网两个不同网段。

## 二、SNAT 原理

SNAT（Source Network Address Translation，源地址转换）工作在 iptables 的 `POSTROUTING` 链，在数据包路由完成、准备从出口网卡送出之前，修改报文的**源 IP**。

内网主机访问外网时，数据包源地址是内网私有 IP，网关在出口把它替换成网关出口 IP，外网服务器收到的请求就像来自网关本身；回程报文由网关根据连接跟踪表再转回内网主机。这样既实现了多台内网主机共享一个出口上网，也隐藏了内网真实地址。

## 三、网关服务器 Linux-A 配置

### 3.1 开启内核 IPv4 转发（必须）

临时生效：

```bash
echo 1 > /proc/sys/net/ipv4/ip_forward
```

永久生效，修改 sysctl 配置：

```bash
vim /etc/sysctl.conf
```

增加一行：

```ini
net.ipv4.ip_forward = 1
```

保存退出，加载配置：

```bash
sysctl -p
```

### 3.2 网卡配置 ifcfg-ens36

```ini
TYPE="Ethernet"
PROXY_METHOD="none"
BROWSER_ONLY="no"
BOOTPROTO="static"
DEFROUTE="yes"
IPV4_FAILURE_FATAL="no"
IPV6INIT="yes"
IPV6_AUTOCONF="yes"
IPV6_DEFROUTE="yes"
IPV6_FAILURE_FATAL="no"
IPV6_ADDR_GEN_MODE="stable-privacy"
NAME="ens36"
DEVICE="ens36"
ONBOOT="yes"
IPADDR=192.168.64.10
NETMASK=255.255.255.0
DNS1=114.114.114.114
DNS2=8.8.8.8
ZONE=public
```

网关 A 网卡配置：

![网关 A ifcfg-ens36 配置](/images/snat/a-gateway-ip.png)

图 1：网关 A `ifcfg-ens36`，IP 为 192.168.64.10

### 3.3 添加 iptables SNAT 规则

和课件写法保持一致，固定源地址转换：

```bash
iptables -t nat -I POSTROUTING -p all -s 192.168.64.139 -o ens36 -j SNAT --to-source 192.168.64.10
```

如果出口 IP 是动态获取，推荐用 `MASQUERADE` 地址伪装，不用手动写固定出口 IP：

```bash
iptables -t nat -I POSTROUTING -s 192.168.64.0/24 -o ens36 -j MASQUERADE
```

保存 iptables 规则，重启后不丢失：

```bash
service iptables save
```

> 本次实验 firewalld 未运行，提示 `FirewallD is not running` 属于正常，不用处理。

SNAT 规则与保存结果：

![SNAT 规则与保存](/images/snat/nat-rules.png)

图 2：添加 SNAT 规则并 `service iptables save` 保存，firewalld 未运行

## 四、内网主机 Linux-B 配置

网卡配置 `ifcfg-ens33`，重点：`GATEWAY` 一定要写网关 A 的 IP `192.168.64.10`。

```ini
TYPE="Ethernet"
PROXY_METHOD="none"
BROWSER_ONLY="no"
BOOTPROTO="static"
DEFROUTE="yes"
IPV4_FAILURE_FATAL="no"
IPV6INIT="yes"
IPV6_AUTOCONF="yes"
IPV6_DEFROUTE="yes"
IPV6_FAILURE_FATAL="no"
IPV6_ADDR_GEN_MODE="stable-privacy"
NAME="ens33"
DEVICE="ens33"
ONBOOT="yes"
IPADDR=192.168.64.139
NETMASK=255.255.255.0
GATEWAY=192.168.64.10
DNS1=114.114.114.114
DNS2=8.8.8.8
ZONE=public
```

内网主机 B 网卡配置：

![内网 B ifcfg-ens33 配置](/images/snat/b-server-ip.png)

图 3：内网 B `ifcfg-ens33`，IP 为 192.168.64.139，网关指向 192.168.64.10

重启网络服务：

```bash
systemctl restart network
```

## 五、测试验证

在 Linux-B 内网主机执行 ping 测试：

```bash
ping www.baidu.com
```

成功返回结果：

```
PING www.baidu.com (36.152.44.132) 56(84) bytes of data.
64 bytes from 36.152.44.132 (36.152.44.132): icmp_seq=1 ttl=127 time=52.6 ms
64 bytes from 36.152.44.132 (36.152.44.132): icmp_seq=2 ttl=127 time=50.1 ms
64 bytes from 36.152.44.132 (36.152.44.132): icmp_seq=3 ttl=127 time=100 ms
64 bytes from 36.152.44.132 (36.152.44.132): icmp_seq=4 ttl=127 time=133 ms
--- www.baidu.com ping statistics ---
6 packets transmitted, 6 received, 0% packet loss
```

丢包率 0%，代表 SNAT 转发生效。

![ping 外网测试结果](/images/snat/ping-test.png)

图 4：内网 B ping 百度，6 包全通、0% 丢包

查看 nat 表确认规则：

```bash
iptables -t nat -L -n
```

## 六、SNAT 与 DNAT 对比

| 项目 | SNAT | DNAT |
| ---- | ---- | ---- |
| 修改对象 | 源 IP | 目的 IP |
| 所在链 | POSTROUTING（送出前） | PREROUTING（刚进入） |
| 典型用途 | 内网主机共享上网 | 外网访问内网服务器（端口映射） |
| 典型动作 | `-j SNAT` / `-j MASQUERADE` | `-j DNAT --to-destination` |
| 发起方向 | 内网主动访问外网 | 外网主动访问内网 |

补充区分：

- `SNAT` 适合固定公网出口 IP；
- `MASQUERADE` 适合动态 IP（拨号、DHCP），自动取出口网卡当前 IP；
- SNAT 单向，只能内网主动访问外网；外网要主动访问内网，需要配 DNAT。

## 七、踩坑记录

1. **内核转发未开启**：`ip_forward=1` 是重中之重，不开启转发，数据包无法跨网卡转发，直接不通。
2. **B 没配默认网关**：内网主机不知道把外网报文发给谁，必须把 `GATEWAY` 指向网关 A 的内网口。
3. **出口网卡写错**：`-o` 必须指定对外的那张网卡，写成内网网卡会导致转发失败。
4. **防火墙混用**：firewalld 和 iptables 不要同时混用，实验时按需关闭或正确放行。
5. **多条默认路由冲突**：多网卡网关环境下，路由优先级（metric）会影响转发，数值越小优先级越高。

## 八、实验小结

本次实验在网关 A 上开启内核转发，通过 iptables `POSTROUTING` 链配置 SNAT 规则，把内网主机 B 的访问源地址转换为网关出口 IP，实现内网主机共享上网。SNAT 改源地址、DNAT 改目的地址，两者分别对应「内网出去」和「外网进来」两个方向；`ip_forward` 转发开关、正确的默认网关、出口网卡指定，是实验成功的必要条件。

**一句话流程**：网关开启 `ip_forward` → 配置 iptables nat 表 `POSTROUTING` SNAT 规则 → 内网主机网关指向网关机器 → 测试外网连通。
