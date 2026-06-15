# Jude Tmux Client - 网页版同步终端

基于 tmux 的网页版同步终端，实现本地终端与网页端的完全双向同步。在浏览器中实时查看和操作本地 tmux 会话。

## 功能特性

- ✅ **实时同步** - 终端输入输出双向同步，低延迟
- ✅ **多会话管理** - 同时管理多个 tmux 会话
- ✅ **多客户端** - 多个浏览器标签/设备同时连接同一会话，输出广播
- ✅ **客户端通知** - 客户端加入/离开实时通知
- ✅ **窗口协调** - 多客户端时使用最小窗口尺寸
- ✅ **断线重连** - 指数退避自动重连，会话不丢失
- ✅ **移动端适配** - 触屏设备自动显示快捷键工具栏
- ✅ **跨设备访问** - 局域网内任何设备通过 IP 访问
- ✅ **复制粘贴** - 移动端工具栏内置复制/粘贴按钮
- ✅ **会话持久化** - 自动记住上次连接的会话 + 连接历史
- ✅ **输出限流** - Token bucket 算法（100KB/s）防止大输出卡死
- ✅ **错误提示** - 前端 toast 错误提示组件
- ✅ **侧边栏折叠** - 移动端侧边栏抽屉式折叠

## 快速开始

### 环境要求

- Node.js >= 22
- pnpm
- tmux

### 安装

```bash
git clone <repo-url>
cd jude_tmux_client
pnpm install
```

### 开发模式

```bash
# 启动后端（端口 3000，带热重载）
cd packages/server
pnpm dev

# 启动前端（端口 5173，另一个终端）
cd packages/client
pnpm dev
```

访问 http://localhost:5173

### 局域网访问

前端会自动使用当前页面的 hostname 连接 WebSocket，局域网设备可以直接访问：

```bash
# 在你的电脑上启动服务
cd packages/server && pnpm dev
cd packages/client && pnpm dev

# 在 pad/手机上访问
# http://<你的电脑IP>:5173
```

### 使用流程

1. 在本地终端启动 tmux：`tmux new -s my-session`
2. 打开网页，侧边栏会自动扫描到本地 tmux 会话
3. 点击会话名称即可连接
4. 网页和终端完全同步

### Docker 部署

```bash
docker-compose up -d
docker-compose logs -f
```

## 项目结构

```
jude_tmux_client/
├── packages/
│   ├── shared/          # 共享类型和协议
│   ├── server/          # 后端服务（三层架构）
│   │   ├── src/
│   │   │   ├── adapter/       # tmux 适配层
│   │   │   ├── service/       # 业务逻辑层
│   │   │   ├── transport/     # 传输层 (HTTP/WS)
│   │   │   └── infrastructure/ # 基础设施
│   └── client/          # 前端应用
│       ├── src/
│       │   ├── components/    # React 组件
│       │   ├── stores/        # Zustand 状态管理
│       │   └── ...
├── Dockerfile
├── docker-compose.yml
└── pnpm-workspace.yaml
```

## 技术栈

| 组件 | 技术 |
|------|------|
| 后端 | Node.js + TypeScript |
| WebSocket | ws |
| PTY | node-pty |
| 终端模拟 | tmux |
| 前端 | React 18 + TypeScript |
| 终端渲染 | @xterm/xterm |
| 状态管理 | Zustand |
| 构建工具 | Vite |
| 包管理 | pnpm workspace |

## 移动端工具栏

触屏设备或屏幕宽度 ≤ 1366px 时自动显示：

- **修饰键**: Ctrl、Alt
- **特殊键**: Esc、Tab
- **方向键**: ↑ ↓ ← →
- **快捷组合**: ^C、^U、^Z、^L、^R
- **导航键**: Home、End、PgUp、PgDn
- **剪贴板**: 复制（选中文本后点击）、粘贴

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| PORT | 3000 | 服务端口 |
| HOST | 0.0.0.0 | 监听地址 |
| LOG_LEVEL | info | 日志级别 (debug/info/warn/error) |
| TMUX_PATH | (auto) | tmux 二进制路径 |

## License

MIT
