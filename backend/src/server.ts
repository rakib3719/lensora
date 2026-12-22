import app from './app';
import config from './app/config';
import { logger } from './app/utils/logger';
import { disconnectDatabase } from './lib/prisma';

const server = app.listen(config.app.port);

server.on('listening', () => {
  logger.info(`Lensora backend listening on port ${config.app.port} (${config.app.nodeEnv})`);
});

server.on('error', (error: NodeJS.ErrnoException) => {
  logger.error(`Failed to start server on port ${config.app.port}:`, error);
  process.exit(1);
});

let isShuttingDown = false;

const shutdown = async (signal: string, exitCode = 0): Promise<void> => {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.info(`${signal} received. Shutting down gracefully...`);

  const shutdownTimeoutMs = config.app.nodeEnv === 'development' ? 2000 : 10000;
  const forceExitTimer = setTimeout(() => {
    logger.error('Forced shutdown after timeout.');
    process.exit(exitCode);
  }, shutdownTimeoutMs);
  forceExitTimer.unref();

  server.close(async () => {
    try {
      await Promise.race([
        disconnectDatabase(),
        new Promise((resolve) => setTimeout(resolve, 1500))
      ]);
      logger.info('Database connections closed.');
      process.exit(exitCode);
    } catch (error: unknown) {
      logger.error('Error while closing database connections:', error);
      process.exit(1);
    }
  });

  if (config.app.nodeEnv === 'development') {
    server.closeAllConnections();
  } else {
    server.closeIdleConnections();
  }
};

process.on('SIGTERM', () => {
  void shutdown('SIGTERM', 0);
});

process.on('SIGINT', () => {
  void shutdown('SIGINT', 0);
});

process.on('unhandledRejection', (reason: unknown) => {
  logger.error('Unhandled promise rejection:', reason);
  void shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error: unknown) => {
  logger.error('Uncaught exception:', error);
  void shutdown('uncaughtException', 1);
});
