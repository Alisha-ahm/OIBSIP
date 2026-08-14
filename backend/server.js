require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const AppError = require('./utils/AppError');
const { initSocket } = require('./services/socketService');
const { startLowStockCronJob } = require('./services/cronJobs');

// Routes
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const pizzaRoutes = require('./routes/pizzaRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const orderRoutes = require('./routes/orderRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const httpServer = http.createServer(app);

// ----- Middleware -----
app.use(
  cors({
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Simple request logger (dev)
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    console.log(`${req.method} ${req.originalUrl}`);
    next();
  });
}

// ----- Health check -----
app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, message: 'Pizza Delivery API is running.', timestamp: new Date().toISOString() });
});

// ----- API Routes -----
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/pizzas', pizzaRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);

// ----- 404 handler -----
app.all('*', (req, res, next) => {
  next(new AppError(`Route not found: ${req.originalUrl}`, 404));
});

// ----- Central error handler (must be last) -----
app.use(errorHandler);

// ----- Start server -----
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  // Initialize Socket.IO for real-time order status updates
  initSocket(httpServer, process.env.CLIENT_URL);

  // Start the automated low-stock email cron job
  startLowStockCronJob();

  httpServer.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
  });
};

startServer();

// Graceful shutdown & unhandled rejection safety
process.on('unhandledRejection', (err) => {
  console.error('UNHANDLED REJECTION 💥', err.message);
});
