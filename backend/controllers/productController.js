const Product = require('../models/Product');
const Category = require('../models/Category');

// Sets a product's category path from its codes. The admin picks a subcategory
// (and its main category); the names are copied from the category tree so a
// client can never store a name that disagrees with the code. Returns an error
// message, or null when the body is fine.
const applyCategoryPath = async (body, { required }) => {
    delete body.category;
    delete body.subCategory;
    const subCode = typeof body.subCategoryCode === 'string' ? body.subCategoryCode.trim() : '';
    const mainCode = typeof body.categoryCode === 'string' ? body.categoryCode.trim() : '';
    if (!subCode && !mainCode) {
        delete body.categoryCode;
        delete body.subCategoryCode;
        return required ? 'Choose a main category and a subcategory.' : null;
    }
    if (!subCode) return 'Choose a subcategory.';

    const sub = await Category.findOne({ code: subCode, level: 2 }).lean();
    if (!sub) return 'The chosen subcategory no longer exists.';
    if (mainCode && mainCode !== sub.parentCode) return `${sub.name} does not belong to the chosen main category.`;
    const main = await Category.findOne({ code: sub.parentCode, level: 1 }).lean();
    if (!main) return 'The main category of this subcategory no longer exists.';

    body.categoryCode = main.code;
    body.subCategoryCode = sub.code;
    body.category = main.name;
    body.subCategory = sub.name;
    // A product added to a hidden category stays hidden with it.
    if (!main.isVisible || !sub.isVisible) body.isVisible = false;
    return null;
};

// Public: Get all products with filters
exports.getAllProducts = async (req, res, next) => {
    try {
        const { minPrice, maxPrice, sort, flashSale } = req.query;
        // Express parses ?category[$ne]=x into an object, which Mongoose would read as a
        // query operator. Anything that lands in the filter has to be a plain string.
        const str = (v) => (typeof v === 'string' ? v : '');
        // category / subCategory accept a code (CAT001, SUB001) or a name.
        const category = str(req.query.category);
        const subCategory = str(req.query.subCategory);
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
        const product = await Product.findOne({ _id: req.params.id, isVisible: true }).lean();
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

// Admin: Create product
exports.createProduct = async (req, res, next) => {
    try {
        const pathError = await applyCategoryPath(req.body, { required: true });
        if (pathError) return res.status(400).json({ status: 'error', message: pathError });
        const galleryError = cleanGallery(req.body);
        if (galleryError) return res.status(400).json({ status: 'error', message: galleryError });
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
