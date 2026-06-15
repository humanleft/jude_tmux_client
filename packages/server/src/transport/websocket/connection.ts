import { WebSocket } from 'ws';
import { ServerMessage, ErrorCode } from '@jude-tmux/shared';
import { Session } from '../../service/session.js';
import { logger } from '../../infrastructure/logger.js';

// 输出限流：100KB/s，突发 200KB
const OUTPUT_RATE_LIMIT = 100_000; // bytes per second
const OUTPUT_BURST_LIMIT = 200_000; // bytes burst

export class Connection {
  public currentSession: Session | null = null;
  private isAlive: boolean = true;

  // 输出限流
  private outputTokens: number = OUTPUT_BURST_LIMIT;
  private lastOutputTime: number = Date.now();
  private outputDropped: number = 0;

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
    if (this.ws.readyState !== WebSocket.OPEN) return;

    const json = JSON.stringify(message);
    const size = Buffer.byteLength(json, 'utf-8');

    // 限流检查（仅对 output 类型消息）
    if (message.type === 'output') {
      this.refillTokens();
      if (this.outputTokens < size) {
        this.outputDropped += size;
        if (this.outputDropped % 50_000 < size) {
          logger.debug(`Connection ${this.id}: output rate limited, dropped ${this.outputDropped} bytes`);
        }
        return;
      }
      this.outputTokens -= size;
    }

    this.ws.send(json);
  }

  private refillTokens(): void {
    const now = Date.now();
    const elapsed = (now - this.lastOutputTime) / 1000;
    this.outputTokens = Math.min(
      OUTPUT_BURST_LIMIT,
      this.outputTokens + elapsed * OUTPUT_RATE_LIMIT
    );
    this.lastOutputTime = now;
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
