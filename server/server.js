import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';

let server;

async function startServer() {
  await connectDB();

  server = app.listen(env.port, () => {
    console.log(
      `[Server] SpendWise API running on http://localhost:${env.port} (${env.nodeEnv})`
    );
  });
}

async function shutdown(signal) {
  console.log(`[Server] Received ${signal}. Shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer().catch((error) => {
  console.error('[Server] Failed to start:', error);
  process.exit(1);
});
