
const express = require('express');

const router = express.Router();

const authController = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

// Dang ky
router.post('/register', authController.register);

// Dang nhap
router.post('/login', authController.login);

// Thong tin tai khoan dang dang nhap
router.get('/me', protect, authController.getMe);

module.exports = router;
