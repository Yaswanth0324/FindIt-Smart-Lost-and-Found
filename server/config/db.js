import mongoose from 'mongoose';

let listenersAttached = false;

export const connectDB = async (uriOverride) => {
  const mongoUri = uriOverride || process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error('MONGO_URI environment variable is not defined');
  }

  if (!listenersAttached) {
    mongoose.connection.on('error', (err) => {
      console.error(`MongoDB connection error: ${err.message}`);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB disconnected');
    });

    listenersAttached = true;
  }

  const connection = await mongoose.connect(mongoUri, {
    dbName: process.env.MONGO_DB_NAME || 'findit',
  });

  // Never log the connection URI or credentials
  console.log(
    `MongoDB connected (host: ${connection.connection.host}, db: ${connection.connection.name})`
  );

  return connection;
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    console.log('MongoDB connection closed');
  }
};
