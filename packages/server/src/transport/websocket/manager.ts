import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'node:http';
import { ErrorCode, ServerMessage } from '@jude-tmux/shared';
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

  private handleConnection(ws: WebSocket, _req: unknown): void {
    const connectionId = this.generateConnectionId();
    const connection = new Connection(connectionId, ws);
    const handler = new MessageHandler(connection, this);

    this.connections.set(connectionId, connection);
    logger.info(`New connection: ${connectionId}`);

    // 处理消息
    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        await handler.handle(message);
      } catch (error) {
        logger.error(`Error handling message from ${connectionId}:`, error);
        connection.sendError(ErrorCode.INTERNAL_ERROR, 'Invalid message format');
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
  }

  private removeConnection(connectionId: string): void {
    const connection = this.connections.get(connectionId);
    if (connection) {
      const sessionId = connection.currentSessionId;
      connection.cleanup();
      this.connections.delete(connectionId);

      // 通知其他客户端该连接离开
      if (sessionId) {
        this.broadcastToSession(sessionId, {
          type: 'client_left',
          sessionId,
          clientId: connectionId,
          clientCount: this.getConnectionsBySession(sessionId).length,
        }, connectionId);
      }
    }
  }

  /**
   * 广播消息到所有连接到指定 session 的客户端
   */
  broadcastToSession(sessionId: string, message: ServerMessage, excludeConnectionId?: string): void {
    const connections = this.getConnectionsBySession(sessionId);
    for (const conn of connections) {
      if (conn.id !== excludeConnectionId) {
        conn.send(message);
      }
    }
  }

  /**
   * 获取所有连接到指定 session 的连接
   */
  getConnectionsBySession(sessionId: string): Connection[] {
    const result: Connection[] = [];
    for (const conn of this.connections.values()) {
      if (conn.currentSessionId === sessionId) {
        result.push(conn);
      }
    }
    return result;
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
