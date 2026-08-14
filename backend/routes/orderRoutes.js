const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { protect, restrictTo } = require('../middleware/auth');

// User routes
router.post('/create-payment', protect, orderController.createPaymentOrder);
router.post('/verify-payment', protect, orderController.verifyPayment);
router.post('/payment-failed', protect, orderController.markPaymentFailed);
router.get('/my-orders', protect, orderController.getMyOrders);

// Admin routes
router.get('/', protect, restrictTo('admin'), orderController.getAllOrders);
router.patch('/:id/status', protect, restrictTo('admin'), orderController.updateOrderStatus);

// Shared (owner or admin) — kept after specific routes to avoid path collision
router.get('/:id', protect, orderController.getOrder);

module.exports = router;
