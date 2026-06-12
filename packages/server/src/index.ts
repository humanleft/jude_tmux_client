import { createServer } from './transport/http.js';
import { WebSocketManager } from './transport/websocket/manager.js';
import { logger } from './infrastructure/logger.js';
import { config } from './config.js';

async function main() {
  logger.info('Starting Jude Tmux Client Server...');

  // 创建 HTTP 服务器
  const server = createServer();

  // 创建 WebSocket 管理器
  const wsManager = new WebSocketManager(server);

  // 启动服务器
  server.listen(config.port, config.host, () => {
    logger.info(`Server listening on http://${config.host}:${config.port}`);
    logger.info(`WebSocket endpoint: ws://${config.host}:${config.port}/ws`);
  });

  // 优雅关闭
  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);

    // 关闭所有 WebSocket 连接
    wsManager.closeAll();

    // 关闭 HTTP 服务器
    server.close(() => {
      logger.info('Server closed');
      process.exit(0);
    });

    // 超时强制退出
    setTimeout(() => {
      logger.warn('Forced shutdown after timeout');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((error) => {
  logger.error('Failed to start server:', error);
  process.exit(1);
});
