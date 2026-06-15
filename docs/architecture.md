# 架构文档

## 整体架构

Jude Tmux Client 采用 monorepo 架构，分为三个包：

```
┌─────────────────────────────────────────────────┐
│                    Client                        │
│  React 18 + xterm.js + Zustand + Vite           │
│  端口: 5173 (开发) / 静态文件 (生产)              │
└──────────────────┬──────────────────────────────┘
                   │ WebSocket (JSON)
┌──────────────────┴──────────────────────────────┐
│                    Server                        │
│  Node.js + TypeScript + ws                      │
│  端口: 3000                                      │
│                                                  │
│  ┌──────────────────────────────────────────┐   │
│  │         三层架构                           │   │
│  │                                          │   │
│  │  Transport Layer (HTTP/WS)               │   │
│  │    ├─ http.ts (REST API)                 │   │
│  │    └─ websocket/ (WS 连接管理)            │   │
│  │                                          │   │
│  │  Service Layer (业务逻辑)                 │   │
│  │    ├─ session.ts (Session 状态)           │   │
│  │    └─ session-registry.ts (注册表)        │   │
│  │                                          │   │
│  │  Adapter Layer (tmux 适配)               │   │
│  │    ├─ tmux-adapter.ts (tmux 操作)        │   │
│  │    ├─ pty-manager.ts (node-pty 封装)      │   │
│  │    └─ command-runner.ts (CLI 命令)        │   │
│  └──────────────────────────────────────────┘   │
└──────────────────┬──────────────────────────────┘
                   │ node-pty (attach-session)
┌──────────────────┴──────────────────────────────┐
│                    tmux                          │
│  本地 tmux server + sessions                     │
└─────────────────────────────────────────────────┘
```

## 数据流

### 输出流 (tmux → 浏览器)

```
tmux session
  → node-pty PTY (attach-session)
  → pty.onData
  → Session.emit('output')
  → WebSocketManager.broadcastToSession()
  → Connection.send() (JSON)
  → WebSocket
  → xterm.js.write()
```

### 输入流 (浏览器 → tmux)

```
xterm.js.onData
  → sendMessage({ type: 'input', data })
  → WebSocket
  → MessageHandler.handleInput()
  → Session.write()
  → pty.write()
  → tmux session
```

## 核心组件

### Session

每个 tmux session 对应一个 `Session` 实例（EventEmitter），封装：
- PTY 进程生命周期
- 客户端集合（多客户端支持）
- 输出事件广播

### SessionRegistry

单例，管理所有 Session 实例：
- `create()` — 创建新 session
- `attachToExisting()` — 连接到已有 tmux session
- `getByName()` / `get()` — 查找 session
- `list()` — 列出所有 session

### WebSocketManager

管理所有 WebSocket 连接：
- `broadcastToSession()` — 向指定 session 的所有客户端广播
- `getConnectionsBySession()` — 获取 session 的所有连接

### Connection

单个 WebSocket 连接的封装：
- 输出限流（token bucket，100KB/s）
- 心跳检测
- Session 绑定状态

## 协议

类型定义在 `packages/shared/src/protocol.ts`。

### 客户端 → 服务端

| 类型 | 说明 |
|------|------|
| `input` | 终端输入 |
| `resize` | 窗口大小变化 |
| `attach` | 连接到 session |
| `attach_existing` | 连接本地已有 tmux session |
| `detach` | 断开连接 |
| `create_session` | 创建新 session |
| `kill_session` | 关闭 session |
| `refresh_tmux_sessions` | 扫描本地 tmux sessions |

### 服务端 → 客户端

| 类型 | 说明 |
|------|------|
| `output` | 终端输出 |
| `session_list` | Session 列表 |
| `attached` | 连接成功 |
| `detached` | 连接断开 |
| `session_created` | Session 创建 |
| `session_killed` | Session 关闭 |
| `client_joined` | 客户端加入 |
| `client_left` | 客户端离开 |
| `error` | 错误 |

## 崩溃恢复

服务启动时自动扫描本地 tmux sessions 并注册到 SessionRegistry（不启动 PTY，等客户端连接时再启动）。
