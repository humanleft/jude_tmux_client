import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'node:http';
import { Connection } from './connection.js';
import { MessageHandler } from './handler.js';
import { logger } from '../../infrastructure/logger.js';
import { config } from '../../config.js';

export class WebSocketManager {
  private wss: WebSocketServer;
  private connections: Map<string, Connection> = new Map();

  constructor(server: Server) {
    this.wss = new WebSocketServer({
      server,
      path: '/ws',
      maxPayload: config.security.maxMessageSize,
    });

    this.wss.on('connection', (ws, req) => this.handleConnection(ws, req));
    this.wss.on('error', (error) => logger.error('WebSocket server error:', error));

    logger.info('WebSocket manager initialized');
  }

  private handleConnection(ws: WebSocket, req: unknown): void {
    const connectionId = this.generateConnectionId();
    const connection = new Connection(connectionId, ws);
    const handler = new MessageHandler(connection);

    this.connections.set(connectionId, connection);
    logger.info(`New connection: ${connectionId}`);

    // 处理消息
    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        await handler.handle(message);
      } catch (error) {
        logger.error(`Error handling message from ${connectionId}:`, error);
        connection.sendError('INTERNAL_ERROR', 'Invalid message format');
      }
    });

    // 处理关闭
    ws.on('close', (code, reason) => {
      logger.info(`Connection closed: ${connectionId} (${code}: ${reason})`);
      this.removeConnection(connectionId);
    });

    // 处理错误
    ws.on('error', (error) => {
      logger.error(`Connection error: ${connectionId}`, error);
      this.removeConnection(connectionId);
    });

    // 发送欢迎消息
    connection.send({
      type: 'session_list',
      sessions: [],
    });
  }

  private removeConnection(connectionId: string): void {
    const connection = this.connections.get(connectionId);
    if (connection) {
      connection.cleanup();
      this.connections.delete(connectionId);
    }
  }

  private generateConnectionId(): string {
    return `conn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  closeAll(): void {
    for (const [id, connection] of this.connections) {
      logger.info(`Closing connection: ${id}`);
      connection.close();
    }
    this.connections.clear();
    this.wss.close();
  }

  getConnectionCount(): number {
    return this.connections.size;
  }
}
