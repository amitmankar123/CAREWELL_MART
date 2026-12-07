const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const {
    otpRequestLimiter,
    otpVerifyLimiter,
    adminLoginLimiter,
    registerLimiter
} = require('../middleware/rateLimiters');

router.post('/send-otp', otpRequestLimiter, authController.sendOtp);
router.post('/verify-otp', otpVerifyLimiter, authController.verifyOtp);
router.post('/register', registerLimiter, authController.register);
router.post('/admin-login', adminLoginLimiter, authController.adminLogin);
router.get('/me', protect, authController.getMe);
router.post('/save-fcm-token', protect, authController.saveFcmToken);

module.exports = router;
