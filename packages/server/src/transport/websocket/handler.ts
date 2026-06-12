import { ClientMessage, ServerMessage, ErrorCode, SessionInfo } from '@jude-tmux/shared';
import { Connection } from './connection.js';
import { SessionRegistry } from '../../service/session-registry.js';
import { Session } from '../../service/session.js';
import { logger } from '../../infrastructure/logger.js';
import { config } from '../../config.js';

const SESSION_NAME_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export class MessageHandler {
  private registry: SessionRegistry;

  constructor(private connection: Connection) {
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

    // 如果已连接其他 session，先断开
    if (this.connection.currentSession && this.connection.currentSession.id !== sessionId) {
      await this.handleDetach(this.connection.currentSession.id);
    }

    // 调整大小
    await session.resize(cols, rows);

    // 添加客户端
    session.addClient(this.connection.id);
    this.connection.attachTo(session);

    // 获取快照
    const snapshot = await session.getSnapshot();

    this.connection.send({
      type: 'attached',
      sessionId: session.id,
      snapshot,
      cols: session.cols,
      rows: session.rows,
    });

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

    await session.resize(cols, rows);
  }

  private async handleKillSession(sessionId: string): Promise<void> {
    const session = this.registry.get(sessionId);
    if (!session) {
      this.connection.sendError(ErrorCode.SESSION_NOT_FOUND, 'Session not found', sessionId);
      return;
    }

    await session.kill();

    this.connection.send({
      type: 'session_killed',
      sessionId,
    });
  }

  private setupSessionListeners(session: Session): void {
    session.onOutput((data) => {
      if (this.connection.currentSessionId === session.id) {
        this.connection.send({
          type: 'output',
          sessionId: session.id,
          data,
        });
      }
    });

    session.onExit(() => {
      if (this.connection.currentSessionId === session.id) {
        this.connection.send({
          type: 'detached',
          sessionId: session.id,
          reason: 'killed',
        });
      }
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
