const express = require('express');
const router = express.Router();
const productBadgeController = require('../controllers/productBadgeController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.get('/', productBadgeController.getPublicBadges);

// Admin Only
router.use(protect, restrictTo('admin', 'super-admin'));
router.get('/all', productBadgeController.getAdminBadges);
router.post('/', productBadgeController.createBadge);
router.patch('/reorder', productBadgeController.reorderBadges);
router.patch('/:id', productBadgeController.updateBadge);
router.delete('/:id', productBadgeController.deleteBadge);

module.exports = router;
