import 'dotenv/config';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';

const PORT = process.env.PORT || 5000;

const validateRequiredEnv = () => {
  const requiredVars = ['MONGO_URI', 'JWT_SECRET'];
  const missingVars = requiredVars.filter((key) => !process.env[key]);

  if (missingVars.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVars.join(', ')}`
    );
  }
};

let serverInstance = null;
let isShuttingDown = false;

const shutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`${signal} received. Shutting down FindIt server gracefully...`);

  try {
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
      console.log('HTTP server closed');
    }
    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error(`Error during graceful shutdown: ${error.message}`);
    process.exit(1);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason?.message || reason);
  shutdown('UNHANDLED_REJECTION');
});

const startServer = async () => {
  try {
    validateRequiredEnv();
    await connectDB();

    serverInstance = app.listen(PORT, () => {
      console.log(
        `FindIt server listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`
      );
    });
  } catch (error) {
    console.error(`Failed to start FindIt server: ${error.message}`);
    process.exit(1);
  }
};

startServer();
