import { IPty, spawn } from 'node-pty';
import { existsSync } from 'node:fs';
import { logger } from '../../infrastructure/logger.js';

// tmux 路径配置
function findTmuxPath(): string {
  if (process.env.TMUX_PATH && existsSync(process.env.TMUX_PATH)) {
    return process.env.TMUX_PATH;
  }

  const commonPaths = [
    '/opt/homebrew/bin/tmux',
    '/usr/local/bin/tmux',
    '/usr/bin/tmux',
  ];

  for (const path of commonPaths) {
    if (existsSync(path)) {
      return path;
    }
  }

  return 'tmux';
}

const TMUX_PATH = findTmuxPath();

export interface PtyCallbacks {
  onOutput: (data: string) => void;
  onExit: (code: number) => void;
}

export class PtyManager {
  private pty: IPty | null = null;

  constructor(private sessionName: string) {}

  async attach(cols: number, rows: number, callbacks: PtyCallbacks): Promise<void> {
    // 使用完整路径调用 tmux
    this.pty = spawn(TMUX_PATH, ['attach-session', '-t', this.escapeName(this.sessionName)], {
      name: 'xterm-256color',
      cols,
      rows,
      cwd: process.env.HOME || '/',
      env: process.env as Record<string, string>,
    });

    this.pty.onData((data) => {
      callbacks.onOutput(data);
    });

    this.pty.onExit(({ exitCode }) => {
      logger.info(`PTY exited for session ${this.sessionName} with code ${exitCode}`);
      callbacks.onExit(exitCode);
    });

    logger.debug(`PTY attached to tmux session: ${this.sessionName}`);
  }

  write(data: string): void {
    if (this.pty) {
      this.pty.write(data);
    }
  }

  resize(cols: number, rows: number): void {
    if (this.pty) {
      this.pty.resize(cols, rows);
    }
  }

  detach(): void {
    if (this.pty) {
      this.pty.kill();
      this.pty = null;
      logger.debug(`PTY detached from tmux session: ${this.sessionName}`);
    }
  }

  private escapeName(name: string): string {
    return name.replace(/[:.]/g, '\\$&');
  }
}
