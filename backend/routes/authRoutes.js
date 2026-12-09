const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

router.post('/login', authController.login);
router.get('/me', authMiddleware, authController.getProfile);
router.put('/profile', authMiddleware, authController.updateProfile);

// User Management Routes (Protected)
router.get('/users', authMiddleware, authController.getAllUsers);
router.post('/users', authMiddleware, authController.createUser);
router.put('/users/:id', authMiddleware, authController.updateUser);
router.put('/users/:id/password', authMiddleware, authController.updateUserPassword);
router.delete('/users/:id', authMiddleware, authController.deleteUser);

module.exports = router;
