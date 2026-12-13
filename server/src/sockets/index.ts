import { createAdapter } from '@socket.io/redis-adapter';
import { Server as HttpServer } from 'node:http';
import { Server as SocketServer } from 'socket.io';
import { allowedOrigins, env } from '../config/env.js';
import { getRedisPubSub, getTopDemandSkills } from '../config/redis.js';
import { MarketJob } from '../models/MarketJob.js';
import { attachMarketSocket } from '../services/marketService.js';
import { verifyAccessToken } from '../utils/tokenService.js';

export function setupSocketServer(httpServer: HttpServer): SocketServer {
  const io = new SocketServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        const isDevTunnel =
          env.NODE_ENV === 'development' &&
          Boolean(origin && /^https:\/\/(?:[a-z0-9-]+\.)+(trycloudflare\.com|loca\.lt|lhr\.life|pinggy\.link)$/i.test(origin));
        const isHostedPlatform =
          env.SERVE_CLIENT === 'true' &&
          Boolean(
            origin &&
              (/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.awsapprunner\.com$/i.test(origin) ||
                /^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(origin) ||
                /^https:\/\/[a-z0-9-]+\.up\.railway\.app$/i.test(origin) ||
                /^https:\/\/skill-twin-engine(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(origin))
          );
        if (!origin || allowedOrigins.includes(origin) || isDevTunnel || isHostedPlatform) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by Socket CORS'));
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  const pubSub = getRedisPubSub();
  if (pubSub) {
    io.adapter(createAdapter(pubSub.pub, pubSub.sub));
    console.log('✅ Socket.IO configured with Redis Pub/Sub adapter');
  }

  // Optional JWT authentication on handshake (allows public market stream or user-scoped rooms)
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (token) {
      try {
        const decoded = verifyAccessToken(token);
        socket.data.userId = decoded.sub;
        socket.data.username = decoded.username;
      } catch {
        // Proceed as anonymous market viewer if token expired
      }
    }
    next();
  });

  io.on('connection', async (socket) => {
    socket.join('market:global');
    if (socket.data.userId) {
      socket.join(`user:${socket.data.userId}`);
    }

    socket.on('market:subscribe', async (roleSlug?: string) => {
      if (roleSlug && typeof roleSlug === 'string') {
        socket.join(`market:role:${roleSlug.slice(0, 60)}`);
      }
      const [trendingSkills, latestJobs] = await Promise.all([
        getTopDemandSkills(12),
        MarketJob.find().sort({ postedAt: -1 }).limit(12).lean(),
      ]);
      socket.emit('market:pulse', {
        updatedAt: new Date().toISOString(),
        newJobsCount: 0,
        trendingSkills,
        latestJobs,
      });
    });
  });

  attachMarketSocket(io);
  return io;
}
