const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Order = require('../models/Order');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const SessionLog = require('../models/SessionLog');

router.get('/my-sessions', protect, async (req, res, next) => {
    try {
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const sessions = await SessionLog.find({ 
            user: req.user._id,
            createdAt: { $gte: thirtyDaysAgo }
        }).sort('-createdAt').lean();
        
        res.status(200).json({ status: 'success', data: { sessions } });
    } catch (err) {
        next(err);
    }
});

router.get('/', protect, restrictTo('admin', 'super-admin'), async (req, res, next) => {
    try {
        const users = await User.find({ role: 'customer' }).sort('-joinedDate').lean();
        res.status(200).json({ status: 'success', data: { users } });
    } catch (err) {
        next(err);
    }
});

router.get('/:id', protect, restrictTo('admin', 'super-admin'), async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id).lean();
        if (!user) return res.status(404).json({ status: 'fail', message: 'User not found' });
        const orders = await Order.find({ user: user._id }).sort('-createdAt').lean();
        res.status(200).json({ status: 'success', data: { user, orders } });
    } catch (err) {
        next(err);
    }
});

router.delete('/delete-me', protect, async (req, res, next) => {
    try {
        if (req.user.role !== 'customer') {
            return res.status(403).json({
                status: 'fail',
                message: 'Only customer accounts can be deleted from this endpoint.'
            });
        }

        await SessionLog.deleteMany({ user: req.user._id });
        await User.findByIdAndDelete(req.user._id);

        res.status(200).json({ status: 'success', message: 'Account deleted successfully.' });
    } catch (err) {
        next(err);
    }
});

router.delete('/:id', protect, restrictTo('admin', 'super-admin'), async (req, res, next) => {
    try {
        await User.findByIdAndDelete(req.params.id);
        res.status(204).json({ status: 'success', data: null });
    } catch (err) {
        next(err);
    }
});

router.patch('/update-me', protect, async (req, res, next) => {
    try {
        // Only fields the client actually sent are updated, so one sheet can't wipe another's data.
        const allowed = ['name', 'email', 'phone', 'address', 'landmark', 'pincode', 'city', 'district', 'state'];
        const updates = {};
        for (const key of allowed) {
            if (req.body[key] !== undefined) updates[key] = req.body[key];
        }
        if (req.body.bankDetails && typeof req.body.bankDetails === 'object') {
            const { accountName, bankName, accountNumber, ifscCode } = req.body.bankDetails;
            updates.bankDetails = { accountName, bankName, accountNumber, ifscCode };
        }
        const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
        res.status(200).json({ status: 'success', data: { user } });
    } catch (err) {
        next(err);
    }
});

router.patch('/update-password', protect, async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const user = await User.findById(req.user._id).select('+password');

        if (!user || !(await user.correctPassword(currentPassword, user.password))) {
            return res.status(401).json({ status: 'fail', message: 'Current password incorrect' });
        }

        user.password = newPassword;
        await user.save(); // pre-save hook will hash it

        res.status(200).json({ status: 'success', message: 'Password updated' });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
