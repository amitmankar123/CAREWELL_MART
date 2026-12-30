const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const ProductBadge = require('../models/ProductBadge');
const { normalizeVariantFields, usesVariants, VARIANT_FIELDS } = require('../utils/variants');

// Sets a product's category path from its codes. The admin picks a header
// category and a main category (subCategoryCode) and, when that main category
// has subcategories, optionally one of them (childCategoryCode); the names are copied from the category tree so a
// client can never store a name that disagrees with the code. Returns an error
// message, or null when the body is fine.
const applyCategoryPath = async (body, { required }) => {
    delete body.category;
    delete body.subCategory;
    delete body.childCategory;
    const subCode = typeof body.subCategoryCode === 'string' ? body.subCategoryCode.trim() : '';
    const mainCode = typeof body.categoryCode === 'string' ? body.categoryCode.trim() : '';
    const childCode = typeof body.childCategoryCode === 'string' ? body.childCategoryCode.trim() : '';
    if (!subCode && !mainCode) {
        delete body.categoryCode;
        delete body.subCategoryCode;
        delete body.childCategoryCode;
        return required ? 'Choose a header category and a main category.' : null;
    }
    if (!subCode) return 'Choose a main category.';

    const sub = await Category.findOne({ code: subCode, level: 2 }).lean();
    if (!sub) return 'The chosen main category no longer exists.';
    if (mainCode && mainCode !== sub.parentCode) return `${sub.name} does not belong to the chosen header category.`;
    const main = await Category.findOne({ code: sub.parentCode, level: 1 }).lean();
    if (!main) return 'The header category of this main category no longer exists.';

    let child = null;
    if (childCode) {
        child = await Category.findOne({ code: childCode, level: 3 }).lean();
        if (!child) return 'The chosen subcategory no longer exists.';
        if (child.parentCode !== sub.code) return `${child.name} does not belong to ${sub.name}.`;
    }

    body.categoryCode = main.code;
    body.subCategoryCode = sub.code;
    body.childCategoryCode = child ? child.code : null;
    body.category = main.name;
    body.subCategory = sub.name;
    body.childCategory = child ? child.name : '';
    // A product added to a hidden category stays hidden with it.
    if (!main.isVisible || !sub.isVisible || (child && !child.isVisible)) body.isVisible = false;
    return null;
};

// Public: Get all products with filters
exports.getAllProducts = async (req, res, next) => {
    try {
        const { minPrice, maxPrice, sort, flashSale } = req.query;
        // Express parses ?category[$ne]=x into an object, which Mongoose would read as a
        // query operator. Anything that lands in the filter has to be a plain string.
        const str = (v) => (typeof v === 'string' ? v : '');
        // category / subCategory / childCategory accept a code (CAT001, SUB001, CHD001) or a name.
        const category = str(req.query.category);
        const subCategory = str(req.query.subCategory);
        const childCategory = str(req.query.childCategory);
        const search = str(req.query.search);

        let query = { status: 'active', isVisible: true };

        if (category && category !== 'all') {
            if (/^CAT\d+$/.test(category)) query.categoryCode = category;
            else query.category = category;
        }
        if (subCategory) {
            if (/^SUB\d+$/.test(subCategory)) query.subCategoryCode = subCategory;
            else query.subCategory = subCategory;
        }
        if (childCategory) {
            if (/^CHD\d+$/.test(childCategory)) query.childCategoryCode = childCategory;
            else query.childCategory = childCategory;
        }
        if (flashSale === 'true') query.flashSale = true;
        if (search) query.$text = { $search: search };
        if (minPrice || maxPrice) {
            query.price = {};
            if (minPrice) query.price.$gte = Number(minPrice);
            if (maxPrice) query.price.$lte = Number(maxPrice);
        }

        let productsQuery = Product.find(query);

        // Sorting
        if (sort === 'Price: Low to High') productsQuery = productsQuery.sort('price');
        else if (sort === 'Price: High to Low') productsQuery = productsQuery.sort('-price');
        else if (sort === 'Top Rated') productsQuery = productsQuery.sort('-rating');
        else productsQuery = productsQuery.sort('-createdAt'); // Default: New Arrivals

        const products = await productsQuery.lean();

        res.status(200).json({ status: 'success', count: products.length, data: { products } });
    } catch (err) {
        next(err);
    }
};

// Public: Get single product
exports.getProduct = async (req, res, next) => {
    try {
        // Same rule as the listing: drafts and archived products are not on sale.
        const product = await Product.findOne({ _id: req.params.id, isVisible: true, status: 'active' }).lean();
        if (!product) return res.status(404).json({ status: 'error', message: 'Product not found or hidden.' });
        res.status(200).json({ status: 'success', data: { product } });
    } catch (err) {
        next(err);
    }
};

// Admin: Get all products
exports.getAdminProducts = async (req, res, next) => {
    try {
        const products = await Product.find().sort('-createdAt').lean();
        res.status(200).json({ status: 'success', count: products.length, data: { products } });
    } catch (err) {
        next(err);
    }
};

// Admin: Get one product, hidden or not. The edit form loads from here so it
// always starts from the current database values, not a copy cached in the tab.
exports.getAdminProduct = async (req, res, next) => {
    try {
        const product = await Product.findById(req.params.id).lean();
        if (!product) return res.status(404).json({ status: 'error', message: 'Product not found.' });
        res.status(200).json({ status: 'success', data: { product } });
    } catch (err) {
        next(err);
    }
};

const MAX_GALLERY_IMAGES = 9;

// Selected product badges: undefined leaves them untouched; [] explicitly hides all.
// Any deleted badge IDs are filtered out so saving never fails due to a stale form.
const cleanBadges = async (body) => {
    if (!body || body.badges === undefined) return null;
    if (body.badges === null) {
        delete body.badges;
        return null;
    }
    if (!Array.isArray(body.badges)) return 'badges must be a list of badge IDs.';
    const seen = new Set();
    const ids = [];
    for (const raw of body.badges) {
        const id = typeof raw === 'object' && raw?._id ? String(raw._id) : String(raw ?? '').trim();
        if (!id) continue;
        if (!mongoose.isValidObjectId(id)) return 'One of the selected badges is invalid.';
        if (!seen.has(id)) {
            seen.add(id);
            ids.push(id);
        }
    }
    if (ids.length === 0) {
        body.badges = [];
        return null;
    }
    const existing = await ProductBadge.find({ _id: { $in: ids } }, '_id').lean();
    const valid = new Set(existing.map((b) => String(b._id)));
    body.badges = ids.filter((id) => valid.has(id));
    return null;
};

// Extra photos: trimmed strings only, no blanks, no repeats, never the main image.
const cleanGallery = (body, mainImage) => {
    if (!body || body.gallery === undefined) return null;
    if (!Array.isArray(body.gallery)) return 'gallery must be a list of image URLs.';
    const main = String(mainImage || body.image || '').trim();
    const seen = new Set();
    body.gallery = body.gallery
        .filter((u) => typeof u === 'string')
        .map((u) => u.trim())
        .filter((u) => u && u !== main && !seen.has(u) && seen.add(u));
    if (body.gallery.length > MAX_GALLERY_IMAGES) {
        return `A product can have at most ${MAX_GALLERY_IMAGES} extra photos besides the main photo.`;
    }
    return null;
};

// Checks sizes, packs, colours and variant prices. On an update only the
// option fields that were sent are given, so they are merged over the stored
// product first: the rules need the whole set (e.g. new sizes need prices for
// every pack). Returns an error message, or null.
const applyVariantFields = async (body, productId) => {
    const sent = VARIANT_FIELDS.filter((f) => body[f] !== undefined);
    if (productId && sent.length === 0) {
        // A variant product's price, MRP and stock come from its variants, so a
        // quick edit of just these (e.g. the Inventory page) can't be applied.
        if (['price', 'oldPrice', 'stock'].some((f) => body[f] !== undefined)) {
            const stored = await Product.findById(productId).select(VARIANT_FIELDS.join(' ')).lean();
            if (stored && usesVariants(stored)) {
                return 'This product has packs or colours: change its price and stock per option in Products → Edit.';
            }
        }
        return null;
    }
    const stored = productId ? await Product.findById(productId).select(VARIANT_FIELDS.join(' ')).lean() : null;
    if (productId && !stored) return null; // the update reports the 404
    const merged = {};
    for (const f of VARIANT_FIELDS) merged[f] = body[f] !== undefined ? body[f] : stored?.[f];
    const error = normalizeVariantFields(merged);
    if (error) return error;
    Object.assign(body, {
        sizes: merged.sizes,
        packs: merged.packs,
        hasColors: merged.hasColors,
        colors: merged.colors,
        variants: merged.variants
    });
    if (merged.variants.length > 0) {
        // Worked out from the variants; whatever the form sent is replaced.
        body.sizePrices = [];
        body.price = merged.price;
        body.oldPrice = merged.oldPrice ?? null;
        body.stock = merged.stock;
    }
    return null;
};

// Admin: Create product
exports.createProduct = async (req, res, next) => {
    try {
        const pathError = await applyCategoryPath(req.body, { required: true });
        if (pathError) return res.status(400).json({ status: 'error', message: pathError });
        const galleryError = cleanGallery(req.body);
        if (galleryError) return res.status(400).json({ status: 'error', message: galleryError });
        const badgeError = await cleanBadges(req.body);
        if (badgeError) return res.status(400).json({ status: 'error', message: badgeError });
        const variantError = await applyVariantFields(req.body, null);
        if (variantError) return res.status(400).json({ status: 'error', message: variantError });
        const newProduct = await Product.create(req.body);
        console.log('Product created successfully:', newProduct._id);
        res.status(201).json({ status: 'success', data: { product: newProduct } });
    } catch (err) {
        console.error('Error creating product:', err);
        console.error('Error details:', err.message);
        console.error('Validation errors:', err.errors);
        next(err);
    }
};

// Admin: Update product
exports.updateProduct = async (req, res, next) => {
    try {
        const pathError = await applyCategoryPath(req.body, { required: false });
        if (pathError) return res.status(400).json({ status: 'error', message: pathError });
        if (req.body.gallery !== undefined) {
            // Compare against the main image being saved, or the stored one if it isn't changing.
            const mainImage = req.body.image || (await Product.findById(req.params.id).select('image').lean())?.image;
            const galleryError = cleanGallery(req.body, mainImage);
            if (galleryError) return res.status(400).json({ status: 'error', message: galleryError });
        }
        const badgeError = await cleanBadges(req.body);
        if (badgeError) return res.status(400).json({ status: 'error', message: badgeError });
        const variantError = await applyVariantFields(req.body, req.params.id);
        if (variantError) return res.status(400).json({ status: 'error', message: variantError });
        const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
        if (!product) return res.status(404).json({ status: 'error', message: 'Product not found.' });

        // NOTIFICATION: Admin - Low Stock Alert
        if (product.stock < 10) {
            const notificationService = require('../utils/notificationService');
            notificationService.sendToAdmin({
                title: 'Low Stock Warning! ⚠️',
                body: `${product.name} is running low on stock. Only ${product.stock} units left!`,
                data: { type: 'low_stock', id: product._id.toString() }
            });
        }

        res.status(200).json({ status: 'success', data: { product } });
    } catch (err) {
        next(err);
    }
};

// Admin: Delete product
exports.deleteProduct = async (req, res, next) => {
    try {
        const product = await Product.findByIdAndDelete(req.params.id);
        if (!product) return res.status(404).json({ status: 'error', message: 'Product not found.' });
        res.status(204).json({ status: 'success', data: null });
    } catch (err) {
        next(err);
    }
};
