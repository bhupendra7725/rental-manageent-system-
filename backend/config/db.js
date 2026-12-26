import mongoose from 'mongoose';

const MAX_RETRIES = 5;
const BASE_DELAY_MS = 1500;

let isShuttingDown = false;
let signalHandlersRegistered = false;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function connectDB(uri = process.env.MONGO_URI) {
  if (!uri) {
    throw new Error('MONGO_URI is not defined. Copy backend/.env.example to backend/.env and set MONGO_URI.');
  }

  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    console.log(`[db] Connected to MongoDB: ${mongoose.connection.name}`);
  });

  mongoose.connection.on('error', (err) => {
    console.error('[db] Connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    if (!isShuttingDown) {
      console.warn('[db] MongoDB disconnected unexpectedly.');
    }
  });

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        maxPoolSize: 10,
      });
      registerShutdownHandlers();
      return mongoose.connection;
    } catch (err) {
      const isLastAttempt = attempt === MAX_RETRIES;
      console.error(`[db] Attempt ${attempt}/${MAX_RETRIES} failed: ${err.message}`);
      if (isLastAttempt) {
        throw err;
      }
      const delay = BASE_DELAY_MS * 2 ** (attempt - 1);
      console.log(`[db] Retrying connection in ${delay}ms...`);
      await sleep(delay);
    }
  }
}

export async function disconnectDB() {
  isShuttingDown = true;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    console.log('[db] MongoDB connection closed cleanly.');
  }
}

function registerShutdownHandlers() {
  if (signalHandlersRegistered) return;
  signalHandlersRegistered = true;

  const shutdown = async (signal) => {
    console.log(`[db] Received ${signal}. Closing MongoDB connection...`);
    try {
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('[db] Error during graceful shutdown:', err.message);
      process.exit(1);
    }
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}
