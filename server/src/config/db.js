const mongoose = require('mongoose');

let connectionPromise;

const connectDB = () => {
  if (mongoose.connection.readyState === 1) {
    return Promise.resolve(mongoose.connection);
  }
  if (connectionPromise) return connectionPromise;

  const uri = process.env.MONGO_URI;
  if (!uri) return Promise.reject(new Error('MONGO_URI is not configured'));

  connectionPromise = mongoose.connect(uri, {
    serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT || process.env.MONGO_CONNECT_TIMEOUT_MS) || 10000,
    connectTimeoutMS: Number(process.env.MONGO_CONNECT_TIMEOUT) || 10000,
  }).then(() => {
    const { host, name } = mongoose.connection;
    console.log(`MongoDB connected to database "${name}" at ${host}`);
    return mongoose.connection;
  }).catch((error) => {
    connectionPromise = undefined;
    console.error(`MongoDB connection failed: ${error.message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[redacted]')}`);
    throw error;
  });

  return connectionPromise;
};

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected');
});

mongoose.connection.on('error', (error) => {
  console.error(`MongoDB connection error: ${error.message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://[redacted]')}`);
});

module.exports = connectDB;
