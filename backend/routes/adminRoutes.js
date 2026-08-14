const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, restrictTo } = require('../middleware/auth');

router.use(protect, restrictTo('admin'));

router.get('/dashboard-stats', adminController.getDashboardStats);
router.post('/create-admin', adminController.createAdmin);

module.exports = router;
