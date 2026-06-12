# Jude Tmux Client

基于 tmux 的网页版同步终端，实现本地终端与网页端的完全双向同步。

## 特性

- 🔄 **实时同步** - 本地终端与网页端内容完全一致
- ⌨️ **双向输入** - 网页端输入同步到本地终端
- 🖥️ **多 Session** - 管理多个 tmux 会话
- 📱 **响应式设计** - 支持桌面和移动端
- 🎨 **主题自定义** - 支持亮/暗主题和多种终端配色
- 🔒 **安全认证** - JWT 认证 + 权限分级
- ⚡ **高性能** - WebGL 渲染 + 本地 Echo 低延迟

## 技术栈

- **后端**: Node.js + TypeScript + ws + node-pty
- **前端**: React 18 + TypeScript + @xterm/xterm + zustand
- **终端核心**: tmux
- **构建工具**: Vite
- **包管理**: pnpm (monorepo)

## 快速开始

### 前置要求

- Node.js >= 18
- pnpm >= 8
- tmux

### 安装

```bash
# 安装依赖
pnpm install

# 启动开发环境
pnpm dev
```

### 构建

```bash
# 构建所有包
pnpm build

# 启动生产环境
node packages/server/dist/index.js
```

## 项目结构

```
jude_tmux_client/
├── packages/
│   ├── shared/          # 共享类型和协议
│   ├── server/          # 后端服务
│   └── client/          # 前端应用
├── docs/                # 文档
├── package.json         # 根配置
└── pnpm-workspace.yaml  # monorepo 配置
```

## 开发

```bash
# 仅启动后端
cd packages/server && pnpm dev

# 仅启动前端
cd packages/client && pnpm dev

# 运行测试
pnpm test

# 代码检查
pnpm lint
```

## 许可证

MIT
