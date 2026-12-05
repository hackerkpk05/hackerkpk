import mongoose from 'mongoose';

// Cached connection: works for both a normal server and Vercel serverless functions.
const cache = globalThis.__hkpkMongo || (globalThis.__hkpkMongo = { conn: null, promise: null });

export async function connectDB() {
  if (cache.conn) return cache.conn;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');
  cache.promise ||= mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000, maxPoolSize: 10 });
  try { cache.conn = await cache.promise; } catch (e) { cache.promise = null; throw e; }
  return cache.conn;
}
