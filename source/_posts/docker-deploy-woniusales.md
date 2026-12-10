---
title: 容器全删重来：用 Docker 把 woniusales 从换源部署到防火墙放行
date: 2026-12-10 23:40:00
categories:
  - 技术
  - 运维
tags:
  - Docker
  - CentOS
  - MySQL
  - Tomcat
  - iptables
  - 容器化部署
  - 运维实战
abbrlink: docker-deploy-woniusales
---

老师的要求很干脆：**把 Docker 里的容器和镜像全删干净，然后从零再部署一次 woniusales**。

删起来一秒钟，重来要走的却是完整链路：换源、装 Docker、换镜像加速、导离线包、起 MySQL、灌 SQL、起 Tomcat、改 `db.properties`、放行端口。做完这一遍我才算真把「容器不是虚拟机」这件事嚼碎了——下面按实际操作顺序复盘，每一步为什么这么做也一并写下来。

---

## 一、先把 yum 源换掉

CentOS 7 官方源早就停止维护，`yum install` 十有八九卡在 `Could not resolve host: mirrorlist.centos.org`。所以第一件事不是装 Docker，而是让 yum 能干活。

```bash
mkdir -p /etc/yum.repos.d/bak
mv /etc/yum.repos.d/CentOS-*.repo /etc/yum.repos.d/bak/ 2>/dev/null

curl -o /etc/yum.repos.d/CentOS-Base.repo https://mirrors.aliyun.com/repo/Centos-7.repo
```

先备份再替换，是个习惯问题：源改坏了还能 `mv` 回来，不用重装系统。

接着删掉阿里云源里两条**内网域名**：

```bash
sed -i -e '/mirrors.cloud.aliyuncs.com/d' -e '/mirrors.aliyuncs.com/d' /etc/yum.repos.d/CentOS-Base.repo
```

这两行是给阿里云 ECS 内网用的，本地虚拟机解析不到，留着就是每次 `yum` 先卡几秒等超时。

最后清缓存重建：

```bash
yum clean all
yum makecache
```

![换源后清缓存重建索引](https://aka.doubaocdn.com/s/N8aFCMVOqN)

看到 `Metadata Cache Created` 就说明源通了。

## 二、装 wget，再装 Docker

CentOS 7 最小化安装不带 `wget`，而下一步下载 `docker-ce.repo` 要用它，所以先补上：

```bash
yum -y install wget
```

![安装 wget](https://aka.doubaocdn.com/s/c7VldnUcVy)

然后下载 Docker 官方仓库文件。**注意这里我特意走了华为云镜像**：

```bash
wget -O /etc/yum.repos.d/docker-ce.repo https://mirrors.huaweicloud.com/docker-ce/linux/centos/docker-ce.repo
```

![下载 docker-ce.repo](https://aka.doubaocdn.com/s/cl4Hesum0C)

但仓库文件里 `baseurl` 写的还是 `download.docker.com`，国内访问照样慢。所以下载完还要再改一次地址：

```bash
sudo sed -i 's+download.docker.com+mirrors.huaweicloud.com/docker-ce+' /etc/yum.repos.d/docker-ce.repo
sudo yum makecache fast
sudo yum -y install docker-ce
```

这一步是很多人装 Docker 卡半小时的根源：**仓库文件下下来了，里面的下载地址没换**，等于白下。

验证：

```bash
docker -v
```

![docker 版本](https://aka.doubaocdn.com/s/xEoJvfuLEt)

## 三、配置镜像加速并启动

`docker pull` 拉不动镜像的时候，99% 是 registry 被墙。做法是写 `/etc/docker/daemon.json`：

```json
{
  "registry-mirrors": [
    "https://docker.m.daocloud.io",
    "https://docker.1panel.live",
    "https://docker.ckyl.me/",
    "https://docker.chenby.cn",
    "https://docker.hpcloud.cloud",
    "https://ustc-edu-cn.mirror.aliyuncs.com",
    "https://mirror.ccs.tencentyun.com"
  ]
}
```

```bash
systemctl daemon-reload
systemctl start docker
systemctl status docker
```

![docker 运行状态](https://aka.doubaocdn.com/s/uU8USKmw0l)

看到 `Active: active (running)` 才算起来了。`daemon-reload` 不能省——改了 `daemon.json` 不 reload，Docker 仍按旧配置跑，镜像加速等于没配。

> 顺带说一句安全：`mirror` 列表是第三方在做代理，生产环境要慎用公共镜像站，且 `daemon.json` 里**不要**随手加 `insecure-registries`。学习环境图方便，线上别这么干。

## 四、镜像不 pull，直接 load

实验环境是离线包，`mysql-5.6.46.tar`、`tomcat-9.0.33.tar`、`woniusales.war` 都在 Windows 的本机 Downloads 里，先用 Xshell 的 `rz` 之类传到 `/root/`。

```bash
docker images      # 先看当前有哪些（清空后应该是空的）
docker load -i tomcat-9.0.33.tar
docker images
```

![加载 tomcat 离线镜像](https://aka.doubaocdn.com/s/NO6eta3HxU)

![镜像列表里出现 tomcat](https://aka.doubaocdn.com/s/BQVMonVRUS)

`load` 和 `pull` 的区别值得记牢：`pull` 是从 registry 拉 layers，`load` 是读一个打包好的 tar，还原成镜像。离线、内网、比赛环境基本都靠 `load`。

## 五、起 MySQL 容器

先建宿主机上的挂载目录——**数据、配置、日志都放宿主机**，容器删了数据还在，这是容器化部署的基本盘：

```bash
mkdir -p /opt/mysql/{conf,log,mysql-files}
```

然后：

```bash
docker load -i mysql-5.6.46.tar
docker images

docker run -d \
  --name mysql56 \
  -v /opt/mysql:/var/lib/mysql \
  -v /opt/mysql/conf:/etc/mysql \
  -v /opt/mysql/log:/var/log \
  -v /opt/mysql/mysql-files:/var/lib/mysql-files \
  -e MYSQL_ROOT_PASSWORD='123456' \
  -p 3307:3306 \
  mysql:5.6.46
```

![启动 mysql56 容器](https://aka.doubaocdn.com/s/TVIjK4cWKb)

几个参数拆开看：

- `-d` 后台跑，容器不占着终端；
- `-v 宿主:容器` 挂载，`/opt/mysql` 里会立刻出现 MySQL 的数据文件；
- `-e MYSQL_ROOT_PASSWORD` 首次初始化时的 root 密码，**只在数据目录为空时生效**，后面再改这个变量不会覆盖已有密码；
- `-p 3307:3306` 宿主机 3307 → 容器 3306。故意避开 3306，是因为宿主机上可能已经有 MySQL 在监听，端口冲突容器起不来。

```bash
docker ps -a
```

![两个容器状态](https://aka.doubaocdn.com/s/iD8gfLddkr)

## 六、进容器导 SQL

```bash
docker exec -it mysql56 /bin/bash
cd /var/lib/mysql
mysql -uroot -p123456
```

进 MySQL 后：

```sql
create database woniusales default character set utf8;
use woniusales;
source woniusales.sql;
show tables;
```

![show tables 确认表已导入](https://aka.doubaocdn.com/s/cBnYgn02yV)

`woniusales.sql` 也要先传到宿主机的 `/opt/mysql` 或容器里，`source` 才找得到。字符集写 `utf8` 不是可有可无——中文商品名变问号，基本都是这里没设。

```sql
exit;
```

![退出 mysql 回到容器 shell](https://aka.doubaocdn.com/s/rdX6t0LRkH)

## 七、起 Tomcat，把 war 丢进挂载目录

```bash
docker load -i tomcat-9.0.33.tar
mkdir -p /opt/tomcat-docker/{webapps,logs}

docker run -d \
  --name tomcat9033 \
  --privileged=true \
  -v /opt/tomcat-docker/logs:/usr/local/tomcat/logs \
  -v /opt/tomcat-docker/webapps:/usr/local/tomcat/webapps \
  -p 8081:8080 \
  tomcat:9.0.33
```

![启动 tomcat9033 容器](https://aka.doubaocdn.com/s/9JnmTNmz7S)

挂载 `webapps` 之后，部署 war 就不用 `docker cp` 了，直接在宿主机上扔：

```bash
cp woniusales.war /opt/tomcat-docker/webapps
ls /opt/tomcat-docker/webapps
```

Tomcat 检测到 war 会自动解压成 `woniusales/` 目录。

> `--privileged=true` 是练习环境图省事写的，给容器近乎 root 的权限。生产环境能不用就不用，写权限问题用 `--cap-add` 精细给。

## 八、改 db.properties：这里最容易翻车

```bash
vim /opt/tomcat-docker/webapps/woniusales/WEB-INF/classes/db.properties
```

```properties
db_url=jdbc:mysql://192.168.40.129:3307/woniusales?useUnicode=true&characterEncoding=utf8
db_username=root
db_password=123456
db_driver=com.mysql.jdbc.Driver
```

三处必须对上：

1. **IP 写宿主机 `192.168.40.129`，绝不能写 `127.0.0.1`。** 容器里的 `localhost` 是容器自己，不是宿主机；写 127.0.0.1 相当于让 Tomcat 去容器内部找一个没有的数据库，报 `Communications link failure`。
2. **端口写 3307**，也就是 `-p` 暴露出来的宿主机端口，不是容器的 3306。
3. 密码与 `MYSQL_ROOT_PASSWORD` 一致。

改完重启容器让 Tomcat 重新读配置：

```bash
docker restart tomcat9033
```

浏览器访问 `http://192.168.40.129:8081/woniusales/`，登录页出来就说明 Java、数据库、网络三关全通了。

## 九、防火墙放行

容器跑起来了但物理机打不开页面，多半是宿主机防火墙把 8081 挡在外面：

```bash
firewall-cmd --add-port=8081/tcp --permanent
firewall-cmd --reload
```

`--permanent` 写入配置，`--reload` 才真正生效——只敲第一条不 reload，规则不会立刻起作用，这个坑我踩过。

## 十、一遍下来记住的四件事

| 环节 | 一句话 |
| --- | --- |
| 装 Docker | 换源要换两层：yum 源 + `docker-ce.repo` 里的 `baseurl` |
| 镜像 | 离线环境用 `load`，不是 `pull`；镜像加速解决的是 pull |
| 网络 | 容器访问宿主机用宿主机 IP，`localhost` 永远指容器自己 |
| 数据 | `-v` 挂到宿主机，容器随便删，数据不丢 |

容器全删重装这件事，第一次是照着敲命令，第二次才明白每一步都在回答一个问题：**这个文件、这个端口、这个 IP，到底属于宿主机还是属于容器。**

想清楚这条边界，Docker 就不再是「一堆记不住的参数」，而是一个可以随手推倒重建的环境。
