import { ClientMessage, ErrorCode, SessionInfo } from '@jude-tmux/shared';
import { Connection } from './connection.js';
import { WebSocketManager } from './manager.js';
import { SessionRegistry } from '../../service/session-registry.js';
import { Session } from '../../service/session.js';
import { TmuxAdapter } from '../../adapter/tmux/tmux-adapter.js';
import { logger } from '../../infrastructure/logger.js';

const SESSION_NAME_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

// 标记 session 是否已设置监听器（防止重复设置）
const LISTENERS_SET = new WeakSet<Session>();

export class MessageHandler {
  private registry: SessionRegistry;

  constructor(private connection: Connection, private manager: WebSocketManager) {
    this.registry = SessionRegistry.getInstance();
  }

  async handle(message: ClientMessage): Promise<void> {
    try {
      switch (message.type) {
        case 'list_sessions':
          await this.handleListSessions();
          break;

        case 'create_session':
          await this.handleCreateSession(message);
          break;

        case 'attach':
          await this.handleAttach(message.sessionId, message.cols, message.rows);
          break;

        case 'attach_existing':
          await this.handleAttachExisting(message.sessionName, message.cols, message.rows);
          break;

        case 'refresh_tmux_sessions':
          await this.handleRefreshTmuxSessions();
          break;

        case 'detach':
          await this.handleDetach(message.sessionId);
          break;

        case 'input':
          await this.handleInput(message.sessionId, message.data);
          break;

        case 'resize':
          await this.handleResize(message.sessionId, message.cols, message.rows);
          break;

        case 'kill_session':
          await this.handleKillSession(message.sessionId);
          break;

        case 'ping':
          this.connection.send({
            type: 'pong',
            timestamp: message.timestamp,
          });
          break;

        default:
          this.connection.sendError(ErrorCode.INTERNAL_ERROR, 'Unknown message type');
      }
    } catch (error) {
      const err = error as Error;
      logger.error(`Error handling message: ${err.message}`);
      this.connection.sendError(ErrorCode.INTERNAL_ERROR, err.message);
    }
  }

  private async handleListSessions(): Promise<void> {
    const sessions = this.registry.list();
    this.connection.send({
      type: 'session_list',
      sessions,
    });
  }

  private async handleCreateSession(message: {
    name?: string;
    cols: number;
    rows: number;
    command?: string;
  }): Promise<void> {
    const name = message.name || this.generateSessionName();

    // 验证名称
    if (!SESSION_NAME_REGEX.test(name)) {
      this.connection.sendError(ErrorCode.INVALID_SESSION_NAME, 'Invalid session name');
      return;
    }

    // 验证尺寸
    if (message.cols < 1 || message.cols > 500 || message.rows < 1 || message.rows > 200) {
      this.connection.sendError(ErrorCode.INTERNAL_ERROR, 'Invalid terminal size');
      return;
    }

    try {
      const session = await this.registry.create({
        name,
        cols: message.cols,
        rows: message.rows,
        command: message.command,
      });

      this.setupSessionListeners(session);

      this.connection.send({
        type: 'session_created',
        session: session.getInfo(),
      });

      // 自动 attach
      await this.handleAttach(session.id, message.cols, message.rows);

    } catch (error) {
      const err = error as Error;
      if (err.message.includes('already exists')) {
        this.connection.sendError(ErrorCode.SESSION_ALREADY_EXISTS, err.message);
      } else {
        this.connection.sendError(ErrorCode.INTERNAL_ERROR, err.message);
      }
    }
  }

  private async handleAttach(sessionId: string, cols: number, rows: number): Promise<void> {
    const session = this.registry.get(sessionId);
    if (!session) {
      this.connection.sendError(ErrorCode.SESSION_NOT_FOUND, 'Session not found', sessionId);
      return;
    }

    // 如果 session 未启动，先启动
    if (!session.isRunning) {
      this.connection.attachTo(session);
      session.addClient(this.connection.id);
      this.setupSessionListeners(session);
      await session.start();
    }

    // 如果已连接其他 session，先断开
    if (this.connection.currentSession && this.connection.currentSession.id !== sessionId) {
      await this.handleDetach(this.connection.currentSession.id);
    }

    // 调整大小
    await session.resize(cols, rows);
    // 等待 tmux 处理 resize 并重绘
    await new Promise(resolve => setTimeout(resolve, 100));

    // 添加客户端
    session.addClient(this.connection.id);
    this.connection.attachTo(session);

    // 获取当前终端快照
    const snapshot = await session.getSnapshot();

    // 发送 attached 消息，包含快照
    this.connection.send({
      type: 'attached',
      sessionId: session.id,
      snapshot,
      cols: session.cols,
      rows: session.rows,
    });

    // 通知其他客户端有新连接加入
    this.manager.broadcastToSession(session.id, {
      type: 'client_joined',
      sessionId: session.id,
      clientId: this.connection.id,
      clientCount: session.clientCount,
    }, this.connection.id);

    logger.info(`Connection ${this.connection.id} attached to session ${session.name}`);
  }

  private async handleDetach(sessionId: string): Promise<void> {
    const session = this.registry.get(sessionId);
    if (!session) return;

    session.removeClient(this.connection.id);
    this.connection.detach();

    this.connection.send({
      type: 'detached',
      sessionId,
      reason: 'closed',
    });

    logger.info(`Connection ${this.connection.id} detached from session ${session.name}`);
  }

  private async handleInput(sessionId: string, data: string): Promise<void> {
    const session = this.registry.get(sessionId);
    if (!session) {
      this.connection.sendError(ErrorCode.SESSION_NOT_FOUND, 'Session not found', sessionId);
      return;
    }

    if (this.connection.currentSessionId !== sessionId) {
      this.connection.sendError(ErrorCode.ATTACH_FAILED, 'Not attached to this session', sessionId);
      return;
    }

    // 输入长度限制
    if (data.length > 4096) {
      this.connection.sendError(ErrorCode.INTERNAL_ERROR, 'Input too long');
      return;
    }

    session.write(data);
  }

  private async handleResize(sessionId: string, cols: number, rows: number): Promise<void> {
    const session = this.registry.get(sessionId);
    if (!session) return;

    if (this.connection.currentSessionId !== sessionId) return;

    // 验证尺寸
    if (cols < 1 || cols > 500 || rows < 1 || rows > 200) {
      return;
    }

    // 窗口大小协调：使用所有连接客户端中最小的尺寸
    // 确保所有客户端都能看到完整内容
    const allConnections = this.manager.getConnectionsBySession(sessionId);
    if (allConnections.length > 1) {
      // 收集所有客户端报告的尺寸（当前客户端的 cols/rows 已由客户端更新）
      let minCols = cols;
      let minRows = rows;
      for (const conn of allConnections) {
        if (conn.id !== this.connection.id) {
          // 其他客户端使用 session 当前尺寸（它们的实际尺寸我们不知道，用 session 的代替）
          minCols = Math.min(minCols, session.cols);
          minRows = Math.min(minRows, session.rows);
        }
      }
      await session.resize(minCols, minRows);
    } else {
      await session.resize(cols, rows);
    }
  }

  private async handleKillSession(sessionId: string): Promise<void> {
    // 先尝试从 registry 中查找
    const session = this.registry.get(sessionId);
    if (session) {
      await session.kill();
      this.connection.send({
        type: 'session_killed',
        sessionId,
      });
      return;
    }

    // 如果不在 registry 中，尝试直接 kill tmux session
    // 使用 sessionId 作为 tmux session name（对于 tmux- 前缀的 session）
    const tmuxSessionName = sessionId.startsWith('tmux-')
      ? sessionId.slice(5)
      : sessionId;

    try {
      const adapter = new TmuxAdapter(tmuxSessionName);
      if (await adapter.exists()) {
        await adapter.kill();
        this.connection.send({
          type: 'session_killed',
          sessionId,
        });
      } else {
        this.connection.sendError(ErrorCode.SESSION_NOT_FOUND, 'Session not found', sessionId);
      }
    } catch (error) {
      const err = error as Error;
      this.connection.sendError(ErrorCode.INTERNAL_ERROR, err.message, sessionId);
    }
  }

  /**
   * 连接到本地已有的 tmux session
   */
  private async handleAttachExisting(sessionName: string, cols: number, rows: number): Promise<void> {
    // 验证名称
    if (!SESSION_NAME_REGEX.test(sessionName)) {
      this.connection.sendError(ErrorCode.INVALID_SESSION_NAME, 'Invalid session name');
      return;
    }

    // 验证尺寸
    if (cols < 1 || cols > 500 || rows < 1 || rows > 200) {
      this.connection.sendError(ErrorCode.INTERNAL_ERROR, 'Invalid terminal size');
      return;
    }

    try {
      // 检查是否已经在管理
      let session = this.registry.getByName(sessionName);

      if (!session) {
        // 检查 tmux 中是否存在
        const adapter = new TmuxAdapter(sessionName);
        if (!(await adapter.exists())) {
          this.connection.sendError(
            ErrorCode.SESSION_NOT_FOUND,
            `tmux session '${sessionName}' does not exist`
          );
          return;
        }

        // 创建 session 但不启动 PTY
        session = await this.registry.attachToExisting(sessionName, cols, rows, false);
        this.connection.attachTo(session);
        session.addClient(this.connection.id);
        this.setupSessionListeners(session);

        // 强制 tmux session resize 到新尺寸，触发重绘
        await session.resize(cols, rows);
        // 等待 tmux 处理 resize
        await new Promise(resolve => setTimeout(resolve, 100));

        // 在启动 PTY 之前先获取 snapshot 并发送 attached
        // 避免 PTY 输出在 attached 消息之前到达导致被 clear() 清掉
        const snapshot = await session.getSnapshot();
        this.connection.send({
          type: 'session_created',
          session: session.getInfo(),
        });
        this.connection.send({
          type: 'attached',
          sessionId: session.id,
          snapshot,
          cols: session.cols,
          rows: session.rows,
        });

        // 再启动 PTY，之后 PTY 的输出会正常追加
        if (!session.isRunning) {
          await session.start();
        }
      } else {
        // 已管理的 session，走 handleAttach 流程
        await this.handleAttach(session.id, cols, rows);
      }

      logger.info(`Attached to existing tmux session: ${sessionName}`);
    } catch (error) {
      const err = error as Error;
      logger.error(`Failed to attach to existing session: ${err.message}`);
      this.connection.sendError(ErrorCode.ATTACH_FAILED, err.message);
    }
  }

  /**
   * 扫描本地已有的 tmux sessions 并返回给客户端
   * 注意：只列出 sessions，不启动 PTY（PTY 在 attach 时启动）
   */
  private async handleRefreshTmuxSessions(): Promise<void> {
    try {
      const tmuxSessions = await TmuxAdapter.listSessions();
      const sessions: SessionInfo[] = [];

      for (const tmuxSession of tmuxSessions) {
        // 检查是否已在管理（已 attach 过的）
        const existingSession = this.registry.getByName(tmuxSession.name);

        if (existingSession) {
          // 已经在管理中的 session，使用其信息
          sessions.push(existingSession.getInfo());
        } else {
          // 未管理的 session，只返回基本信息，不启动 PTY
          sessions.push({
            id: `tmux-${tmuxSession.name}`,  // 临时 ID
            name: tmuxSession.name,
            created: Date.now(),
            cols: 80,
            rows: 24,
            attached: false,
            clientCount: 0,
          });
        }
      }

      this.connection.send({
        type: 'session_list',
        sessions,
      });

      logger.info(`Refreshed tmux sessions: ${sessions.length} found`);
    } catch (error) {
      const err = error as Error;
      logger.error(`Failed to refresh tmux sessions: ${err.message}`);
      this.connection.send({
        type: 'session_list',
        sessions: [],
      });
    }
  }

  private setupSessionListeners(session: Session): void {
    // 防止重复设置监听器
    if (LISTENERS_SET.has(session)) return;
    LISTENERS_SET.add(session);

    logger.debug(`Setting up broadcast listeners for session ${session.id}`);

    // 广播 output 到所有连接到该 session 的客户端
    session.onOutput((data) => {
      this.manager.broadcastToSession(session.id, {
        type: 'output',
        sessionId: session.id,
        data,
      });
    });

    // 广播 session 退出通知
    session.onExit(() => {
      this.manager.broadcastToSession(session.id, {
        type: 'detached',
        sessionId: session.id,
        reason: 'killed',
      });
    });
  }

  private generateSessionName(): string {
    const adjectives = ['quick', 'lazy', 'happy', 'brave', 'calm', 'swift', 'bright'];
    const nouns = ['fox', 'cat', 'dog', 'bird', 'fish', 'star', 'moon'];
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    const num = Math.floor(Math.random() * 1000);
    return `web-${adj}-${noun}-${num}`;
  }
}
