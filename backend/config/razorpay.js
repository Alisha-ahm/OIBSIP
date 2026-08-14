const Razorpay = require('razorpay');

// Razorpay instance configured with TEST MODE keys from environment variables.
// NEVER hardcode keys here. Keys must come from process.env (see .env.example).
const razorpayInstance = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

module.exports = razorpayInstance;
