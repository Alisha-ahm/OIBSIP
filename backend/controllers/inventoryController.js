const Inventory = require('../models/Inventory');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const { checkAndNotifyLowStock } = require('../services/lowStockService');

// @desc    Get all inventory items (optionally filter by type)
// @route   GET /api/inventory
// @access  Private/Admin
exports.getInventory = catchAsync(async (req, res, next) => {
  const filter = {};
  if (req.query.type) filter.type = req.query.type;

  const items = await Inventory.find(filter).sort({ type: 1, name: 1 });
  res.status(200).json({ success: true, count: items.length, data: items });
});

// @desc    Get single inventory item
// @route   GET /api/inventory/:id
// @access  Private/Admin
exports.getInventoryItem = catchAsync(async (req, res, next) => {
  const item = await Inventory.findById(req.params.id);
  if (!item) return next(new AppError('Inventory item not found.', 404));
  res.status(200).json({ success: true, data: item });
});

// @desc    Create new inventory item
// @route   POST /api/inventory
// @access  Private/Admin
exports.createInventoryItem = catchAsync(async (req, res, next) => {
  const { type, name, price, quantity, threshold, unit } = req.body;
  if (!type || !name) {
    return next(new AppError('Type and name are required.', 400));
  }
  const item = await Inventory.create({ type, name, price, quantity, threshold, unit });
  res.status(201).json({ success: true, data: item });
});

// @desc    Manually update inventory (admin sets a new absolute quantity, threshold, price, etc.)
// @route   PUT /api/inventory/:id
// @access  Private/Admin
exports.updateInventoryItem = catchAsync(async (req, res, next) => {
  const allowedFields = ['name', 'price', 'quantity', 'threshold', 'unit', 'isAvailable'];
  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  if (updates.quantity !== undefined && updates.quantity < 0) {
    return next(new AppError('Quantity cannot be negative.', 400));
  }
  if (updates.threshold !== undefined && updates.threshold < 0) {
    return next(new AppError('Threshold cannot be negative.', 400));
  }

  const item = await Inventory.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!item) return next(new AppError('Inventory item not found.', 404));

  // If admin restocked above threshold, clear any stale low-stock-alert cooldown
  if (item.quantity >= item.threshold && item.lastLowStockAlertAt) {
    item.lastLowStockAlertAt = null;
    await item.save();
  } else {
    // Run an immediate check in case the manual update pushed it below threshold
    checkAndNotifyLowStock().catch((e) => console.error('Low stock check error:', e.message));
  }

  res.status(200).json({ success: true, message: 'Inventory updated successfully.', data: item });
});

// @desc    Delete inventory item
// @route   DELETE /api/inventory/:id
// @access  Private/Admin
exports.deleteInventoryItem = catchAsync(async (req, res, next) => {
  const item = await Inventory.findByIdAndDelete(req.params.id);
  if (!item) return next(new AppError('Inventory item not found.', 404));
  res.status(200).json({ success: true, message: 'Inventory item deleted.' });
});

// @desc    Manually trigger a low-stock scan + email (useful for demo/testing)
// @route   POST /api/inventory/check-low-stock
// @access  Private/Admin
exports.triggerLowStockCheck = catchAsync(async (req, res, next) => {
  const result = await checkAndNotifyLowStock(true); // force = true, ignore cooldown
  res.status(200).json({
    success: true,
    message: result.lowStockItems.length
      ? `Low stock alert sent for ${result.lowStockItems.length} item(s).`
      : 'No items are currently low on stock.',
    data: result,
  });
});
