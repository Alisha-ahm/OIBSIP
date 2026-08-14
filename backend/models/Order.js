const mongoose = require('mongoose');

// A single customized pizza item within an order
const orderItemSchema = new mongoose.Schema(
  {
    pizzaName: { type: String, required: true },
    base: {
      name: { type: String, required: true },
      price: { type: Number, required: true, default: 0 },
    },
    sauce: {
      name: { type: String, required: true },
      price: { type: Number, required: true, default: 0 },
    },
    cheese: {
      name: { type: String, required: true },
      price: { type: Number, required: true, default: 0 },
    },
    vegetables: [
      {
        name: { type: String, required: true },
        price: { type: Number, required: true, default: 0 },
      },
    ],
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
      default: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const ORDER_STATUSES = ['Order Received', 'In Kitchen', 'Sent to Delivery'];

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Order must contain at least one item',
      },
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid', 'Failed'],
      default: 'Pending',
    },
    orderStatus: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'Order Received',
    },
    razorpayOrderId: { type: String, default: null },
    razorpayPaymentId: { type: String, default: null },
    razorpaySignature: { type: String, default: null },
    deliveryAddress: { type: String, default: '' },
    contactPhone: { type: String, default: '' },
    inventoryDeducted: {
      // guards against double-deducting stock if webhook/verify fires twice
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

orderSchema.statics.ORDER_STATUSES = ORDER_STATUSES;

module.exports = mongoose.model('Order', orderSchema);
