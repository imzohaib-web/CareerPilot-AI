import { closeDb, connectDb } from './config/database.js';
import { env } from './config/env.js';
import { createApp } from './app.js';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(
    `CareerPilot Express server listening on port ${env.port} (${env.nodeEnv})`
  );
  // Non-blocking DB initialization so HTTP server is immediately ready
  connectDb()
    .then((connected) => {
      if (connected) {
        console.log(`Connected to MongoDB database '${env.mongodbName}'`);
      } else {
        console.warn('MongoDB unavailable at startup; running in memory/degraded mode');
      }
    })
    .catch((err) => {
      console.warn('MongoDB startup connection warning:', err?.message || err);
    });
});

async function shutdown(signal) {
  console.log(`Received ${signal}; shutting down gracefully...`);
  server.close(async () => {
    await closeDb();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
