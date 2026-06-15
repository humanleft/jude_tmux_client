import { commandRunner } from './command-runner.js';
import { PtyManager, PtyCallbacks } from './pty-manager.js';
import { logger } from '../../infrastructure/logger.js';

export class TmuxAdapter {
  private ptyManager: PtyManager;

  constructor(private sessionName: string) {
    this.ptyManager = new PtyManager(sessionName);
  }

  async exists(): Promise<boolean> {
    try {
      await commandRunner.run(['has-session', '-t', this.escapeName(this.sessionName)]);
      return true;
    } catch {
      return false;
    }
  }

  async create(cols: number, rows: number, command?: string): Promise<void> {
    const escapedName = this.escapeName(this.sessionName);
    const args = ['new-session', '-d', '-s', escapedName, '-x', String(cols), '-y', String(rows)];

    if (command) {
      args.push(command);
    }

    await commandRunner.run(args);
    logger.debug(`tmux session created: ${this.sessionName}`);
  }

  async attach(cols: number, rows: number, callbacks: PtyCallbacks): Promise<void> {
    await this.ptyManager.attach(cols, rows, callbacks);
  }

  async detach(): Promise<void> {
    this.ptyManager.detach();
  }

  write(data: string): void {
    this.ptyManager.write(data);
  }

  async resize(cols: number, rows: number): Promise<void> {
    this.ptyManager.resize(cols, rows);

    try {
      await commandRunner.run([
        'resize-window',
        '-t', this.escapeName(this.sessionName),
        '-x', String(cols),
        '-y', String(rows),
      ]);
    } catch (error) {
      logger.warn(`Failed to resize tmux window:`, error);
    }
  }

  async capturePane(): Promise<string> {
    const output = await commandRunner.run([
      'capture-pane',
      '-t', this.escapeName(this.sessionName),
      '-p', '-e',
    ]);
    return output;
  }

  async kill(): Promise<void> {
    try {
      await commandRunner.run(['kill-session', '-t', this.escapeName(this.sessionName)]);
      logger.debug(`tmux session killed: ${this.sessionName}`);
    } catch (error) {
      logger.warn(`Failed to kill tmux session ${this.sessionName}:`, error);
    }
  }

  static async listSessions(): Promise<Array<{ name: string; id: string }>> {
    try {
      const output = await commandRunner.run([
        'list-sessions',
        '-F', '#{session_id}:::#{session_name}',
      ]);

      if (!output.trim()) return [];

      return output.trim().split('\n').map((line) => {
        const [id, name] = line.split(':::');
        return { id, name };
      });
    } catch {
      return [];
    }
  }

  private escapeName(name: string): string {
    return name.replace(/[:.]/g, '\\$&');
  }
}
