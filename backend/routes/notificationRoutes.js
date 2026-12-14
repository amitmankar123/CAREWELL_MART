const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/my-notifications', notificationController.getMyNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch('/:id/read', notificationController.markAsRead);

// Admin: Marketing Tools → Push Notifications
const adminOnly = restrictTo('admin', 'super-admin');
router.get('/admin/campaigns', adminOnly, notificationController.getCampaigns);
router.post('/admin/campaigns', adminOnly, notificationController.sendCampaign);
router.delete('/admin/campaigns/:id', adminOnly, notificationController.withdrawCampaign);

module.exports = router;
