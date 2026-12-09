const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');

// Customer & polling routes
router.post('/verify/:orderNumber', paymentController.verifyOrderPayment);
router.post('/regenerate-khqr/:orderNumber', paymentController.regenerateKHQR);

module.exports = router;
