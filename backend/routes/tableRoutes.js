const express = require('express');
const router = express.Router();
const tableController = require('../controllers/tableController');
const authMiddleware = require('../middleware/authMiddleware');

// Public route for customers and admins to fetch tables
router.get('/', tableController.getAllTables);
router.get('/:id/qr', tableController.getTableQR);

// Admin-only management routes
router.post('/', authMiddleware, tableController.createTable);
router.put('/:id', authMiddleware, tableController.updateTable);
router.delete('/:id', authMiddleware, tableController.deleteTable);

module.exports = router;
