const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const authMiddleware = require('../middleware/authMiddleware');

// Customer routes
router.post('/', orderController.createOrder);
router.get('/track/:orderNumber', orderController.getOrderByNumber);

// Admin routes
router.get('/', authMiddleware, orderController.getAllOrders);
router.get('/:id', authMiddleware, orderController.getOrderById);
router.put('/:id', authMiddleware, orderController.updateOrderFull);
router.patch('/:id/status', authMiddleware, orderController.updateOrderStatus);
router.patch('/:id/payment-status', authMiddleware, orderController.updatePaymentStatus);

module.exports = router;
