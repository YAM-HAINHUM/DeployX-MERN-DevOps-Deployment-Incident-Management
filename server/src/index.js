const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const http = require('http');
const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./config/db');
const seedDemoAccount = require('./utils/seedDemoAccount');

const PORT = Number(process.env.PORT) || 5000;
let server;
let shuttingDown = false;

const shutdown = async (reason, exitCode = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`DeployX shutdown requested: ${reason}`);

  const forceExit = setTimeout(() => {
    console.error('Graceful shutdown timed out');
    process.exit(1);
  }, 10000);
  forceExit.unref();

  try {
    if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
      });
    }
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    process.exitCode = exitCode;
  } catch (error) {
    console.error(`Shutdown error: ${safeErrorMessage(error)}`);
    process.exitCode = 1;
  } finally {
    clearTimeout(forceExit);
  }
};

const safeErrorMessage = (error) => String(error?.message || error)
  .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[redacted]');

process.on('SIGINT', () => { void shutdown('SIGINT'); });
process.on('SIGTERM', () => { void shutdown('SIGTERM'); });
process.on('unhandledRejection', error => {
  console.error('Unhandled promise rejection:', safeErrorMessage(error));
  void shutdown('unhandled promise rejection', 1);
});
process.on('uncaughtException', error => {
  console.error('Uncaught exception:', safeErrorMessage(error));
  void shutdown('uncaught exception', 1);
});

const start = async () => {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      throw new Error('JWT_SECRET must be configured with at least 32 characters');
    }
    await connectDB();
    await seedDemoAccount();
    server = http.createServer(app);
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(PORT, () => {
        server.removeListener('error', reject);
        console.log(`DeployX server listening on port ${PORT}`);
        resolve();
      });
    });
  } catch (error) {
    console.error(`Server startup failed: ${safeErrorMessage(error)}`);
    await shutdown('startup failure', 1);
  }
};

if (require.main === module) void start();

module.exports = { app, start, shutdown };
