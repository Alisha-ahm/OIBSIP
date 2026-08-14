const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['base', 'sauce', 'cheese', 'vegetable'],
      required: [true, 'Inventory type is required'],
    },
    name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
    },
    price: {
      // extra price added to a pizza when this ingredient is chosen
      type: Number,
      required: true,
      min: [0, 'Price cannot be negative'],
      default: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: [0, 'Quantity cannot be negative'],
      default: 0,
    },
    threshold: {
      type: Number,
      required: true,
      min: [0, 'Threshold cannot be negative'],
      default: 20,
    },
    unit: {
      type: String,
      default: 'units',
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    lastLowStockAlertAt: {
      // used to avoid spamming low-stock emails on every cron run
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

inventorySchema.virtual('status').get(function () {
  if (this.quantity <= 0) return 'OUT OF STOCK';
  if (this.quantity < this.threshold) return 'LOW STOCK';
  return 'IN STOCK';
});

inventorySchema.set('toJSON', { virtuals: true });
inventorySchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Inventory', inventorySchema);
