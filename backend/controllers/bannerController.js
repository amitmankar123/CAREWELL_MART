const Banner = require('../models/Banner');

exports.getAllBanners = async (req, res, next) => {
    try {
        const banners = await Banner.find({ status: 'Live' }).sort({ sortOrder: 1, createdAt: 1 }).lean();
        res.status(200).json({ status: 'success', data: { banners } });
    } catch (err) {
        next(err);
    }
};

exports.adminGetAllBanners = async (req, res, next) => {
    try {
        const banners = await Banner.find().sort({ sortOrder: 1, createdAt: 1 }).lean();
        res.status(200).json({ status: 'success', data: { banners } });
    } catch (err) {
        next(err);
    }
};

exports.createBanner = async (req, res, next) => {
    try {
        const data = { ...req.body };
        // New banners go to the end of their placement unless a position is given.
        if (data.sortOrder === undefined) {
            const last = await Banner.findOne({ type: data.type || 'Main Slider' }).sort({ sortOrder: -1 }).select('sortOrder').lean();
            data.sortOrder = (last?.sortOrder || 0) + 1;
        }
        const banner = await Banner.create(data);
        res.status(201).json({ status: 'success', data: { banner } });
    } catch (err) {
        next(err);
    }
};

exports.updateBanner = async (req, res, next) => {
    try {
        const banner = await Banner.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
        if (!banner) return res.status(404).json({ status: 'error', message: 'Banner not found.' });
        res.status(200).json({ status: 'success', data: { banner } });
    } catch (err) {
        next(err);
    }
};

// Saves the display order of one placement: body.ids lists banner ids first to last.
exports.reorderBanners = async (req, res, next) => {
    try {
        const ids = Array.isArray(req.body?.ids) ? req.body.ids : null;
        if (!ids || !ids.length) return res.status(400).json({ status: 'error', message: 'ids must be a non-empty array.' });
        await Banner.bulkWrite(ids.map((id, i) => ({
            updateOne: { filter: { _id: id }, update: { $set: { sortOrder: i + 1 } } }
        })));
        res.status(200).json({ status: 'success' });
    } catch (err) {
        next(err);
    }
};

exports.deleteBanner = async (req, res, next) => {
    try {
        const banner = await Banner.findByIdAndDelete(req.params.id);
        if (!banner) return res.status(404).json({ status: 'error', message: 'Banner not found.' });
        res.status(204).json({ status: 'success', data: null });
    } catch (err) {
        next(err);
    }
};
