# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

基于 tmux 的网页版同步终端。浏览器通过 WebSocket 与本地 tmux 会话双向同步：服务端用 node-pty 执行 `tmux attach-session` 附加到 tmux 会话，再将终端输出广播给所有连接的浏览器客户端。多客户端共享同一会话，支持断线重连、移动端工具栏。

## 常用命令

monorepo 根目录（pnpm workspace）：

| 命令 | 说明 |
|------|------|
| `pnpm dev` | 并行启动所有包的开发模式 |
| `pnpm build` | 按依赖拓扑顺序构建所有包（shared 必须先于 server/client） |
| `pnpm test` | 运行所有包单元测试（vitest） |
| `pnpm lint` | 所有包 ESLint |
| `pnpm clean` | 清理所有 dist |

开发时通常分两个终端启动：
- `cd packages/server && pnpm dev` — 后端，端口 3000（tsx watch 热重载）
- `cd packages/client && pnpm dev` — 前端 Vite，端口 5173

运行单个测试：
- 包内：`cd packages/server && pnpm test -- tests/unit/http.test.ts`
- 或：`npx vitest run <file> -t "<test name>"`
- server 集成测试：`cd packages/server && pnpm test:integration`

环境要求：Node.js >= 22（见 `.nvmrc`）、pnpm、tmux。

## 架构

### Monorepo 包

- `@jude-tmux/shared` — 纯类型与协议（`ClientMessage` / `ServerMessage` 联合类型、`SessionInfo`、`ErrorCode`，定义在 `src/protocol.ts`）。无运行时逻辑，被 server 和 client 共同依赖。
- `@jude-tmux/server` — Node.js 后端，三层架构。
- `@jude-tmux/client` — React 18 + xterm.js 前端。

### 核心集成机制（理解全局的关键）

服务端不是直接调用 tmux CLI 读写数据，而是用 **node-pty 启动一个 `tmux attach-session -t <name>` 子进程**：
- tmux 自身持有真正的终端会话（持久、可被多个进程 attach）。
- server 的 PTY 进程 = `tmux attach-session`，是 server 与 tmux 之间的数据通道。
- 当多个浏览器连同一 session，**server 单点 attach**，再把 PTY 输出 fan-out 广播给所有 WebSocket 客户端。

因此 `PtyManager`（adapter/tmux/pty-manager.ts）是数据通路咽喉；`Session`（service/session.ts）是 EventEmitter，向所有 attached 客户端广播 `output`。

### Server 三层架构

```
transport/   ← HTTP + WebSocket 边界
  http.ts              REST 端点（/health /version /memory）+ 生产静态文件托管
  websocket/manager.ts     全部连接注册表，broadcastToSession 广播
  websocket/connection.ts  单 WS 连接：token bucket 限流（output 100KB/s）+ ping/pong 心跳
  websocket/handler.ts     MessageHandler — ClientMessage 路由（每个 Connection 一个实例）
service/     ← 业务逻辑
  session-registry.ts  单例注册表（id → Session，附带 name 反查索引）
  session.ts           Session(EventEmitter)：PTY 生命周期 + attachedClients 集合
adapter/tmux/ ← tmux 适配
  tmux-adapter.ts   高级操作（create/exists/kill/capturePane），调用 command-runner
  pty-manager.ts    node-pty spawn `tmux attach-session`
  command-runner.ts execFile 执行 tmux CLI（list-sessions 等），带重试退避
```

### 两种 Session 类型（容易混淆）

- **web 创建的 session**：`create_session` 产生，id 形如 `session-<ts>-<rand>`，name 形如 `web-<adj>-<noun>-<num>`。
- **本地已有的 tmux session**：扫描发现，临时 id 形如 `tmux-<name>`。

客户端按 id 前缀区分连接方式（见 `connectionStore.ts`）：`tmux-` 前缀发 `attach_existing`，否则发 `attach`。`MessageHandler.handleRefreshTmuxSessions` 只列出本地 session 而**不启动 PTY**——PTY 在真正 attach 时才启动（懒加载）。

### dev 与生产的端口差异

- **开发**：前后端分离。client (Vite, 5173) 与 server (3000) 同时启动。client 通过 `ws://<window.location.hostname>:3000/ws` **直连 server 3000 端口**（见 `connectionStore.ts` 的 `WS_URL`——注意它用的是绝对 URL，并非走 Vite 的 `/ws` proxy）。
- **生产**：server 单端口 3000 同时托管 client 静态文件（`packages/client/dist`，带 SPA fallback）和 WebSocket。前端构建产物必须先就位（Dockerfile 即按此模式打包）。

### 数据流

- 输出：tmux → node-pty onData → Session emit('output') → WebSocketManager.broadcastToSession → 各 Connection.send（受 token bucket 限流）→ 浏览器 xterm.write
- 输入：xterm.onData → WebSocket `input` 消息 → MessageHandler.handleInput → Session.write → pty.write → tmux

### 崩溃恢复

server 启动时 `recoverSessions()`（index.ts）扫描本地 tmux sessions 并注册到 registry（`autoStart=false`，不启动 PTY），客户端 attach 时才真正启动 PTY。

### Client 状态管理（3 个 Zustand store）

- `connectionStore` — **核心**。WebSocket 连接、指数退避重连（上限 30s）；`handleMessage` 是所有 ServerMessage 的路由中枢；localStorage 持久化上次连接的 session 并自动重连。暴露 `window.__store` 便于浏览器调试。
- `sessionStore` — session 列表 + 连接历史（localStorage，最多 50 条）。
- `terminalStore` — xterm 实例 + `pendingOutput` 缓冲（xterm 未就绪时缓存输出，就绪后 flush）。

### 多客户端窗口协调

resize 时（handler.ts `handleResize`）取所有连接客户端中的最小尺寸，确保每个客户端都能看到完整内容。

## 关键约定与陷阱

- **ESM + `.js` 导入扩展名**：所有包 `"type": "module"`。TypeScript 源文件间相互 import 必须写 `.js` 扩展名（如 `import './protocol.js'`），即使源文件是 `.ts`——这是 TS 的 ESM 约定，配合 `moduleResolution: bundler`。新增文件时务必遵守。
- **shared 必须先构建**：server/client 依赖 `@jude-tmux/shared` 的 **dist 产物**（`workspace:*`）。改 shared 后必须重新 `pnpm build`，或保持 shared 的 `pnpm dev`（tsc --watch）运行。根 `pnpm build` 会按拓扑顺序处理。
- **node-pty 是 native 模块**：已通过 `pnpm-workspace.yaml` 的 `allowBuilds` 启用编译。更换机器或 Node 大版本后需重新 `pnpm install`。
- **tmux 路径查找**：`TMUX_PATH` 环境变量 → 常见路径（homebrew / /usr/local/bin / /usr/bin）→ PATH 中的 `tmux`（见 pty-manager.ts / command-runner.ts 的 `findTmuxPath`）。
- **session name 校验**：`/^[a-zA-Z0-9_-]{1,128}$/`（handler.ts `SESSION_NAME_REGEX`）。name 中的 `:` 和 `.` 传给 tmux 时会被转义。
- **配置常量集中**于 `packages/server/src/config.ts`（端口、tmux 默认尺寸、限流阈值、最大 session 数等，多数可经环境变量覆盖）。

## 环境变量

| 变量 | 默认 | 说明 |
|------|------|------|
| `PORT` | 3000 | server 端口 |
| `HOST` | 0.0.0.0 | 监听地址 |
| `LOG_LEVEL` | info | 日志级别 |
| `TMUX_PATH` | 自动探测 | tmux 二进制路径 |
| `TMUX_DEFAULT_COLS` / `TMUX_DEFAULT_ROWS` | 80 / 24 | 新 session 默认尺寸 |
| `MAX_SESSIONS_PER_USER` | 5 | session 数量上限 |

其余（`TMUX_SESSION_TIMEOUT`、`MAX_INPUT_RATE`、`MAX_MESSAGE_SIZE` 等）见 `config.ts`。

## 部署

Docker 多阶段构建（Dockerfile）：`node:22-alpine`，非 root 用户 `terminal(1001)`，healthcheck `/health`，CMD `node packages/server/dist/index.js`。`deploy.sh` 为 test178 服务器的 rsync + docker run 部署脚本。详见 `docs/deployment.md`。