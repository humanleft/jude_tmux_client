import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';

const execFileAsync = promisify(execFile);

// tmux 路径配置：优先使用环境变量，否则尝试常见路径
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

  // 回退到 PATH 中查找
  return 'tmux';
}

const TMUX_PATH = findTmuxPath();

export class CommandRunner {
  private timeout: number;

  constructor(timeout: number = 5000) {
    this.timeout = timeout;
  }

  async run(args: string[]): Promise<string> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const { stdout } = await execFileAsync(TMUX_PATH, args, {
        signal: controller.signal,
        encoding: 'utf-8',
      });
      return stdout;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async runWithRetry(args: string[], retries: number = 3): Promise<string> {
    let lastError: Error | null = null;

    for (let i = 0; i < retries; i++) {
      try {
        return await this.run(args);
      } catch (error) {
        lastError = error as Error;
        if (i < retries - 1) {
          await this.backoff(i);
        }
      }
    }

    throw lastError;
  }

  private async backoff(attempt: number): Promise<void> {
    const delay = Math.min(100 * Math.pow(2, attempt), 1000);
    return new Promise((resolve) => setTimeout(resolve, delay));
  }
}

export const commandRunner = new CommandRunner();
