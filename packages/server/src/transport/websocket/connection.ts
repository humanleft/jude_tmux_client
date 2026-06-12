import { WebSocket } from 'ws';
import { ServerMessage, ErrorCode } from '@jude-tmux/shared';
import { Session } from '../../service/session.js';
import { logger } from '../../infrastructure/logger.js';

export class Connection {
  public currentSession: Session | null = null;
  private isAlive: boolean = true;

  constructor(
    public readonly id: string,
    private ws: WebSocket
  ) {
    // 心跳检测
    this.ws.on('pong', () => {
      this.isAlive = true;
    });
  }

  send(message: ServerMessage): void {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  sendError(code: ErrorCode, message: string, sessionId?: string): void {
    this.send({
      type: 'error',
      code,
      message,
      sessionId,
    });
  }

  attachTo(session: Session): void {
    this.currentSession = session;
    logger.debug(`Connection ${this.id} attached to session ${session.id}`);
  }

  detach(): void {
    if (this.currentSession) {
      logger.debug(`Connection ${this.id} detached from session ${this.currentSession.id}`);
      this.currentSession = null;
    }
  }

  get currentSessionId(): string | null {
    return this.currentSession?.id ?? null;
  }

  close(): void {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.close(1000, 'Server shutting down');
    }
  }

  cleanup(): void {
    this.detach();
  }

  ping(): void {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.isAlive = false;
      this.ws.ping();
    }
  }

  get isConnectionAlive(): boolean {
    return this.isAlive && this.ws.readyState === WebSocket.OPEN;
  }
}
