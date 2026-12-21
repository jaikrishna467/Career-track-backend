const mongoose = require('mongoose');

/**
 * Connects to MongoDB Atlas (or any MongoDB instance) using MONGODB_URI.
 * Fails fast with a clear error message if the URI is missing or invalid.
 */
const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri.includes('<username>') || uri.includes('<cluster-url>')) {
    throw new Error(
      'MONGODB_URI is not configured. Copy server/.env.example to server/.env and set your MongoDB Atlas connection string.'
    );
  }

  const conn = await mongoose.connect(uri);
  console.log(`MongoDB connected: ${conn.connection.host}`);
  return conn;
};

module.exports = connectDB;
