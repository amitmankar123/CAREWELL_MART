const mongoose = require('mongoose');
const ProductBadge = require('../models/ProductBadge');
const Product = require('../models/Product');
const Settings = require('../models/Settings');

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });
const byOrder = { sortOrder: 1, createdAt: 1 };
const LIMITS = { label: 40, title: 60, description: 400 };
const ICONS = new Set(ProductBadge.BADGE_ICONS);
const DYNAMIC_TYPES = new Set(ProductBadge.BADGE_DYNAMIC_TYPES);
const isHttpUrl = (v) => /^https?:\/\/[^\s]+$/i.test(v);

const DEFAULT_BADGES = [
    {
        slug: 'return-exchange',
        label: '{days} days Return & Exchange',
        title: 'Return & Exchange',
        description: 'If the product arrives damaged, faulty or different from what you ordered, return or exchange it from My orders within {days} days of delivery.',
        icon: 'refresh',
        dynamicType: 'return_window',
        isDefault: true,
        isActive: true,
        sortOrder: 10
    },
    {
        slug: 'pay-on-delivery',
        label: 'Pay on Delivery',
        title: 'Pay on Delivery',
        description: 'Pay in cash or by UPI when your order arrives at your door.',
        icon: 'cod',
        dynamicType: 'cod',
        isDefault: true,
        isActive: true,
        sortOrder: 20
    },
    {
        slug: 'free-delivery',
        label: 'Free Delivery',
        title: 'Free Delivery',
        description: 'Delivery is free on this product. Most orders arrive within {estDeliveryDays}, and you can follow every step from My orders.',
        icon: 'truck',
        dynamicType: 'none',
        isDefault: true,
        isActive: true,
        sortOrder: 30
    },
    {
        slug: 'top-brand',
        label: 'Top Brand',
        title: 'Top Brand',
        description: 'A trusted, top-rated brand known for consistent quality and customer satisfaction.',
        icon: 'award',
        dynamicType: 'none',
        isDefault: false,
        isActive: true,
        sortOrder: 40
    },
    {
        slug: 'carewell-delivered',
        label: 'CareWell Delivered',
        title: 'CareWell Delivered',
        description: 'Quality-checked, packed and delivered reliably by Carewell Mart with live order tracking.',
        icon: 'package',
        dynamicType: 'none',
        isDefault: true,
        isActive: true,
        sortOrder: 50
    },
    {
        slug: 'secure-transaction',
        label: 'Secure Transaction',
        title: 'Secure Transaction',
        description: 'Your payment and personal information are protected with encrypted, verified checkout.',
        icon: 'lock',
        dynamicType: 'none',
        isDefault: false,
        isActive: true,
        sortOrder: 60
    },
    {
        slug: 'genuine-product',
        label: 'Genuine Product',
        title: 'Genuine Product',
        description: 'Every product is sourced from the brand or its authorised distributors, and checked before it is packed.',
        icon: 'shield',
        dynamicType: 'none',
        isDefault: true,
        isActive: true,
        sortOrder: 70
    }
];

let seedPromise = null;
const ensureDefaultBadges = () => {
    if (!seedPromise) {
        seedPromise = (async () => {
            const settings = await Settings.findOne({ type: 'global' }).lean();
            if (settings?.productBadgesSeeded) return;
            const existingCount = await ProductBadge.countDocuments();
            if (existingCount === 0) {
                try {
                    await ProductBadge.insertMany(DEFAULT_BADGES, { ordered: false });
                } catch (err) {
                    // Ignore duplicate-key races if another process seeded simultaneously.
                    const onlyDuplicates = err?.code === 11000 || (Array.isArray(err?.writeErrors) && err.writeErrors.every((e) => e.code === 11000));
                    if (!onlyDuplicates) throw err;
                }
            }
            await Settings.findOneAndUpdate(
                { type: 'global' },
                { $set: { productBadgesSeeded: true } },
                { upsert: true }
            );
        })().catch((err) => {
            seedPromise = null;
            throw err;
        });
    }
    return seedPromise;
};

const applyBody = (badge, body) => {
    for (const key of ['label', 'title', 'description']) {
        if (body[key] === undefined) continue;
        badge[key] = String(body[key] ?? '').trim();
        if (badge[key].length > LIMITS[key]) return `Keep the ${key} under ${LIMITS[key]} characters.`;
    }
    if (!badge.label) return 'Enter a badge label.';

    if (body.icon !== undefined) {
        const icon = String(body.icon ?? '').trim();
        if (!ICONS.has(icon)) return 'Choose a valid badge icon.';
        badge.icon = icon;
    }

    if (body.iconImage !== undefined) {
        const iconImage = String(body.iconImage ?? '').trim();
        if (iconImage && !isHttpUrl(iconImage)) return 'Icon image must be an uploaded image URL.';
        badge.iconImage = iconImage;
    }

    if (body.dynamicType !== undefined) {
        const dynamicType = String(body.dynamicType ?? '').trim();
        if (!DYNAMIC_TYPES.has(dynamicType)) return 'Choose a valid badge rule.';
        badge.dynamicType = dynamicType;
    }

    if (body.isDefault !== undefined) badge.isDefault = body.isDefault === true;
    if (body.isActive !== undefined) badge.isActive = body.isActive === true;
    if (body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))) {
        badge.sortOrder = Math.max(0, Math.round(Number(body.sortOrder)));
    }
    return null;
};

// Public: active badges only, in display order
exports.getPublicBadges = async (req, res, next) => {
    try {
        await ensureDefaultBadges();
        const badges = await ProductBadge.find({ isActive: true }).sort(byOrder).lean();
        res.status(200).json({ status: 'success', data: { badges } });
    } catch (err) {
        next(err);
    }
};

// Admin: every badge (active and hidden), in display order
exports.getAdminBadges = async (req, res, next) => {
    try {
        await ensureDefaultBadges();
        const badges = await ProductBadge.find().sort(byOrder).lean();
        res.status(200).json({ status: 'success', data: { badges } });
    } catch (err) {
        next(err);
    }
};

exports.createBadge = async (req, res, next) => {
    try {
        await ensureDefaultBadges();
        const badge = new ProductBadge();
        const error = applyBody(badge, req.body || {});
        if (error) return fail(res, 400, error);
        if (req.body?.sortOrder === undefined) {
            const last = await ProductBadge.findOne({}, 'sortOrder').sort({ sortOrder: -1 }).lean();
            badge.sortOrder = (last?.sortOrder || 0) + 10;
        }
        await badge.save();
        res.status(201).json({ status: 'success', data: { badge } });
    } catch (err) {
        next(err);
    }
};

exports.updateBadge = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Badge not found.');
        const badge = await ProductBadge.findById(req.params.id);
        if (!badge) return fail(res, 404, 'Badge not found.');
        const error = applyBody(badge, req.body || {});
        if (error) return fail(res, 400, error);
        await badge.save();
        res.status(200).json({ status: 'success', data: { badge } });
    } catch (err) {
        next(err);
    }
};

exports.deleteBadge = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Badge not found.');
        const badge = await ProductBadge.findByIdAndDelete(req.params.id);
        if (!badge) return fail(res, 404, 'Badge not found.');
        await Product.updateMany({ badges: badge._id }, { $pull: { badges: badge._id } });
        res.status(204).json({ status: 'success', data: null });
    } catch (err) {
        next(err);
    }
};

// Admin: { ids: [...] } in the new display order
exports.reorderBadges = async (req, res, next) => {
    try {
        const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id) => mongoose.isValidObjectId(id)) : null;
        if (!ids || !ids.length) return fail(res, 400, 'ids must be a non-empty array.');
        await ProductBadge.bulkWrite(ids.map((id, i) => ({
            updateOne: { filter: { _id: id }, update: { $set: { sortOrder: (i + 1) * 10 } } }
        })));
        res.status(200).json({ status: 'success' });
    } catch (err) {
        next(err);
    }
};
