const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGO_URI;
    // Check if we should use TLS (production/Atlas) or direct connection (local/dev)
    const isAtlas = mongoUri && mongoUri.includes('mongodb+srv://');
    const isLocal = mongoUri && mongoUri.includes('127.0.0.1');
    
    const options = isAtlas 
      ? { tls: true, tlsAllowInvalidCertificates: true }
      : {};
    
    await mongoose.connect(mongoUri, options);
    console.log('MongoDB connected');
  } catch (error) {
    console.log(error);
    process.exit(1);
  }
};

module.exports = connectDB;