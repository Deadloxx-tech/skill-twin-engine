import http from 'node:http';
import process from 'node:process';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { closeRedis, initRedis } from './config/redis.js';
import { startMarketSyncScheduler, stopMarketSyncScheduler } from './services/marketService.js';
import { setupSocketServer } from './sockets/index.js';

export async function startServer() {
  await connectDB();
  await initRedis();

  const app = createApp();
  const server = http.createServer(app);
  setupSocketServer(server);

  // In cluster mode, only worker 0 triggers the scheduled market sync
  const workerIndex = process.env.CLUSTER_WORKER_INDEX ?? '0';
  if (workerIndex === '0') {
    startMarketSyncScheduler();
  }

  await new Promise<void>((resolve) => {
    server.listen(env.PORT, () => {
      console.log(
        `🚀 Skill-Twin API worker (PID ${process.pid}) listening on http://127.0.0.1:${env.PORT}`
      );
      resolve();
    });
  });

  const shutdown = async (signal: string) => {
    stopMarketSyncScheduler();
    server.close(async () => {
      await closeRedis();
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  return server;
}

const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('index.ts') || process.argv[1].endsWith('index.js'));

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('❌ Fatal startup error:', err);
    process.exit(1);
  });
}
