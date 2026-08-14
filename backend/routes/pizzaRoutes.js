const express = require('express');
const router = express.Router();
const pizzaController = require('../controllers/pizzaController');
const { protect, restrictTo } = require('../middleware/auth');

router.get('/builder-options', pizzaController.getBuilderOptions);
router.get('/', pizzaController.getPizzas);
router.get('/:id', pizzaController.getPizza);

// Admin-only catalog management
router.post('/', protect, restrictTo('admin'), pizzaController.createPizza);
router.put('/:id', protect, restrictTo('admin'), pizzaController.updatePizza);
router.delete('/:id', protect, restrictTo('admin'), pizzaController.deletePizza);

module.exports = router;
