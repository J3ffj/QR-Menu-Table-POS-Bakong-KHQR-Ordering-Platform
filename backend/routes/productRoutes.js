const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const authMiddleware = require('../middleware/authMiddleware');
const { uploadProductImage } = require('../middleware/uploadMiddleware');

// Product routes
router.get('/', productController.getAllProducts);
router.get('/:id', productController.getProductById);
router.post('/', authMiddleware, uploadProductImage.single('image'), productController.createProduct);
router.put('/:id', authMiddleware, uploadProductImage.single('image'), productController.updateProduct);
router.delete('/:id', authMiddleware, productController.deleteProduct);
router.patch('/:id/toggle-availability', authMiddleware, productController.toggleAvailability);

// Drink Packaging routes
router.get('/:id/packaging', productController.getPackagingsByProductId);
router.post('/:id/packaging', authMiddleware, productController.addPackaging);

module.exports = router;
