import cluster from 'node:cluster';
import os from 'node:os';
import process from 'node:process';
import { startServer } from './index.js';

const requestedWorkers = Number(process.env.CLUSTER_WORKERS || process.env.WEB_CONCURRENCY || 0);
const workerCount = requestedWorkers > 0 ? requestedWorkers : Math.min(4, Math.max(2, os.cpus().length));

if (cluster.isPrimary) {
  console.log(`⚖️  Load Balancer Primary (PID ${process.pid}) spawning ${workerCount} HTTP/WS workers...`);

  // Round-robin scheduling across workers
  cluster.schedulingPolicy = cluster.SCHED_RR;

  let shuttingDown = false;

  for (let i = 0; i < workerCount; i++) {
    cluster.fork({ CLUSTER_WORKER_INDEX: String(i) });
  }

  cluster.on('exit', (worker, code, signal) => {
    if (shuttingDown) return;
    console.warn(`⚠️  Worker ${worker.process.pid} exited (code=${code}, signal=${signal}). Respawning...`);
    cluster.fork();
  });

  const shutdownPrimary = (signal: string) => {
    shuttingDown = true;
    console.log(`\n${signal} received — stopping load balancer workers...`);
    for (const id in cluster.workers) {
      cluster.workers[id]?.kill(signal);
    }
    setTimeout(() => process.exit(0), 2000);
  };

  process.on('SIGINT', () => shutdownPrimary('SIGINT'));
  process.on('SIGTERM', () => shutdownPrimary('SIGTERM'));
} else {
  startServer().catch((err) => {
    console.error(`❌ Worker ${process.pid} failed to start:`, err);
    process.exit(1);
  });
}
