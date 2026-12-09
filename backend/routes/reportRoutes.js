const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/dashboard', authMiddleware, reportController.getDashboardOverview);
router.get('/daily', authMiddleware, reportController.getReports);
router.get('/daily/:date/orders', authMiddleware, reportController.getDailyOrders);
router.post('/generate', authMiddleware, reportController.triggerReportGeneration);

module.exports = router;
