const express = require('express');
const router = express.Router();
const brandSpotlightController = require('../controllers/brandSpotlightController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.get('/', brandSpotlightController.getPublicCards);

// Admin Only
router.use(protect, restrictTo('admin', 'super-admin'));
router.get('/all', brandSpotlightController.getAdminCards);
router.post('/', brandSpotlightController.createCard);
router.patch('/reorder', brandSpotlightController.reorderCards);
router.patch('/:id', brandSpotlightController.updateCard);
router.delete('/:id', brandSpotlightController.deleteCard);

module.exports = router;
