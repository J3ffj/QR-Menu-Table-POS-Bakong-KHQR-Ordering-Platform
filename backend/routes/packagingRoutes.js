const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const authMiddleware = require('../middleware/authMiddleware');

router.put('/:id', authMiddleware, productController.updatePackaging);
router.delete('/:id', authMiddleware, productController.deletePackaging);

module.exports = router;
