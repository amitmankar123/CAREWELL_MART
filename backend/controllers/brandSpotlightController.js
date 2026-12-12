const mongoose = require('mongoose');
const BrandSpotlight = require('../models/BrandSpotlight');
const Product = require('../models/Product');

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });
const byOrder = { sortOrder: 1, createdAt: 1 };
const LIMITS = { brand: 40, headline: 30, subtitle: 40 };

const isUrl = (v) => /^https?:\/\/[^\s]+$/i.test(v);

// A product customers can open.
const isShowable = (p) => Boolean(p) && p.isVisible !== false && (!p.status || p.status === 'active');

// Copies the editable fields from the request; returns an error message or null.
const applyBody = async (card, body) => {
    // The product the card opens. Picking one also brings its brand and photo
    // when those are left empty.
    let product = null;
    if (body.product !== undefined) {
        const id = String(body.product ?? '');
        if (!mongoose.isValidObjectId(id)) return 'Choose the product the card opens.';
        product = await Product.findById(id, 'brand image').lean();
        if (!product) return 'The chosen product no longer exists.';
        card.product = product._id;
        card.link = '';
        if (!String(body.brand ?? '').trim() && product.brand) body.brand = product.brand;
        if (!String(body.image ?? '').trim() && product.image) body.image = product.image;
    }
    if (!card.product) return 'Choose the product the card opens.';

    for (const key of ['brand', 'headline', 'subtitle']) {
        if (body[key] === undefined) continue;
        card[key] = String(body[key] ?? '').trim();
        if (card[key].length > LIMITS[key]) return `Keep the ${key} under ${LIMITS[key]} characters.`;
    }
    if (!card.brand) return 'Enter the brand.';

    if (body.image !== undefined) card.image = String(body.image ?? '').trim();
    if (!card.image) return 'Add a picture for the card.';
    if (!isUrl(card.image)) return 'The picture must be an uploaded image.';

    if (body.showAdTag !== undefined) card.showAdTag = body.showAdTag === true;
    if (body.isActive !== undefined) card.isActive = body.isActive === true;
    return null;
};

// Public: the cards showing now, in order. A card whose product is hidden,
// inactive or deleted is left out, so it never opens a missing page.
exports.getPublicCards = async (req, res, next) => {
    try {
        const all = await BrandSpotlight.find({ isActive: true }, 'product brand image headline subtitle link showAdTag')
            .populate('product', 'isVisible status')
            .sort(byOrder)
            .lean();
        const cards = all
            .filter((c) => (c.product ? isShowable(c.product) : true))
            .map((c) => ({ ...c, product: c.product ? String(c.product._id) : null }));
        res.status(200).json({ status: 'success', data: { cards } });
    } catch (err) {
        next(err);
    }
};

// Admin: every card, with the name and state of its product
exports.getAdminCards = async (req, res, next) => {
    try {
        const cards = await BrandSpotlight.find().populate('product', 'name price image isVisible status').sort(byOrder).lean();
        res.status(200).json({ status: 'success', data: { cards } });
    } catch (err) {
        next(err);
    }
};

exports.createCard = async (req, res, next) => {
    try {
        const card = new BrandSpotlight();
        const error = await applyBody(card, req.body || {});
        if (error) return fail(res, 400, error);
        const last = await BrandSpotlight.findOne({}, 'sortOrder').sort({ sortOrder: -1 }).lean();
        card.sortOrder = (last?.sortOrder || 0) + 1;
        await card.save();
        res.status(201).json({ status: 'success', data: { card } });
    } catch (err) {
        next(err);
    }
};

exports.updateCard = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Card not found.');
        const card = await BrandSpotlight.findById(req.params.id);
        if (!card) return fail(res, 404, 'Card not found.');
        const error = await applyBody(card, req.body || {});
        if (error) return fail(res, 400, error);
        await card.save();
        res.status(200).json({ status: 'success', data: { card } });
    } catch (err) {
        next(err);
    }
};

exports.deleteCard = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 404, 'Card not found.');
        const card = await BrandSpotlight.findByIdAndDelete(req.params.id);
        if (!card) return fail(res, 404, 'Card not found.');
        res.status(204).json({ status: 'success', data: null });
    } catch (err) {
        next(err);
    }
};

// Admin: { ids: [...] } in the new order
exports.reorderCards = async (req, res, next) => {
    try {
        const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id) => mongoose.isValidObjectId(id)) : null;
        if (!ids || !ids.length) return fail(res, 400, 'ids must be a non-empty array.');
        await BrandSpotlight.bulkWrite(ids.map((id, i) => ({
            updateOne: { filter: { _id: id }, update: { $set: { sortOrder: i + 1 } } }
        })));
        res.status(200).json({ status: 'success' });
    } catch (err) {
        next(err);
    }
};
