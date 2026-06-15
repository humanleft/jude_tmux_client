import { EventEmitter } from 'node:events';
import { SessionInfo } from '@jude-tmux/shared';
import { TmuxAdapter } from '../adapter/tmux/tmux-adapter.js';
import { logger } from '../infrastructure/logger.js';

export interface SessionConfig {
  name: string;
  cols: number;
  rows: number;
  command?: string;
}

export class Session extends EventEmitter {
  public readonly id: string;
  public readonly name: string;
  public readonly created: number;
  public cols: number;
  public rows: number;

  private adapter: TmuxAdapter;
  private attachedClients: Set<string> = new Set();
  private _isRunning: boolean = false;

  constructor(config: SessionConfig, id?: string) {
    super();
    this.name = config.name;
    this.cols = config.cols;
    this.rows = config.rows;
    this.created = Date.now();
    this.id = id || `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    this.adapter = new TmuxAdapter(config.name);
  }

  async start(): Promise<void> {
    if (this._isRunning) {
      throw new Error(`Session ${this.name} is already running`);
    }

    // 检查 tmux session 是否已存在（用于 attach 到已有 session）
    const exists = await this.adapter.exists();
    if (!exists) {
      await this.adapter.create(this.cols, this.rows);
    }

    await this.adapter.attach(this.cols, this.rows, {
      onOutput: (data) => this.emit('output', data),
      onExit: (code) => {
        this._isRunning = false;
        this.emit('exit', code);
      },
    });

    this._isRunning = true;
    logger.info(`Session started: ${this.name} (${this.id})`);
  }

  write(data: string): void {
    if (!this._isRunning) {
      throw new Error(`Session ${this.name} is not running`);
    }
    this.adapter.write(data);
  }

  async resize(cols: number, rows: number): Promise<void> {
    if (cols === this.cols && rows === this.rows) return;

    this.cols = cols;
    this.rows = rows;

    await this.adapter.resize(cols, rows);
    this.emit('resize', cols, rows);
  }

  async getSnapshot(): Promise<string> {
    return this.adapter.capturePane();
  }

  addClient(clientId: string): void {
    this.attachedClients.add(clientId);
    logger.debug(`Client ${clientId} attached to session ${this.name}`);
  }

  removeClient(clientId: string): void {
    this.attachedClients.delete(clientId);
    logger.debug(`Client ${clientId} detached from session ${this.name}`);
  }

  get clientCount(): number {
    return this.attachedClients.size;
  }

  get isRunning(): boolean {
    return this._isRunning;
  }

  getInfo(): SessionInfo {
    return {
      id: this.id,
      name: this.name,
      created: this.created,
      cols: this.cols,
      rows: this.rows,
      attached: this.attachedClients.size > 0,
      clientCount: this.attachedClients.size,
    };
  }

  onOutput(callback: (data: string) => void): () => void {
    this.on('output', callback);
    return () => this.off('output', callback);
  }

  onExit(callback: (code: number) => void): () => void {
    this.on('exit', callback);
    return () => this.off('exit', callback);
  }

  async kill(): Promise<void> {
    if (!this._isRunning) return;

    try {
      await this.adapter.detach();
      await this.adapter.kill();
    } catch (error) {
      logger.warn(`Error killing session ${this.name}:`, error);
    }

    this._isRunning = false;
    this.attachedClients.clear();
    logger.info(`Session killed: ${this.name}`);
  }
}
