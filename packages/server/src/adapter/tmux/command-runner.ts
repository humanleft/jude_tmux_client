import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export class CommandRunner {
  private timeout: number;

  constructor(timeout: number = 5000) {
    this.timeout = timeout;
  }

  async run(args: string[]): Promise<string> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const { stdout } = await execFileAsync('tmux', args, {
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
