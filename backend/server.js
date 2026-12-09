const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const errorMiddleware = require('./middleware/errorMiddleware');
const { initReportCron } = require('./services/reportCronService');
const initializeDatabase = require('./database/initDb');

// Routes
const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const productRoutes = require('./routes/productRoutes');
const orderRoutes = require('./routes/orderRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const settingRoutes = require('./routes/settingRoutes');
const reportRoutes = require('./routes/reportRoutes');
const packagingRoutes = require('./routes/packagingRoutes');
const tableRoutes = require('./routes/tableRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(
  cors({
    origin: '*', // Allow customer mobile and admin dashboard
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded images statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/settings', settingRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/packaging', packagingRoutes);
app.use('/api/tables', tableRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    system: 'Food Shop Ordering & Management API with Bakong KHQR',
  });
});

// Centralized error handling
app.use(errorMiddleware);

// Auto-initialize database tables and seeds
initializeDatabase().catch((err) => {
  console.warn('Auto-init DB notice:', err.message);
});

// Initialize daily report cron job
initReportCron();

// Start Server
app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 Food Shop Backend Server running on port ${PORT}`);
  console.log(`📡 API Health Check: http://localhost:${PORT}/api/health`);
  console.log(`💳 Cambodia Bakong KHQR Gateway: READY`);
  console.log(`====================================================`);
});
