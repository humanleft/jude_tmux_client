# 部署指南

## 开发环境

```bash
# 终端 1: 启动后端
cd packages/server
pnpm dev

# 终端 2: 启动前端
cd packages/client
pnpm dev
```

- 前端: http://localhost:5173
- 后端 WebSocket: ws://localhost:3000/ws
- 健康检查: http://localhost:3000/health

## 生产环境

### 方式一：直接运行

```bash
pnpm install
pnpm build
node packages/server/dist/index.js
```

环境变量：
- `PORT` — 服务端口（默认 3000）
- `HOST` — 监听地址（默认 0.0.0.0）
- `LOG_LEVEL` — 日志级别（默认 info）
- `TMUX_PATH` — tmux 路径（自动检测）

### 方式二：Docker

```bash
docker-compose up -d
docker-compose logs -f
docker-compose down
```

### 方式三：systemd（Linux 服务器）

`/etc/systemd/system/tmux-web.service`：

```ini
[Unit]
Description=Jude Tmux Client
After=network.target

[Service]
Type=simple
User=your-user
WorkingDirectory=/path/to/jude_tmux_client
ExecStart=/usr/bin/node packages/server/dist/index.js
Restart=on-failure
RestartSec=5
Environment=PORT=3000
Environment=HOST=0.0.0.0

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now tmux-web
```

## Nginx 反向代理

```nginx
server {
    listen 80;
    server_name tmux.example.com;

    location /ws {
        proxy_pass http://localhost:3000/ws;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 86400;
    }

    location / {
        proxy_pass http://localhost:5173;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

## 局域网访问

前端自动使用当前页面 hostname 连接 WebSocket，无需额外配置。确保防火墙开放对应端口。

## 安全注意事项

1. 当前版本无认证，仅限受信网络
2. 服务端以当前用户运行 tmux，注意安全
3. 生产环境使用 `LOG_LEVEL=info` 或 `warn`
