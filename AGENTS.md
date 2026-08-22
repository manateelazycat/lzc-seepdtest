# LibreSpeed Speedtest - LPK 发布流程

## 项目概述

本项目是 LibreSpeed 网速测试工具的 LPK 包（懒猫微服应用包）。LPK 包含 Docker 镜像引用和元数据，部署到懒猫微服时拉取对应镜像启动。

## 发布新版本流程

### 1. 一键构建 & 推送（推荐）

```bash
# 使用当前版本号（从 package.json 读取）
./scripts/build-and-push.sh

# 指定版本号
./scripts/build-and-push.sh 6.5.0

# 单架构模式（更快，用于调试）
./scripts/build-and-push.sh 6.5.0 --single
```

脚本自动完成：
- ✅ 更新所有文件中的版本号（package.json, package.yml, lzc-build.yml, lzc-manifest.yml, scripts/build-and-push.sh）
- ✅ 构建 Docker 镜像（多架构 amd64 + arm64，或单架构）
- ✅ 推送镜像到 `registry.lazycat.cloud/lnks/librespeed-speedtest:<version>`
- ✅ docker push 自动重试（最多 5 次，解决 registry 临时 "blob upload unknown" 错误）
- ✅ 构建 LPK 包到 `release/` 目录

### 2. 产物

- **LPK 包**: `release/cloud.lazycat.app.librespeed-speedtest-v<version>.lpk`
- **Docker 镜像**: `registry.lazycat.cloud/lnks/librespeed-speedtest:<version>`

### 3. 部署到懒猫微服

```bash
lzc-cli lpk install release/cloud.lazycat.app.librespeed-speedtest-v<version>.lpk
```

### 4. 商店发布

```bash
lzc-cli appstore publish release/cloud.lazycat.app.librespeed-speedtest-v<version>.lpk
```

## 文件说明

| 文件 | 作用 |
|------|------|
| `package.json` | npm 包版本 |
| `package.yml` | LPK V2 元数据（版本号） |
| `lzc-manifest.yml` | LPK 应用清单（镜像引用、路由等） |
| `lzc-build.yml` | LPK 构建配置 |
| `lzc-deploy-params.yml` | 部署参数定义 |
| `scripts/build-and-push.sh` | 构建 & 推送脚本（含重试） |

## 常见问题

### docker push 报 "blob upload unknown to registry"

这是 registry 的临时问题，脚本已内置自动重试（最多 5 次）。如果仍然失败，等待几分钟后重新运行脚本即可。

### 多架构构建太慢

多架构构建需要 QEMU 模拟 arm64，耗时较长。使用 `--single` 参数只构建当前架构，速度更快：

```bash
./scripts/build-and-push.sh 6.5.0 --single
```

### 需要先登录 registry

确保已登录：

```bash
docker login registry.lazycat.cloud
```
