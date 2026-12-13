import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB(): Promise<void> {
  mongoose.set('strictQuery', true);

  const options = {
    maxPoolSize: 50,
    minPoolSize: 5,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    autoIndex: env.NODE_ENV !== 'production',
  };

  try {
    await mongoose.connect(env.MONGODB_URI, options);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (env.MONGODB_URI.startsWith('mongodb+srv://') && /querySrv/i.test(msg)) {
      // Windows/ISP local DNS stubs often reject SRV lookups; fallback to public resolvers
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      await mongoose.connect(env.MONGODB_URI, options);
    } else {
      throw err;
    }
  }

  console.log(`✅ MongoDB connected (${mongoose.connection.host}/${mongoose.connection.name})`);
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}
