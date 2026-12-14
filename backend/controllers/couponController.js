const Coupon = require('../models/Coupon');
const { isCouponExpired, DAY_MS } = require('../utils/couponExpiry');

exports.getAllCoupons = async (req, res, next) => {
    try {
        const coupons = await Coupon.find().sort('-createdAt');
        res.status(200).json({ status: 'success', data: { coupons } });
    } catch (err) { next(err); }
};

exports.getPublicCoupons = async (req, res, next) => {
    try {
        // Coupons last until the end of their expiry day (IST), so look back a day
        // in the query and apply the exact rule afterwards.
        const candidates = await Coupon.find({
            isActive: true,
            expiryDate: { $gte: new Date(Date.now() - DAY_MS) }
        })
            .select('code discountType discountValue expiryDate usageLimit usedCount')
            .sort('expiryDate')
            .lean();
        const coupons = candidates
            .filter((c) => !isCouponExpired(c) && !(c.usageLimit && c.usedCount >= c.usageLimit))
            .map(({ usageLimit, usedCount, ...c }) => c);

        res.status(200).json({ status: 'success', data: { coupons } });
    } catch (err) { next(err); }
};

exports.createCoupon = async (req, res, next) => {
    try {
        const newCoupon = await Coupon.create(req.body);

        // NOTIFICATION: Broadcast to all users about the new coupon
        try {
            const notificationService = require('../utils/notificationService');
            notificationService.broadcast({
                title: 'New Offer Unlocked! 🎁',
                body: `Use code ${newCoupon.code} to get extra benefits on your next purchase. Limited time offer!`,
                data: { type: 'new_coupon', code: newCoupon.code, discount: String(newCoupon.discount) }
            });
        } catch (notifErr) {
            console.error("Failed to broadcast coupon notification:", notifErr);
        }

        res.status(201).json({ status: 'success', data: { coupon: newCoupon } });
    } catch (err) { next(err); }
};

exports.updateCoupon = async (req, res, next) => {
    try {
        const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
        res.status(200).json({ status: 'success', data: { coupon } });
    } catch (err) { next(err); }
};

exports.deleteCoupon = async (req, res, next) => {
    try {
        await Coupon.findByIdAndDelete(req.params.id);
        res.status(204).json({ status: 'success', data: null });
    } catch (err) { next(err); }
};

exports.validateCoupon = async (req, res, next) => {
    try {
        const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
        if (!code) return res.status(400).json({ status: 'error', message: 'Please enter a coupon code.' });
        const coupon = await Coupon.findOne({ code, isActive: true });
        if (!coupon || isCouponExpired(coupon)) {
            return res.status(400).json({ status: 'error', message: 'Invalid or expired coupon' });
        }

        // Check for redemption cap
        if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
            return res.status(400).json({ status: 'error', message: 'This promo code has reached its maximum usage limit.' });
        }

        res.status(200).json({ status: 'success', data: { coupon } });
    } catch (err) { next(err); }
};
