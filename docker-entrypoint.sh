#!/bin/sh
set -e

# 以 root 身份修复 tmux socket 目录权限
TMUX_SOCKET_DIR="/tmp/tmux-$(id -u jude)"
if [ ! -d "$TMUX_SOCKET_DIR" ]; then
  mkdir -p "$TMUX_SOCKET_DIR"
fi
chmod 700 "$TMUX_SOCKET_DIR"
chown "$(id -u jude):$(id -g jude)" "$TMUX_SOCKET_DIR"

# 切换到 jude 用户执行主进程
exec su-exec jude "$@"
