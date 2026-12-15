require('dotenv').config();
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const auth = require('./middleware/auth');
const role = require('./middleware/role');
const app = express();

// Security: In test-e2e mode, enforce isolated test database
const ALLOWED_TEST_MONGO_URI = 'mongodb://127.0.0.1:27018/vms_test';
if (process.env.NODE_ENV === 'test-e2e') {
  const mongoUri = process.env.MONGO_URI;
  if (mongoUri !== ALLOWED_TEST_MONGO_URI) {
    console.error('SECURITY ERROR: test-e2e mode requires exactly MONGO_URI=mongodb://127.0.0.1:27018/vms_test');
    process.exit(1);
  }
}

connectDB();

// ==========================================
// Security Middleware
// ==========================================

// Check if running in development mode
const isDevelopment = process.env.NODE_ENV !== 'production';

// Rate limiting for check-in endpoint
const checkinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // Limit each IP to 30 requests per window
  message: { message: 'Too many check-in attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

// General rate limiter - higher limits in development
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isDevelopment ? 500 : 100, // Higher limit for development, strict in production
  standardHeaders: true,
  legacyHeaders: false,
});

// Auth rate limiter - separate from general to allow more login attempts
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isDevelopment ? 500 : 10, // Higher limit for development, strict in production
  message: { message: 'Too many login attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Security headers middleware
const securityHeaders = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  next();
};

// Apply security headers to all routes
app.use(securityHeaders);

// CORS configuration - allow development origins
const corsOptions = {
  origin: process.env.FRONTEND_URL || ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:3000'],
  credentials: true,
};
app.use(cors(corsOptions));

// Apply body parser
app.use(express.json({ limit: '10mb' })); // Body size limit

// ==========================================
// Routes
// ==========================================

// Health check endpoint (no auth required, excluded from rate limiting)
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'VMS Backend'
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({ message: "VMS server running", version: '1.0.2' });
});

// Auth routes with dedicated rate limiter
app.use('/api/auth', authLimiter, require('./routes/auth'));

// Scheduled visits routes (host + admin)
app.use('/api/scheduled', require('./routes/scheduled'));

// Visitor routes
app.use('/api/visitors', require('./routes/visitor'));

// Admin routes (admin only)
app.use('/api/admin', require('./routes/admin'));

// General rate limiter applied after specific routes
app.use(generalLimiter);

// ==========================================
// Error Handling
// ==========================================

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Endpoint not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ message: 'Internal server error' });
});

// ==========================================
// Server Startup
// ==========================================

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app; // Export for testing