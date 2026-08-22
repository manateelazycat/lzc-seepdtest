#!/bin/bash
# ============================================================
# LibreSpeed Speedtest - Docker 镜像构建 & 推送 & LPK 打包
#
# 用法:
#   ./scripts/build-and-push.sh                 # 使用 package.json 中的版本
#   ./scripts/build-and-push.sh 6.5.0           # 指定版本号
#   ./scripts/build-and-push.sh 6.5.0 --single  # 仅构建当前架构（更快，用于调试）
#
# 特性:
#   - docker push 自动重试（最多 5 次，解决 registry 临时错误）
#   - 多架构构建 (amd64 + arm64) 或单架构
#   - 自动更新所有版本号文件
#   - 自动构建 LPK 包
# ============================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

# ---------- 配置 ----------
REGISTRY="registry.lazycat.cloud"
REGISTRY_USER="lnks"
IMAGE_NAME="librespeed-speedtest"
MAX_RETRIES=5
RETRY_DELAY=3

# ---------- 颜色输出 ----------
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

info()  { echo -e "${BLUE}[INFO]${NC} $1"; }
ok()    { echo -e "${GREEN}[OK]${NC} $1"; }
warn()  { echo -e "${YELLOW}[WARN]${NC} $1"; }
err()   { echo -e "${RED}[ERROR]${NC} $1"; }

# ---------- 解析参数 ----------
VERSION=""
SINGLE_PLATFORM=false

for arg in "$@"; do
  case "$arg" in
    --single|--single-platform)
      SINGLE_PLATFORM=true
      ;;
    --help|-h)
      echo "用法: $0 [版本号] [--single]"
      echo "  版本号        默认为 package.json 中的版本"
      echo "  --single      仅构建当前架构（默认多架构）"
      exit 0
      ;;
    *)
      if [[ "$arg" =~ ^[0-9]+\.[0-9]+\.[0-9]+ ]]; then
        VERSION="$arg"
      fi
      ;;
  esac
done

# 如果未指定版本，从 package.json 读取
if [ -z "$VERSION" ]; then
  VERSION=$(grep '"version"' "${PROJECT_DIR}/package.json" | head -1 | sed 's/.*"version": "\(.*\)".*/\1/')
  info "从 package.json 读取版本号: ${VERSION}"
fi

FULL_IMAGE_TAG="${REGISTRY}/${REGISTRY_USER}/${IMAGE_NAME}:${VERSION}"

# ---------- 标题 ----------
echo ""
echo "=============================================="
echo "  LibreSpeed 构建 & 推送"
echo "  版本: ${VERSION}"
echo "  镜像: ${FULL_IMAGE_TAG}"
if $SINGLE_PLATFORM; then
  echo "  架构: $(uname -m) (单架构)"
else
  echo "  架构: linux/amd64, linux/arm64 (多架构)"
fi
echo "=============================================="
echo ""

cd "${PROJECT_DIR}"

# ---------- 步骤 0: 更新版本号 ----------
echo "───────────────────────────────────────────────"
info "步骤 0/5: 更新版本号到 ${VERSION}"
echo "───────────────────────────────────────────────"

update_version_in_file() {
  local file="$1"
  local pattern="$2"
  local replacement="$3"
  if grep -q "$pattern" "$file" 2>/dev/null; then
    sed -i "s/$pattern/$replacement/g" "$file"
    ok "已更新: $file"
  else
    warn "未在 $file 中找到匹配模式: $pattern"
  fi
}

update_version_in_file "package.json"      '"version": "[0-9.]*"'       "\"version\": \"${VERSION}\""
update_version_in_file "package.yml"       'version: [0-9.]*'           "version: ${VERSION}"
update_version_in_file "lzc-build.yml"     'LPK_VERSION=[0-9.]*'       "LPK_VERSION=${VERSION}"
update_version_in_file "scripts/build-and-push.sh" '^VERSION="[0-9.]*"' "VERSION=\"${VERSION}\""

# 更新 lzc-manifest.yml 中的镜像标签
MANIFEST_FILE="${PROJECT_DIR}/lzc-manifest.yml"
if grep -q "image:" "$MANIFEST_FILE" 2>/dev/null; then
  sed -i "s|^  image:.*|  image: ${FULL_IMAGE_TAG}|" "$MANIFEST_FILE"
  ok "已更新: lzc-manifest.yml (image 标签)"
fi

echo ""

# ---------- 步骤 1: 准备 Buildx ----------
echo "───────────────────────────────────────────────"
info "步骤 1/5: 准备 Docker Buildx 构建器"
echo "───────────────────────────────────────────────"

BUILDER_NAME="lzc-builder"
if ! docker buildx inspect "${BUILDER_NAME}" >/dev/null 2>&1; then
  docker buildx create --name "${BUILDER_NAME}" --use
  info "创建构建器: ${BUILDER_NAME}"
else
  docker buildx use "${BUILDER_NAME}"
  info "使用现有构建器: ${BUILDER_NAME}"
fi
docker buildx inspect --bootstrap >/dev/null 2>&1
ok "Buildx 就绪"
echo ""

# ---------- 步骤 2: 构建镜像 ----------
echo "───────────────────────────────────────────────"
info "步骤 2/5: 构建 Docker 镜像"
echo "───────────────────────────────────────────────"

BUILD_START=$(date +%s)
if $SINGLE_PLATFORM; then
  docker buildx build \
    --platform "linux/$(uname -m)" \
    --tag "${FULL_IMAGE_TAG}" \
    --file Dockerfile \
    --load \
    . 2>&1 | tail -5
else
  # 多架构构建直接推送（--push），不加载到本地
  docker buildx build \
    --platform "linux/amd64,linux/arm64" \
    --tag "${FULL_IMAGE_TAG}" \
    --file Dockerfile \
    --push \
    . 2>&1 | tail -5
fi
BUILD_END=$(date +%s)
ok "镜像构建完成 (耗时 $((BUILD_END - BUILD_START)) 秒)"
echo ""

# 单架构构建后需要手动推送
if $SINGLE_PLATFORM; then
  echo "───────────────────────────────────────────────"
  info "步骤 3/5: 推送镜像（带重试）"
  echo "───────────────────────────────────────────────"

  RETRY_COUNT=0
  PUSH_SUCCESS=false
  while [ $RETRY_COUNT -lt $MAX_RETRIES ]; do
    if [ $RETRY_COUNT -gt 0 ]; then
      warn "重试第 ${RETRY_COUNT}/${MAX_RETRIES} 次..."
      sleep $RETRY_DELAY
    fi
    info "推送镜像: ${FULL_IMAGE_TAG}"
    if docker push "${FULL_IMAGE_TAG}" 2>&1; then
      PUSH_SUCCESS=true
      break
    else
      RETRY_COUNT=$((RETRY_COUNT + 1))
      if [ $RETRY_COUNT -lt $MAX_RETRIES ]; then
        err "推送失败，${RETRY_DELAY} 秒后重试..."
      fi
    fi
  done

  if [ "$PUSH_SUCCESS" = true ]; then
    ok "镜像推送成功"
  else
    err "镜像推送失败，已重试 ${MAX_RETRIES} 次"
    exit 1
  fi
else
  # 多架构构建时 buildx build --push 已经推送了
  echo "───────────────────────────────────────────────"
  info "步骤 3/5: 推送镜像（多架构构建时已自动推送）"
  echo "───────────────────────────────────────────────"
  ok "镜像已通过 buildx 推送"
fi
echo ""

# ---------- 验证推送 ----------
echo "───────────────────────────────────────────────"
info "验证镜像是否可拉取..."
echo "───────────────────────────────────────────────"
if docker manifest inspect "${FULL_IMAGE_TAG}" >/dev/null 2>&1; then
  ok "镜像验证通过: ${FULL_IMAGE_TAG}"
else
  warn "镜像清单不可见，可能是 registry 传播延迟，稍后重试即可"
fi
echo ""

# ---------- 步骤 4: 更新 lzc-manifest.yml ----------
# 前面已更新，这里确认一下
echo "───────────────────────────────────────────────"
info "步骤 4/5: 确认 lzc-manifest.yml"
echo "───────────────────────────────────────────────"
if grep -q "image:.*${VERSION}" "$MANIFEST_FILE" 2>/dev/null; then
  ok "lzc-manifest.yml 镜像引用正确"
else
  warn "lzc-manifest.yml 镜像引用可能不正确，请检查"
fi
echo ""

# ---------- 步骤 5: 构建 LPK 包 ----------
echo "───────────────────────────────────────────────"
info "步骤 5/5: 构建 LPK 包"
echo "───────────────────────────────────────────────"

mkdir -p "${PROJECT_DIR}/release"
lzc-cli project release 2>&1
echo ""

# 查找生成的 LPK 文件
LPK_FILE=$(ls -t "${PROJECT_DIR}/release/"*.lpk 2>/dev/null | head -1)
if [ -n "$LPK_FILE" ]; then
  LPK_SIZE=$(du -h "$LPK_FILE" | cut -f1)
  echo ""
  echo "=============================================="
  echo -e "  ${GREEN}✅ 全部完成！${NC}"
  echo "=============================================="
  echo "   版本:   ${VERSION}"
  echo "   镜像:   ${FULL_IMAGE_TAG}"
  echo "   LPK:    ${LPK_FILE} (${LPK_SIZE})"
  echo "=============================================="
  echo ""
  echo "  安装到懒猫微服:"
  echo "    lzc-cli lpk install ${LPK_FILE}"
  echo ""
  echo "  商店发布:"
  echo "    lzc-cli appstore publish ${LPK_FILE}"
  echo ""
else
  warn "未找到 LPK 文件，请检查构建输出"
fi

# 切回默认构建器
docker buildx use default 2>/dev/null || true

echo ""
