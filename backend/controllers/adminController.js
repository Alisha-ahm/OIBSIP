const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Order = require('../models/Order');
const Inventory = require('../models/Inventory');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

// @desc    Get admin dashboard summary stats
// @route   GET /api/admin/dashboard-stats
// @access  Private/Admin
exports.getDashboardStats = catchAsync(async (req, res, next) => {
  const [totalOrders, paidOrders, pendingOrders, totalUsers, inventoryItems] = await Promise.all([
    Order.countDocuments({}),
    Order.countDocuments({ paymentStatus: 'Paid' }),
    Order.countDocuments({ paymentStatus: 'Paid', orderStatus: { $ne: 'Sent to Delivery' } }),
    User.countDocuments({ role: 'user' }),
    Inventory.find({}),
  ]);

  const revenueAgg = await Order.aggregate([
    { $match: { paymentStatus: 'Paid' } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  const totalRevenue = revenueAgg[0]?.total || 0;

  const lowStockCount = inventoryItems.filter((i) => i.quantity < i.threshold).length;

  res.status(200).json({
    success: true,
    data: {
      totalOrders,
      paidOrders,
      pendingOrders,
      totalUsers,
      totalRevenue,
      lowStockCount,
      totalInventoryItems: inventoryItems.length,
    },
  });
});

// @desc    Create a new admin account (only an existing admin can create another admin)
// @route   POST /api/admin/create-admin
// @access  Private/Admin
exports.createAdmin = catchAsync(async (req, res, next) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return next(new AppError('Name, email, and password are required.', 400));
  }
  if (password.length < 6) {
    return next(new AppError('Password must be at least 6 characters.', 400));
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    return next(new AppError('An account with this email already exists.', 409));
  }

  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(password, salt);

  const admin = await User.create({
    name,
    email: email.toLowerCase(),
    password: hashedPassword,
    role: 'admin',
    isVerified: true, // admins are pre-verified since they're created by an existing admin
  });

  res.status(201).json({
    success: true,
    message: 'Admin account created successfully.',
    data: { id: admin._id, name: admin.name, email: admin.email, role: admin.role },
  });
});
