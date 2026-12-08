const mongoose = require('mongoose');
const OfferSection = require('../models/OfferSection');
const Product = require('../models/Product');

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });
const byOrder = { sortOrder: 1, createdAt: 1 };

// Keeps only real, existing product ids, once each, in the order given.
const cleanProducts = async (list) => {
    if (!Array.isArray(list)) return null;
    const ids = [...new Set(list.map(String))].filter((id) => mongoose.isValidObjectId(id));
    const found = new Set((await Product.find({ _id: { $in: ids } }, '_id').lean()).map((p) => String(p._id)));
    return ids.filter((id) => found.has(id));
};

const toDate = (v) => {
    if (v === null || v === '' || v === undefined) return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? undefined : d;
};

// Copies the editable fields from the request; returns an error message or null.
const applyBody = async (section, body) => {
    if (body.title !== undefined) section.title = String(body.title).trim();
    if (!section.title) return 'Give the section a title.';
    if (section.title.length > 60) return 'Keep the title under 60 characters.';
    if (body.placement !== undefined) {
        if (!OfferSection.PLACEMENTS.includes(body.placement)) return 'Choose where the section is shown.';
        section.placement = body.placement;
    }
    if (body.isActive !== undefined) section.isActive = body.isActive === true;
    if (body.showTimer !== undefined) section.showTimer = body.showTimer === true;
    for (const key of ['startsAt', 'endsAt']) {
        if (body[key] === undefined) continue;
        const d = toDate(body[key]);
        if (d === undefined) return 'One of the dates is not valid.';
        section[key] = d;
    }
    if (section.startsAt && section.endsAt && section.endsAt <= section.startsAt) return 'The end date must be after the start date.';
    if (body.products !== undefined) {
        const products = await cleanProducts(body.products);
        if (!products) return 'products must be a list.';
        section.products = products;
    }
    return null;
};

// Public: sections showing now, with product ids in order. The storefront
// already has the visible products, so it maps the ids itself; hidden or
// deleted products simply drop out there.
exports.getPublicSections = async (req, res, next) => {
    try {
        const now = new Date();
        const filter = {
            isActive: true,
            $and: [
                { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
                { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
            ],
        };
        if (['home', 'offers'].includes(req.query.placement)) filter.placement = { $in: [req.query.placement, 'both'] };
        const sections = await OfferSection.find(filter, 'title placement products showTimer sortOrder').sort(byOrder).lean();
        res.status(200).json({ status: 'success', data: { sections } });
    } catch (err) {
        next(err);
    }
};

// Admin: every section
exports.getAdminSections = async (req, res, next) => {
    try {
        const sections = await OfferSection.find().sort(byOrder).lean();
        res.status(200).json({ status: 'success', data: { sections } });
    } catch (err) {
        next(err);
    }
};

exports.createSection = async (req, res, next) => {
    try {
        const section = new OfferSection();
        const error = await applyBody(section, req.body || {});
        if (error) return fail(res, 400, error);
        const last = await OfferSection.findOne({}, 'sortOrder').sort({ sortOrder: -1 }).lean();
        section.sortOrder = (last?.sortOrder || 0) + 1;
        await section.save();
        res.status(201).json({ status: 'success', data: { section } });
    } catch (err) {
        next(err);
    }
};

exports.updateSection = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Section not found.');
        const section = await OfferSection.findById(req.params.id);
        if (!section) return fail(res, 404, 'Section not found.');
        const error = await applyBody(section, req.body || {});
        if (error) return fail(res, 400, error);
        await section.save();
        res.status(200).json({ status: 'success', data: { section } });
    } catch (err) {
        next(err);
    }
};

exports.deleteSection = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Section not found.');
        const section = await OfferSection.findByIdAndDelete(req.params.id);
        if (!section) return fail(res, 404, 'Section not found.');
        res.status(204).json({ status: 'success', data: null });
    } catch (err) {
        next(err);
    }
};

// Admin: { ids: [...] } in the new order
exports.reorderSections = async (req, res, next) => {
    try {
        const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id) => mongoose.isValidObjectId(id)) : null;
        if (!ids || !ids.length) return fail(res, 400, 'ids must be a non-empty array.');
        await OfferSection.bulkWrite(ids.map((id, i) => ({
            updateOne: { filter: { _id: id }, update: { $set: { sortOrder: i + 1 } } }
        })));
        res.status(200).json({ status: 'success' });
    } catch (err) {
        next(err);
    }
};
