const express = require('express');
const router = express.Router();
const offerSectionController = require('../controllers/offerSectionController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.get('/', offerSectionController.getPublicSections);

// Admin Only
router.use(protect, restrictTo('admin', 'super-admin'));
router.get('/all', offerSectionController.getAdminSections);
router.post('/', offerSectionController.createSection);
router.patch('/reorder', offerSectionController.reorderSections);
router.patch('/:id', offerSectionController.updateSection);
router.delete('/:id', offerSectionController.deleteSection);

module.exports = router;
