import { SessionInfo } from '@jude-tmux/shared';
import { Session, SessionConfig } from './session.js';
import { TmuxAdapter } from '../adapter/tmux/tmux-adapter.js';
import { logger } from '../infrastructure/logger.js';

export class SessionRegistry {
  private static instance: SessionRegistry;
  private sessions: Map<string, Session> = new Map();
  private nameIndex: Map<string, string> = new Map();

  private constructor() {}

  static getInstance(): SessionRegistry {
    if (!SessionRegistry.instance) {
      SessionRegistry.instance = new SessionRegistry();
    }
    return SessionRegistry.instance;
  }

  async create(config: SessionConfig): Promise<Session> {
    if (this.nameIndex.has(config.name)) {
      throw new Error(`Session with name '${config.name}' already exists`);
    }

    // 检查 tmux 中是否已存在
    const adapter = new TmuxAdapter(config.name);
    if (await adapter.exists()) {
      throw new Error(`tmux session '${config.name}' already exists`);
    }

    const session = new Session(config);
    await session.start();

    this.sessions.set(session.id, session);
    this.nameIndex.set(session.name, session.id);

    session.on('exit', () => {
      this.remove(session.id);
    });

    return session;
  }

  async attachToExisting(
    tmuxSessionName: string,
    cols: number,
    rows: number,
    autoStart: boolean = true
  ): Promise<Session> {
    if (this.nameIndex.has(tmuxSessionName)) {
      const id = this.nameIndex.get(tmuxSessionName)!;
      return this.sessions.get(id)!;
    }

    const adapter = new TmuxAdapter(tmuxSessionName);
    if (!(await adapter.exists())) {
      throw new Error(`tmux session '${tmuxSessionName}' does not exist`);
    }

    const session = new Session({
      name: tmuxSessionName,
      cols,
      rows,
    });

    // 只在 autoStart 为 true 时启动
    if (autoStart) {
      await session.start();
    }

    this.sessions.set(session.id, session);
    this.nameIndex.set(session.name, session.id);

    session.on('exit', () => {
      this.remove(session.id);
    });

    return session;
  }

  get(id: string): Session | undefined {
    return this.sessions.get(id);
  }

  getByName(name: string): Session | undefined {
    const id = this.nameIndex.get(name);
    return id ? this.sessions.get(id) : undefined;
  }

  list(): SessionInfo[] {
    return Array.from(this.sessions.values()).map((s) => s.getInfo());
  }

  remove(id: string): void {
    const session = this.sessions.get(id);
    if (session) {
      this.nameIndex.delete(session.name);
      this.sessions.delete(id);
      logger.info(`Session removed from registry: ${session.name}`);
    }
  }

  async shutdown(): Promise<void> {
    const killPromises = Array.from(this.sessions.values()).map((s) => s.kill());
    await Promise.all(killPromises);
    this.sessions.clear();
    this.nameIndex.clear();
    logger.info('All sessions shut down');
  }
}
