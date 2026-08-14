const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventoryController');
const { protect, restrictTo } = require('../middleware/auth');

// All inventory routes are admin-only
router.use(protect, restrictTo('admin'));

router.get('/', inventoryController.getInventory);
router.post('/check-low-stock', inventoryController.triggerLowStockCheck);
router.get('/:id', inventoryController.getInventoryItem);
router.post('/', inventoryController.createInventoryItem);
router.put('/:id', inventoryController.updateInventoryItem);
router.delete('/:id', inventoryController.deleteInventoryItem);

module.exports = router;
