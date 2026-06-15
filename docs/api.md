# API 文档

## WebSocket API

连接地址：`ws://<host>:3000/ws`

所有消息均为 JSON 格式。

---

## 客户端消息

### input — 终端输入

```json
{
  "type": "input",
  "sessionId": "session-xxx",
  "data": "ls -la\r"
}
```

### resize — 窗口大小变化

```json
{
  "type": "resize",
  "sessionId": "session-xxx",
  "cols": 120,
  "rows": 40
}
```

### attach — 连接到 session

```json
{
  "type": "attach",
  "sessionId": "session-xxx",
  "cols": 80,
  "rows": 24
}
```

### attach_existing — 连接本地已有 tmux session

```json
{
  "type": "attach_existing",
  "sessionName": "my-session",
  "cols": 80,
  "rows": 24
}
```

### detach — 断开连接

```json
{
  "type": "detach",
  "sessionId": "session-xxx"
}
```

### create_session — 创建新 session

```json
{
  "type": "create_session",
  "name": "my-session",
  "cols": 80,
  "rows": 24,
  "command": "/bin/bash"
}
```

### kill_session — 关闭 session

```json
{
  "type": "kill_session",
  "sessionId": "session-xxx"
}
```

### refresh_tmux_sessions — 扫描本地 tmux sessions

```json
{ "type": "refresh_tmux_sessions" }
```

---

## 服务端消息

### output — 终端输出

```json
{
  "type": "output",
  "sessionId": "session-xxx",
  "data": "\x1b[32m$\x1b[0m "
}
```

### session_list — Session 列表

```json
{
  "type": "session_list",
  "sessions": [
    {
      "id": "session-xxx",
      "name": "my-session",
      "created": 1700000000000,
      "cols": 80,
      "rows": 24,
      "attached": true,
      "clientCount": 2
    }
  ]
}
```

### attached — 连接成功

```json
{
  "type": "attached",
  "sessionId": "session-xxx",
  "snapshot": "...",
  "cols": 80,
  "rows": 24
}
```

### detached — 连接断开

```json
{
  "type": "detached",
  "sessionId": "session-xxx",
  "reason": "killed"
}
```

`reason`: `"killed"` | `"closed"` | `"error"`

### session_created / session_killed

```json
{ "type": "session_created", "session": { ... } }
{ "type": "session_killed", "sessionId": "session-xxx" }
```

### client_joined / client_left

```json
{
  "type": "client_joined",
  "sessionId": "session-xxx",
  "clientId": "conn-xxx",
  "clientCount": 3
}
```

### error — 错误

```json
{
  "type": "error",
  "code": "SESSION_NOT_FOUND",
  "message": "Session not found",
  "sessionId": "session-xxx"
}
```

错误码：`SESSION_NOT_FOUND` | `SESSION_ALREADY_EXISTS` | `INVALID_SESSION_NAME` | `ATTACH_FAILED` | `INTERNAL_ERROR`

---

## REST API

### GET /health

```json
{ "status": "ok", "timestamp": 1700000000000 }
```

### GET /version

```json
{ "version": "1.0.0", "name": "jude-tmux-client" }
```
