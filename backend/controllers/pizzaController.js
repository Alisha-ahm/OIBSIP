const Pizza = require('../models/Pizza');
const Inventory = require('../models/Inventory');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

// @desc    Get all available pizzas (catalog for user dashboard)
// @route   GET /api/pizzas
// @access  Public
exports.getPizzas = catchAsync(async (req, res, next) => {
  const pizzas = await Pizza.find({ isAvailable: true }).sort({ createdAt: 1 });
  res.status(200).json({ success: true, count: pizzas.length, data: pizzas });
});

// @desc    Get single pizza
// @route   GET /api/pizzas/:id
// @access  Public
exports.getPizza = catchAsync(async (req, res, next) => {
  const pizza = await Pizza.findById(req.params.id);
  if (!pizza) return next(new AppError('Pizza not found.', 404));
  res.status(200).json({ success: true, data: pizza });
});

// @desc    Get all builder options (bases, sauces, cheeses, vegetables) grouped by type,
//          each with live stock availability so the frontend can disable out-of-stock items.
// @route   GET /api/pizzas/builder-options
// @access  Public
exports.getBuilderOptions = catchAsync(async (req, res, next) => {
  const items = await Inventory.find({ isAvailable: true }).sort({ name: 1 });

  const grouped = { base: [], sauce: [], cheese: [], vegetable: [] };
  items.forEach((item) => {
    grouped[item.type].push({
      _id: item._id,
      name: item.name,
      price: item.price,
      inStock: item.quantity > 0,
      quantity: item.quantity,
    });
  });

  res.status(200).json({ success: true, data: grouped });
});

// ----- Admin-only pizza catalog management -----

// @desc    Create pizza (admin)
// @route   POST /api/pizzas
// @access  Private/Admin
exports.createPizza = catchAsync(async (req, res, next) => {
  const { name, description, image, basePrice, category, suggestedBase } = req.body;
  if (!name || !description || !image || basePrice === undefined) {
    return next(new AppError('Name, description, image, and basePrice are required.', 400));
  }
  const pizza = await Pizza.create({ name, description, image, basePrice, category, suggestedBase });
  res.status(201).json({ success: true, data: pizza });
});

// @desc    Update pizza (admin)
// @route   PUT /api/pizzas/:id
// @access  Private/Admin
exports.updatePizza = catchAsync(async (req, res, next) => {
  const pizza = await Pizza.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!pizza) return next(new AppError('Pizza not found.', 404));
  res.status(200).json({ success: true, data: pizza });
});

// @desc    Delete pizza (admin)
// @route   DELETE /api/pizzas/:id
// @access  Private/Admin
exports.deletePizza = catchAsync(async (req, res, next) => {
  const pizza = await Pizza.findByIdAndDelete(req.params.id);
  if (!pizza) return next(new AppError('Pizza not found.', 404));
  res.status(200).json({ success: true, message: 'Pizza deleted.' });
});
