const mongoose = require('mongoose');

// Catalog pizzas shown on the user dashboard. Clicking "Customize" opens the
// pizza builder pre-filled with this pizza's suggested base as a starting point.
const pizzaSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Pizza name is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Pizza description is required'],
      trim: true,
    },
    image: {
      type: String,
      required: [true, 'Pizza image is required'],
    },
    basePrice: {
      type: Number,
      required: [true, 'Base price is required'],
      min: [0, 'Price cannot be negative'],
    },
    category: {
      type: String,
      enum: ['Veg', 'Non-Veg'],
      default: 'Veg',
    },
    suggestedBase: {
      type: String,
      default: 'Classic',
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Pizza', pizzaSchema);
