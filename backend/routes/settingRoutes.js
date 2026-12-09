const express = require('express');
const router = express.Router();
const settingController = require('../controllers/settingController');
const authMiddleware = require('../middleware/authMiddleware');
const { uploadSettingImage } = require('../middleware/uploadMiddleware');

// Public settings (branding, name, contact)
router.get('/', settingController.getSettings);

// Table QR generation
router.get('/qr-code', settingController.generateMenuQRCode);

// Bakong KHQR static stand generation
router.get('/bakong-khqr', settingController.getBakongKHQR);

// Admin updates
router.put('/', authMiddleware, uploadSettingImage.single('logo'), settingController.updateSettings);

// Convert entire menu & shop currency (Admin)
router.post('/convert-currency', authMiddleware, settingController.convertShopCurrency);

module.exports = router;
