#!/bin/bash
# Docker 部署到 test178 服务器

set -e

SERVER="test178"
DEPLOY_DIR="~/projects/jude-tmux-client"
LOCAL_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "=== 同步项目文件到服务器 ==="
ssh $SERVER "mkdir -p $DEPLOY_DIR"

rsync -avz --progress \
  --exclude='node_modules' \
  --exclude='dist' \
  --exclude='.git' \
  --exclude='*.test.ts' \
  --exclude='tests' \
  "$LOCAL_DIR/" "$SERVER:$DEPLOY_DIR/"

echo ""
echo "=== 服务器端 Docker 构建和启动 ==="
ssh $SERVER << 'EOF'
  cd ~/projects/jude-tmux-client

  # 构建镜像
  echo "构建 Docker 镜像..."
  docker build -t jude-tmux-client .

  # 停止旧容器（如果存在）
  docker stop jude-tmux-client 2>/dev/null || true
  docker rm jude-tmux-client 2>/dev/null || true

  # 启动新容器
  echo "启动容器..."
  docker run -d \
    --name jude-tmux-client \
    --restart unless-stopped \
    --network=host \
    --user="$(id -u):$(id -g)" \
    -v /tmp/tmux-$(id -u):/tmp/tmux-$(id -u) \
    -e PORT=3000 \
    -e HOST=0.0.0.0 \
    -e LOG_LEVEL=info \
    jude-tmux-client

  echo ""
  echo "=== 部署完成 ==="
  echo "容器状态:"
  docker ps --filter name=jude-tmux-client
  echo ""
  echo "访问地址: http://192.168.8.178:3000"
EOF