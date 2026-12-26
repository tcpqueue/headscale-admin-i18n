<div align="center">

# Headscale Admin i18n

**可自托管的 Headscale 管理台，支持简体中文和英文**

[![已验证 Headscale v0.29.9](https://img.shields.io/badge/Headscale-v0.29.9-2563eb?style=flat-square)](https://github.com/juanfont/headscale/releases/tag/v0.29.9)
[![SvelteKit 静态构建](https://img.shields.io/badge/SvelteKit-static-ff3e00?style=flat-square)](svelte.config.js)
[![GPL v3 许可证](https://img.shields.io/badge/license-GPL--3.0-117864?style=flat-square)](LICENSE)

[English](README.md) · **简体中文** · [界面截图](docs/images) · [网络拓扑](#网络拓扑) · [快速开始](#快速开始) · [部署](#部署) · [测试](#测试) · [反馈问题](https://github.com/tcpqueue/headscale-admin-i18n/issues)

</div>

通过浏览器管理 [Headscale](https://github.com/juanfont/headscale) 用户、注册设备、审批子网路由，并在拓扑图上查看访问策略命中的设备和端口。管理台可以和 Headscale 共用域名，放在 `/admin/` 目录。浏览器直接调用 Headscale REST API，服务器只需要托管前端静态文件。

![Headscale 控制中心、三台子网代理、六个通告子网和七台终端](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/topology-zh.png)

<details>
<summary>查看仪表盘、节点、用户和路由审批</summary>

![深色主题仪表盘，显示数据库连接、节点在线率和路由审批情况](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/dashboard-zh.png)
![节点列表显示 IP、归属、标签和最后活跃时间](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/nodes-zh.png)
![用户列表按节点在线情况筛选，标签预授权密钥单独管理](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/users-zh.png)

![三台示例子网路由器的路由审批界面](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/routes-zh.png)
![英文浅色主题仪表盘](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/dashboard-en.png)

所有截图均使用虚构的网络数据。

</details>

## 功能

| 模块 | 常用操作 |
| --- | --- |
| [网络拓扑](#网络拓扑) | 搜索设备，查看子网通告和审批状态，追溯出站访问匹配的规则与端口 |
| 用户 | 按用户名、邮箱或 ID 搜索，区分有在线节点、节点全部离线和没有节点的账号 |
| 设备 | 通过认证 ID 或注册链接添加节点，处理待批准的认证请求，管理标签和到期时间 |
| 路由 | 同时查看已通告与已批准的路由。撤销出口节点时一并移除 IPv4 和 IPv6 默认路由，保留其他子网 |
| 密钥 | 创建用户预授权密钥或仅绑定标签的预授权密钥。轮换管理密钥时先验证新密钥，再使旧密钥失效 |
| 访问控制 | 编辑用户组、主机、标签归属、ACL 和 SSH 规则，保存前调用 Headscale 校验策略 |
| 运维 | 检查数据库连接，筛选在线设备，导出 JSON 或 CSV，生成客户端接入命令 |

**兼容范围**　管理台 v1.0.0 已在 Headscale [v0.29.8](https://github.com/juanfont/headscale/releases/tag/v0.29.8) 和 [v0.29.9](https://github.com/juanfont/headscale/releases/tag/v0.29.9) 上通过接口测试。两个版本使用相同的[管理 API](https://github.com/juanfont/headscale/blob/v0.29.9/proto/headscale/v1/headscale.proto)。页面顶部的 `API v0.29.8` 表示构建时的适配版本。要查看服务端实际版本，请在服务器上运行 `headscale version`。

## 网络拓扑

打开 **网络拓扑 → 网络结构**，按设备名、用户、标签、IP 或网段查找节点。蓝色虚线连接控制中心和节点。子网分支区分主路由、其他已批准路由、待批准路由和已批准但未通告的路由。地球图标表示出口路由。节点状态跟随管理台的刷新间隔更新。

选择设备，点击 **查看此节点的访问路径**。箭头上标有策略匹配的服务，展开目标可查看选择器和规则编号。下图中，TCP 443 规则只覆盖 `10.42.0.0/16` 内的 `10.42.0.8`。此视图仅纳入已批准且仍在通告的路由。在其他地方修改策略后，点击 **重新读取策略** 获取新配置。

![从示例工作站查看 ACL 与 Grants 匹配的目标、端口和规则](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/policy-zh.png)

拓扑图以只读方式预览常见 ACL 与 IP Grants，支持用户、组、标签、主机别名、IPv4 和 IPv6 网段及常用自动组。带有 `via` 或设备状态限制的授权会跳过。此视图不评估 SSH、应用权限和客户端防火墙，也不展示实际点对点会话或 DERP 中继路径。没有匹配结果不能证明访问被拒绝，调整权限前请核对 [Headscale 策略文档](https://headscale.net/stable/ref/policy/)。

## 快速开始

使用默认路径 `/admin/` 时，可以直接下载 [v1.0.0 部署包和校验文件](https://github.com/tcpqueue/headscale-admin-i18n/releases/tag/v1.0.0)。将压缩包中的 `admin/` 放到网站根目录，按[部署说明](#部署)配置路由回退，然后从第 2 步开始。

### 从源码构建

构建机需要 Git、Node.js 22 和 npm。请先准备可通过 HTTPS 访问的 Headscale 服务。以下命令适用于 Linux、WSL 等 POSIX Shell 环境。

```sh
git clone https://github.com/tcpqueue/headscale-admin-i18n.git
cd headscale-admin-i18n
npm ci
npm run check
ENDPOINT=/admin npm run build
```

1. 将 **`build/` 里面的文件**发布至网站根目录下的 `admin/`，确认入口文件为 `admin/index.html`。按[部署说明](#部署)配置前端路由回退。
2. 在 Headscale 服务器上执行 `headscale apikeys create`，立即妥善保存完整的 API 密钥。设备入网使用的预授权密钥无法登录管理台。
3. 打开 `https://headscale.example.com/admin/`，选择语言，进入「设置」。同域部署时将 API 地址留空即可。手动填写时只需输入服务地址，例如 `https://headscale.example.com`，前端会自动追加 `/api/v1`。
4. 输入 API 密钥，按需选择是否在浏览器记住密钥，点击「保存设置」。打开节点列表并刷新，确认导航与数据能恢复。

> [!IMPORTANT]
> 请仅在自己控制的 HTTPS 管理台中输入密钥。浏览器会将密钥作为 Bearer 令牌发送至所配置的 API 地址。建议根据使用场景在网络或反向代理层限制管理台与 API 的访问范围。

## 部署

默认路径为 `/admin`。如需其他子路径，在构建时设置 `ENDPOINT`，并同步调整网站目录与反向代理配置。静态站点运行时无需安装 Node.js。

| 请求 | 处理方式 |
| --- | --- |
| `/admin/`、`/admin/_app/*` | 返回本次构建的 HTML 和静态资源 |
| `/admin/nodes/42/` | 找不到对应文件时返回管理台入口，由前端加载节点详情 |
| `/api/v1/*` | 交给 Headscale 处理，保留浏览器的 Authorization 请求头 |
| 其他路径 | 保持现有 Headscale 配置 |

### Nginx 与宝塔面板

将 [Nginx 配置片段](docs/nginx-admin.conf) 放入现有 HTTPS 站点的 `server` 块。宝塔用户可进入「网站 → 设置 → 配置文件」。如果已有相同的 `location`，请直接修改原有规则，避免重复定义。保留现有 Headscale 反向代理。

```nginx
location = /admin {
    return 301 /admin/;
}

location ^~ /admin/ {
    index index.html;
    try_files $uri $uri/ /admin/index.html;
    expires -1;
}
```

先用 `nginx -t` 检查配置，再重载 Nginx。跨域部署时，在 API 代理上为管理台的确切来源配置 CORS，允许 Authorization、Content-Type 请求头、所需 HTTP 方法及 OPTIONS 预检请求。

### 升级与回滚

先在独立目录完成构建，将旧版 `admin/` 完整备份到网站根目录之外。整体切换目录，避免混用不同版本的 HTML 和 JavaScript。上线后验证首页、节点详情页直接刷新和登录后的节点列表。出现异常可切回旧目录。前端回滚不会撤销已通过 API 写入的更改。

仓库中保留的旧版 Compose 示例、Windows 打包脚本和 Docker 发布工作流仍指向上游镜像。部署本分支请使用上面的发布包或源码构建流程。

## 密钥和策略

- **存储范围**　勾选记住密钥时使用 `localStorage`，取消勾选后使用当前标签页的 `sessionStorage`。两者均可被同源脚本读取，请避免在共享设备或同时托管不可信脚本的站点上使用。
- **启动验证**　每次打开页面都会重新校验密钥。网络暂时不可用时自动重试，收到 401 时隐藏管理页面并返回设置。「清除此浏览器中的密钥」仅删除浏览器副本。怀疑密钥泄露时还需在服务器上撤销。
- **预授权密钥**　创建时及时保存完整值。列表里带星号的前缀不能用于设备入网。导出文件和接入命令可能含有敏感信息。
- **访问策略**　通过 API 写入策略需要启用数据库策略模式。JSON 编辑器保留 `grants`、`nodeAttrs`、`tests`、`sshTests` 等扩展字段。保存时会重新格式化 JSON 并移除注释，请先备份原始策略。文件模式需要在服务器上更新策略文件。
- **IP 回填**　服务端会检查整个网络。本地预览无法预测所有地址增删操作。

更多细节见 Headscale 官方 [API 指南](https://headscale.net/stable/ref/api/)和[策略文档](https://headscale.net/stable/ref/policy/)。

## 常见问题

| 现象 | 建议检查 |
| --- | --- |
| 侧边栏只有「设置」 | 检查 API 地址和 `GET /api/v1/apikey` 的返回值。401 表示凭据未通过验证。若返回 200 且内容为 HTML，请检查代理分流 |
| 直接刷新详情页出现 404 | 核对构建路径和 `/admin/index.html` 回退规则。回退只应覆盖管理台目录 |
| 升级后仍是旧界面 | 对比线上和本地的 `/admin/_app/version.json`，再强制刷新。清除站点数据也会删除记住的密钥 |
| 策略校验通过却无法保存 | 查看服务端策略模式和接口错误信息。文件模式需要在服务器上更新 |

## 测试

请先用默认 `/admin` 路径完成构建。浏览器测试会在 Chromium 内拦截请求并使用虚构凭据。可选的集成测试会在本机回环地址启动临时 Headscale 实例，使用独立的 SQLite 数据库和密钥。

```sh
npm test -- --run
npx playwright install chromium --only-shell
npm run test:browser

# Linux 环境下使用官方 v0.29.8 或 v0.29.9 可执行文件
HEADSCALE_BIN=/absolute/path/to/headscale npm test -- --run
```

| 测试 | 覆盖范围 |
| --- | --- |
| [12 项单元测试](src/index.test.ts) | 密钥存储、接口异常、策略字段保留、路由和到期行为 |
| [10 项拓扑测试](tests/topology.test.ts) | 路由状态、双栈出口、网段重叠、用户组和规则匹配 |
| [7 项集成测试](tests/headscale.integration.test.ts) | 真实接口读写、认证审批、密钥过期。未设置 HEADSCALE_BIN 时跳过 |
| [17 项浏览器回归](tests/browser.mjs) | 首次登录、会话恢复、旧版存储兼容、网络恢复、密钥撤销、只读拓扑交互、筛选、排序、预授权密钥布局和复制、手机操作和主题切换 |

## 参与贡献与许可证

[提交问题](https://github.com/tcpqueue/headscale-admin-i18n/issues/new)时，请注明服务端版本、浏览器、部署路径和复现步骤，移除密钥、请求头、内部主机名和网络数据。修改翻译时请同步更新[两份语言文件](src/lib/locales)，并执行 `npm run i18n:check`。

本项目是独立维护的社区分支，基于 [serein-213/headscale-admin-il18n](https://github.com/serein-213/headscale-admin-il18n) 和 [GoodiesHQ/headscale-admin](https://github.com/GoodiesHQ/headscale-admin) 开发，沿用 [GNU GPL v3](LICENSE) 开源许可证。
