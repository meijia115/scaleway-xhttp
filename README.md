# Scaleway 70 mvCPU / 128 MB 极简 Xray XHTTP + Cloudflare CDN 伪装方案

这套项目专为 **Scaleway Serverless Containers 最低规格（70 mvCPU / 128 MB）** 打造：
- **全程 GitHub 一键搞定**：Scaleway 网页控制台隐藏了 `70 mvCPU / 128 MB` 档位，本仓库内置了 **GitHub Actions 一键开容器工作流**，点一下按钮自动调 API 开通并部署。
- **容器极致减负**：容器内**没有 Nginx、没有 TLS、没有 `geoip.dat` / `geosite.dat`**，只有唯一一个 `xray` 进程，常驻内存约 **15–25 MB**。
- **伪装站完全交给 Cloudflare**：普通访问与扫描探测全在 CF Worker 边缘返回伪装网页，**不碰容器一丝资源**；秘密 XHTTP 路径通过 Workers Routes 的 `None` 规则放行，**走原生 CF CDN 回源，不扣 Worker 请求额度**。
- **全月免费额度内**：Scaleway 每月免费额度为 `200,000 vCPU-s` 和 `400,000 GB-s`。70 mvCPU / 128 MB 单实例 24 小时常驻 31 天消耗 `187,488 vCPU-s` 和 `334,800 GB-s`，全部在免费额度内。

```text
客户端 (VLESS + XHTTP + TLS + 客户端GeoIP分流)
   │
   ▼  HTTPS 443
Cloudflare CDN (小黄云开启 / SSL: Full Strict)
   ├── Route 1: example.com/*                          ──► CF Worker (返回伪装站，不碰容器)
   ├── Route 2: example.com/<XHTTP_PATH>*              ──► None (跳过Worker，原生CDN直通Scaleway)
   └── Route 3: example.com/.well-known/acme-challenge/* ─► None (保障Scaleway证书每90天自动续期)
                                                               │
                                                               ▼  HTTPS (Scaleway网关终结TLS)
                                                     Scaleway 70mvCPU / 128MB 容器
                                                     └─ 唯一进程: xray (0.0.0.0:8080 明文 VLESS XHTTP)
```

---

## 目录说明

| 文件 | 作用 |
| :--- | :--- |
| `Dockerfile` / `entrypoint.sh` / `xray.json.template` | 极简 `linux/amd64` 纯 Xray 镜像（无 Nginx、无 GeoIP） |
| `.github/workflows/deploy.yml` | 推送代码自动构建镜像并推到 GHCR（填了 `SCW_CONTAINER_ID` 后自动重部署） |
| `.github/workflows/provision.yml` + `scripts/provision.py` | **GitHub Actions 一键开通/更新 70 mvCPU / 128 MB 容器** |
| `cf-worker/worker.js` | Cloudflare 伪装网站 Worker（自带静态技术笔记页，也支持反代 CF Pages） |

---

## GitHub 仓库变量总览（全部敏感信息都在 Secrets 里）

打开 GitHub 仓库 → **Settings > Secrets and variables > Actions**：

| 位置 | 变量名 | 是否必填 | 填入内容 |
| :--- | :--- | :--- | :--- |
| **Secrets** | `SCW_SECRET_KEY` | **必填** | Scaleway 控制台 **IAM > API Keys** 生成的 Secret Key |
| **Secrets** | `SCW_PROJECT_ID` | **必填** | Scaleway 控制台 **Project Dashboard > Settings** 里的 Project ID |
| **Secrets** | `XRAY_UUID` | **必填** | VLESS UUID（终端运行 `uuidgen` 生成） |
| **Secrets** | `XHTTP_PATH` | **必填** | XHTTP 秘密路径，必须以 `/` 开头（如 `/static-v3-8f2a9c41`） |
| **Secrets** | `SCW_CONTAINER_ID` | 开完机器后填 | 第 3 步开完容器后从 Summary 复制，填上后以后 `git push` 会自动更新容器 |
| **Variables** | `SCW_REGION` | 可选 | 区域，默认 `nl-ams`（也可填 `fr-par`） |

---

## 小白保姆级教程（共 5 步）

### 第 1 步：把压缩包上传到你的 GitHub 仓库

1. 解压本压缩包，覆盖到你的本地仓库目录（确保 `.github/workflows/` 和 `scripts/` 都在根目录）。
2. 在终端推送到 GitHub：
   ```bash
   git add .
   git commit -m "update provision workflow and readme"
   git push
   ```
3. 打开 GitHub 仓库顶部 **Actions**，等 **Build and Deploy to Scaleway** 跑绿（约 1 分钟），镜像就构建好了。

---

### 第 2 步：把 GHCR 镜像改成 Public（让 Scaleway 能拉取）

> 镜像里不含任何 UUID 和密码，公开非常安全。

1. 点击 GitHub 右上角头像 → **Your profile** → 顶部 **Packages**。
2. 点进与你仓库同名的镜像包 → 右侧 **Package settings** → 拉到底部 **Danger Zone** → **Change visibility** → 改为 **Public**。

---

### 第 3 步：在 GitHub Actions 一键开通 70 mvCPU / 128 MB 容器

1. 先按上方表格，在 GitHub 仓库 **Settings > Secrets and variables > Actions > Secrets** 里填好 4 个必填 Secret：
   - `SCW_SECRET_KEY`
   - `SCW_PROJECT_ID`
   - `XRAY_UUID`
   - `XHTTP_PATH`
2. 点击仓库顶部 **Actions** → 左侧点 **Provision Scaleway 70mCPU Container** → 点击右侧 **Run workflow** → 保持默认（`nl-ams`、`min_scale=1`）点绿色按钮运行。
3. 约 10–20 秒跑绿后，点进这次运行记录，在 **Summary** 里可以看到：
   - **`Container ID`**：顺手复制到 GitHub Secrets 的 `SCW_CONTAINER_ID`（以后改代码推送会自动更新容器）。
   - **`默认域名`**：类似 `xxx.functions.fnc.nl-ams.scw.cloud`，下一步给 Cloudflare 做 CNAME 用。
4. **防扣费提醒**：
   - 脚本已经自动把 `Max Scale` 锁死为 `1`、`Concurrency = 80`、`Timeout = 3600s`。
   - **不要在 Scaleway 网页控制台手动修改该容器的 CPU/内存下拉框**（网页端会强制改回更高档）；以后想改配置直接改 GitHub Secrets 再点一次 **Run workflow** 即可。
   - 建议顺手在 Scaleway **Billing > Billing Alerts** 设一个 `€1` 告警兜底。

---

### 第 4 步：在 Cloudflare 绑定域名、部署伪装站与 3 条路由

假设你要用的自定义域名是 `sub.example.com`：

#### 4.1 绑定 Scaleway 自定义域名（先灰云，后黄云！）
1. 到 Cloudflare 的 **DNS > Records** 添加一条 **CNAME**：
   - Name：`sub`（或 `@`）
   - Target：第 3 步 Summary 里拿到的 Scaleway 默认域名（不带 `https://`）
   - Proxy status：**先关闭小黄云（DNS only / 灰云）**
2. 到 Scaleway 控制台 → **Serverless > Containers** → 点进 `xhttp-ns` → 点进 `scaleway-xhttp` → **Network & Domains > Custom domains** → 添加 `sub.example.com`。
3. 等 1–2 分钟状态变为 **Ready**（Let's Encrypt 证书签发完成）。
4. 回到 Cloudflare DNS，把这条 CNAME **打开小黄云（Proxied）**。
5. 到 Cloudflare **SSL/TLS > Overview** 把加密模式设为 **Full (strict)**，并在 **Edge Certificates** 确认开启 **TLS 1.3**。

#### 4.2 部署伪装 Worker
1. 在 Cloudflare 左侧进入 **Workers & Pages > Create > Create Worker**，起名 `decoy-site`。
2. 点 **Edit code**，把本仓库 `cf-worker/worker.js` 的内容粘贴进去，点 **Deploy**。
   - 零配置直接可用（返回内置静态技术博客页）。
   - 如果想反代你自己的 Cloudflare Pages 站点，在该 Worker 的 **Settings > Variables and Secrets** 添加 `DECOY_HOST = 你的站点.pages.dev`。

#### 4.3 添加 3 条 Workers Routes（核心！）
进入 Cloudflare 你的域名管理页 → 左侧 **Workers Routes** → 依次点击 **Add route**：

| 序号 | Route（匹配规则） | Worker 选择 | 作用 |
| :--- | :--- | :--- | :--- |
| 1 | `sub.example.com/*` | `decoy-site` | 拦截所有普通访问和扫描，直接返回伪装站 |
| 2 | `sub.example.com/static-v3-8f2a9c41*`（换成你的 `XHTTP_PATH`） | **`None`** | 秘密路径跳过 Worker，走原生 CF CDN 直通 Xray |
| 3 | `sub.example.com/.well-known/acme-challenge/*` | **`None`** | 放行 Let's Encrypt 验证，确保每 90 天证书自动续期 |

> **测试伪装**：浏览器打开 `https://sub.example.com/`，看到静态网页即成功。

---

### 第 5 步：客户端配置（GeoIP 分流全在客户端做）

在支持 Xray XHTTP 的客户端（如 v2rayN、Shadowrocket、Hiddify、Mihomo）里新建 VLESS 节点：

| 配置项 | 填写内容 |
| :--- | :--- |
| **协议** | `VLESS` |
| **地址（Address）** | `sub.example.com`（或 Cloudflare 优选 IP） |
| **端口（Port）** | `443` |
| **用户 ID（UUID）** | 与 GitHub Secret `XRAY_UUID` 一致 |
| **加密（Encryption）** | `none` |
| **传输协议（Network）** | `xhttp`（老客户端可能显示为 `splithttp`） |
| **路径（Path）** | 与 GitHub Secret `XHTTP_PATH` 一致（如 `/static-v3-8f2a9c41`） |
| **XHTTP 模式（Mode）** | 优先填 **`packet-up`**（穿透 CF 最稳），也可试 `auto` |
| **TLS** | `tls` |
| **SNI / Host** | `sub.example.com`（填你的真实域名，用优选 IP 时也必须填域名） |
| **Fingerprint** | `chrome` |
| **路由分流** | 在客户端开启 GeoIP / GeoSite 分流规则 |

---

## 常见问题排查

- **Provision 工作流报 403 / 401**：检查 GitHub Secret 里的 `SCW_SECRET_KEY`（必须是 Secret Key，不是 Access Key）和 `SCW_PROJECT_ID` 是否填对、无多余空格。
- **Scaleway 容器状态一直 Error / 拉镜像失败**：检查第 2 步是否把 GHCR Package 改成了 **Public**。
- **报 526 Invalid SSL Certificate**：确认已按第 4.1 步先灰云完成 Scaleway Custom Domain 绑定，且添加了第 3 条 `/.well-known/acme-challenge/* -> None` 路由。
- **连上后卡顿或偶发断流**：客户端 XHTTP 模式改为 **`packet-up`**。
