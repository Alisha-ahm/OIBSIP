const crypto = require('crypto');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Inventory = require('../models/Inventory');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const razorpay = require('../config/razorpay');
const sendEmail = require('../utils/sendEmail');
const { orderConfirmationEmail } = require('../utils/emailTemplates');
const { emitOrderStatusUpdate, emitNewOrderToAdmins } = require('../services/socketService');
const { checkAndNotifyLowStock } = require('../services/lowStockService');

/**
 * Validates each order item's ingredients against live Inventory prices/availability
 * and recomputes prices server-side (never trust client-sent prices).
 * Returns { validatedItems, amount, ingredientUsage } or throws AppError.
 */
const validateAndPriceItems = async (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError('Order must contain at least one pizza item.', 400);
  }

  const inventoryDocs = await Inventory.find({ isAvailable: true });
  const inventoryMap = new Map(inventoryDocs.map((doc) => [`${doc.type}:${doc.name}`, doc]));

  const validatedItems = [];
  // ingredientUsage: Map key "type:name" -> quantity needed across whole order
  const ingredientUsage = new Map();

  let amount = 0;

  for (const rawItem of items) {
    const { pizzaName, base, sauce, cheese, vegetables = [], quantity = 1 } = rawItem;

    if (!pizzaName || !base?.name || !sauce?.name || !cheese?.name) {
      throw new AppError('Each pizza item must include a name, base, sauce, and cheese.', 400);
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new AppError('Quantity must be a positive integer.', 400);
    }

    const baseDoc = inventoryMap.get(`base:${base.name}`);
    const sauceDoc = inventoryMap.get(`sauce:${sauce.name}`);
    const cheeseDoc = inventoryMap.get(`cheese:${cheese.name}`);

    if (!baseDoc) throw new AppError(`Selected base "${base.name}" is not available.`, 400);
    if (!sauceDoc) throw new AppError(`Selected sauce "${sauce.name}" is not available.`, 400);
    if (!cheeseDoc) throw new AppError(`Selected cheese "${cheese.name}" is not available.`, 400);

    const vegDocs = [];
    for (const veg of vegetables) {
      const vegDoc = inventoryMap.get(`vegetable:${veg.name}`);
      if (!vegDoc) throw new AppError(`Selected vegetable "${veg.name}" is not available.`, 400);
      vegDocs.push(vegDoc);
    }

    // Server-computed authoritative prices
    const basePrice = baseDoc.price;
    const saucePrice = sauceDoc.price;
    const cheesePrice = cheeseDoc.price;
    const vegPrice = vegDocs.reduce((sum, v) => sum + v.price, 0);
    const unitPrice = basePrice + saucePrice + cheesePrice + vegPrice;
    const subtotal = unitPrice * quantity;
    amount += subtotal;

    validatedItems.push({
      pizzaName,
      base: { name: baseDoc.name, price: basePrice },
      sauce: { name: sauceDoc.name, price: saucePrice },
      cheese: { name: cheeseDoc.name, price: cheesePrice },
      vegetables: vegDocs.map((v) => ({ name: v.name, price: v.price })),
      quantity,
      unitPrice,
      subtotal,
    });

    // accumulate ingredient usage for stock check / decrement
    const addUsage = (key, qty) => {
      ingredientUsage.set(key, (ingredientUsage.get(key) || 0) + qty);
    };
    addUsage(`base:${baseDoc.name}`, quantity);
    addUsage(`sauce:${sauceDoc.name}`, quantity);
    addUsage(`cheese:${cheeseDoc.name}`, quantity);
    vegDocs.forEach((v) => addUsage(`vegetable:${v.name}`, quantity));
  }

  // Check sufficient stock BEFORE creating any order / payment
  for (const [key, qtyNeeded] of ingredientUsage.entries()) {
    const doc = inventoryMap.get(key);
    if (doc.quantity < qtyNeeded) {
      throw new AppError(
        `Insufficient stock for "${doc.name}". Available: ${doc.quantity}, required: ${qtyNeeded}.`,
        409
      );
    }
  }

  return { validatedItems, amount: Math.round(amount * 100) / 100, ingredientUsage };
};

// @desc    Create a Razorpay order (initiates payment) — also validates pricing & stock
// @route   POST /api/orders/create-payment
// @access  Private (user)
exports.createPaymentOrder = catchAsync(async (req, res, next) => {
  const { items, deliveryAddress, contactPhone } = req.body;

  const { validatedItems, amount } = await validateAndPriceItems(items);

  if (amount <= 0) {
    return next(new AppError('Order amount must be greater than zero.', 400));
  }

  // Razorpay expects amount in the smallest currency unit (paise for INR)
  const amountInPaise = Math.round(amount * 100);

  const razorpayOrder = await razorpay.orders.create({
    amount: amountInPaise,
    currency: 'INR',
    receipt: `receipt_${Date.now()}`,
    notes: { userId: req.user._id.toString() },
  });

  // Create a Pending order record — will be confirmed only after payment verification
  const order = await Order.create({
    user: req.user._id,
    items: validatedItems,
    amount,
    currency: 'INR',
    paymentStatus: 'Pending',
    orderStatus: 'Order Received',
    razorpayOrderId: razorpayOrder.id,
    deliveryAddress: deliveryAddress || '',
    contactPhone: contactPhone || '',
  });

  res.status(201).json({
    success: true,
    message: 'Payment order created.',
    data: {
      orderId: order._id,
      razorpayOrderId: razorpayOrder.id,
      amount: amountInPaise,
      currency: 'INR',
      keyId: process.env.RAZORPAY_KEY_ID,
    },
  });
});

// @desc    Verify Razorpay payment signature, confirm order, decrement inventory
// @route   POST /api/orders/verify-payment
// @access  Private (user)
exports.verifyPayment = catchAsync(async (req, res, next) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !orderId) {
    return next(new AppError('Missing payment verification data.', 400));
  }

  const order = await Order.findById(orderId);
  if (!order) return next(new AppError('Order not found.', 404));
  if (!order.user.equals(req.user._id)) {
    return next(new AppError('You are not authorized to verify this order.', 403));
  }
  if (order.razorpayOrderId !== razorpay_order_id) {
    return next(new AppError('Order/payment mismatch.', 400));
  }

  // Verify signature using HMAC SHA256 with the Razorpay key secret
  const generatedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (generatedSignature !== razorpay_signature) {
    order.paymentStatus = 'Failed';
    await order.save();
    return next(new AppError('Payment verification failed. Signature mismatch.', 400));
  }

  // Payment verified — mark as Paid and decrement inventory atomically (idempotent guard)
  if (!order.inventoryDeducted) {
    const { ingredientUsage } = await validateAndPriceItems(
      order.items.map((it) => ({
        pizzaName: it.pizzaName,
        base: it.base,
        sauce: it.sauce,
        cheese: it.cheese,
        vegetables: it.vegetables,
        quantity: it.quantity,
      }))
    );

    // Re-check + decrement stock safely using MongoDB conditional update
    // ($gte guard prevents negative stock in case of race conditions)
    for (const [key, qtyNeeded] of ingredientUsage.entries()) {
      const [type, name] = key.split(':');
      const updated = await Inventory.findOneAndUpdate(
        { type, name, quantity: { $gte: qtyNeeded } },
        { $inc: { quantity: -qtyNeeded } },
        { new: true }
      );
      if (!updated) {
        // Stock ran out between validation and payment — mark order failed, do not charge inventory
        order.paymentStatus = 'Failed';
        await order.save();
        return next(
          new AppError(`Payment received but "${name}" went out of stock. Please contact support for a refund.`, 409)
        );
      }
    }

    order.inventoryDeducted = true;

    // Trigger low-stock scan in background (does not block response)
    checkAndNotifyLowStock().catch((e) => console.error('Low stock check error:', e.message));
  }

  order.paymentStatus = 'Paid';
  order.razorpayPaymentId = razorpay_payment_id;
  order.razorpaySignature = razorpay_signature;
  await order.save();

  // Send order confirmation email (best-effort, does not block/fail the request)
  sendEmail({
    to: req.user.email,
    subject: `Order Confirmed — #${order._id}`,
    html: orderConfirmationEmail(req.user.name, order._id, order.amount),
  }).catch((e) => console.error('Order confirmation email error:', e.message));

  // Notify admins in real time of the new paid order
  emitNewOrderToAdmins(order);

  res.status(200).json({
    success: true,
    message: 'Payment verified and order confirmed!',
    data: order,
  });
});

// @desc    Mark a payment order as failed/cancelled by the client (e.g. user closed Razorpay modal)
// @route   POST /api/orders/payment-failed
// @access  Private (user)
exports.markPaymentFailed = catchAsync(async (req, res, next) => {
  const { orderId } = req.body;
  if (!orderId) return next(new AppError('orderId is required.', 400));

  const order = await Order.findById(orderId);
  if (!order) return next(new AppError('Order not found.', 404));
  if (!order.user.equals(req.user._id)) {
    return next(new AppError('You are not authorized to update this order.', 403));
  }

  // Only mark as failed if it hasn't already been confirmed as Paid
  if (order.paymentStatus === 'Pending') {
    order.paymentStatus = 'Failed';
    await order.save();
  }

  res.status(200).json({ success: true, message: 'Order marked as failed/cancelled.', data: order });
});

// @desc    Get logged-in user's orders (most recent first)
// @route   GET /api/orders/my-orders
// @access  Private (user)
exports.getMyOrders = catchAsync(async (req, res, next) => {
  const orders = await Order.find({ user: req.user._id, paymentStatus: { $ne: 'Failed' } }).sort({ createdAt: -1 });
  res.status(200).json({ success: true, count: orders.length, data: orders });
});

// @desc    Get single order (owner or admin only)
// @route   GET /api/orders/:id
// @access  Private
exports.getOrder = catchAsync(async (req, res, next) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email phone');
  if (!order) return next(new AppError('Order not found.', 404));

  if (req.user.role !== 'admin' && !order.user._id.equals(req.user._id)) {
    return next(new AppError('You are not authorized to view this order.', 403));
  }

  res.status(200).json({ success: true, data: order });
});

// ----- Admin order management -----

// @desc    Get all orders (admin) — supports optional status filter
// @route   GET /api/orders
// @access  Private/Admin
exports.getAllOrders = catchAsync(async (req, res, next) => {
  const filter = { paymentStatus: 'Paid' };
  if (req.query.status) filter.orderStatus = req.query.status;

  const orders = await Order.find(filter)
    .populate('user', 'name email phone address')
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: orders.length, data: orders });
});

// @desc    Update order status (admin) — triggers real-time push to the customer
// @route   PATCH /api/orders/:id/status
// @access  Private/Admin
exports.updateOrderStatus = catchAsync(async (req, res, next) => {
  const { status } = req.body;
  const validStatuses = Order.ORDER_STATUSES;

  if (!validStatuses.includes(status)) {
    return next(new AppError(`Invalid status. Must be one of: ${validStatuses.join(', ')}`, 400));
  }

  const order = await Order.findById(req.params.id);
  if (!order) return next(new AppError('Order not found.', 404));

  if (order.paymentStatus !== 'Paid') {
    return next(new AppError('Cannot update status of an unpaid order.', 400));
  }

  order.orderStatus = status;
  await order.save();

  // Real-time push to the specific customer
  emitOrderStatusUpdate(order.user.toString(), order);

  res.status(200).json({ success: true, message: `Order status updated to "${status}".`, data: order });
});
