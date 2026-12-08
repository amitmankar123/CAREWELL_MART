const Category = require('../models/Category');
const Product = require('../models/Product');

// Categories come back as a tree: each main category carries its subcategories
// in `children`, both levels sorted by sortOrder.
const byOrder = (a, b) => (a.sortOrder - b.sortOrder) || a.code.localeCompare(b.code);

const buildTree = (docs, { visibleOnly }) => {
    const mains = docs.filter((c) => c.level === 1 && (!visibleOnly || c.isVisible)).sort(byOrder);
    return mains.map((main) => ({
        ...main,
        children: docs
            .filter((c) => c.level === 2 && c.parentCode === main.code && (!visibleOnly || c.isVisible))
            .sort(byOrder),
    }));
};

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });

// Codes are never typed by the admin: the next free number for the level.
const nextCode = async (prefix) => {
    const codes = await Category.find({ code: new RegExp(`^${prefix}\\d+$`) }, 'code').lean();
    const max = codes.reduce((m, c) => Math.max(m, Number(c.code.slice(3))), 0);
    return `${prefix}${String(max + 1).padStart(3, '0')}`;
};

// A slug from the name; a subcategory whose slug is taken gets its parent's
// slug in front, then a number.
const uniqueSlug = async (name, parentSlug, exceptId) => {
    const base = Category.slugify(name) || 'category';
    const stem = parentSlug ? `${parentSlug}-${base}` : base;
    const free = async (slug) => !(await Category.exists({ slug, ...(exceptId ? { _id: { $ne: exceptId } } : {}) }));
    if (await free(base)) return base;
    if (stem !== base && await free(stem)) return stem;
    for (let i = 2; i < 100; i++) if (await free(`${stem}-${i}`)) return `${stem}-${i}`;
    return `${stem}-${Date.now()}`;
};

const duplicateNameError = (err) => err && err.code === 11000;

// A product is shown only while its main category and subcategory are both visible.
const syncProductVisibility = async (mainCode) => {
    const main = await Category.findOne({ code: mainCode }).lean();
    if (!main) return;
    const subs = await Category.find({ parentCode: mainCode }, 'code isVisible').lean();
    const shownSubs = subs.filter((s) => s.isVisible).map((s) => s.code);
    if (!main.isVisible) {
        await Product.updateMany({ categoryCode: mainCode }, { isVisible: false });
        return;
    }
    await Product.updateMany({ categoryCode: mainCode, subCategoryCode: { $in: shownSubs } }, { isVisible: true });
    await Product.updateMany({ categoryCode: mainCode, subCategoryCode: { $nin: shownSubs } }, { isVisible: false });
};

// Public: visible main categories with their visible subcategories
exports.getAllCategories = async (req, res, next) => {
    try {
        const docs = await Category.find().lean();
        res.status(200).json({ status: 'success', data: { categories: buildTree(docs, { visibleOnly: true }) } });
    } catch (err) {
        next(err);
    }
};

// Admin: the whole tree, hidden entries included
exports.getAdminCategories = async (req, res, next) => {
    try {
        const docs = await Category.find().lean();
        res.status(200).json({ status: 'success', data: { categories: buildTree(docs, { visibleOnly: false }) } });
    } catch (err) {
        next(err);
    }
};

// Admin: create a main category (no parentCode) or a subcategory (parentCode = CATxxx)
exports.createCategory = async (req, res, next) => {
    try {
        const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
        if (!name) return fail(res, 400, 'Category name is required.');

        const parentCode = req.body.parentCode || null;
        let parent = null;
        if (parentCode) {
            parent = await Category.findOne({ code: parentCode, level: 1 }).lean();
            if (!parent) return fail(res, 400, 'The parent main category was not found.');
        }

        const level = parent ? 2 : 1;
        const siblings = await Category.find({ parentCode }, 'sortOrder').lean();
        const sortOrder = siblings.reduce((m, s) => Math.max(m, s.sortOrder || 0), 0) + 1;

        const category = await Category.create({
            code: await nextCode(level === 1 ? 'CAT' : 'SUB'),
            name,
            slug: await uniqueSlug(name, parent?.slug),
            level,
            parentCode,
            image: typeof req.body.image === 'string' ? req.body.image : '',
            isVisible: req.body.isVisible !== false,
            sortOrder,
        });
        res.status(201).json({ status: 'success', data: { category } });
    } catch (err) {
        if (duplicateNameError(err)) return fail(res, 400, 'A category with this name already exists here.');
        next(err);
    }
};

// Admin: edit name or image. Code, level and parent never change.
exports.updateCategory = async (req, res, next) => {
    try {
        const category = await Category.findById(req.params.id);
        if (!category) return fail(res, 404, 'Category not found.');

        const renamed = typeof req.body.name === 'string' && req.body.name.trim() && req.body.name.trim() !== category.name;
        if (renamed) {
            category.name = req.body.name.trim();
            const parent = category.parentCode ? await Category.findOne({ code: category.parentCode }).lean() : null;
            category.slug = await uniqueSlug(category.name, parent?.slug, category._id);
        }
        if (typeof req.body.image === 'string') category.image = req.body.image;
        await category.save();

        // Products keep a copy of the names for display and search.
        if (renamed) {
            const field = category.level === 1 ? { categoryCode: category.code } : { subCategoryCode: category.code };
            const set = category.level === 1 ? { category: category.name } : { subCategory: category.name };
            await Product.updateMany(field, { $set: set });
        }

        res.status(200).json({ status: 'success', data: { category } });
    } catch (err) {
        if (duplicateNameError(err)) return fail(res, 400, 'A category with this name already exists here.');
        next(err);
    }
};

// Admin: delete, only when nothing depends on it. Hiding is the usual way out.
exports.deleteCategory = async (req, res, next) => {
    try {
        const category = await Category.findById(req.params.id);
        if (!category) return fail(res, 404, 'Category not found.');

        if (category.level === 1) {
            const subs = await Category.countDocuments({ parentCode: category.code });
            if (subs) return fail(res, 409, `"${category.name}" still has ${subs} subcategor${subs === 1 ? 'y' : 'ies'}. Delete or move them first, or hide the category instead.`);
        }
        const linked = await Product.countDocuments(category.level === 1 ? { categoryCode: category.code } : { subCategoryCode: category.code });
        if (linked) return fail(res, 409, `"${category.name}" has ${linked} product${linked === 1 ? '' : 's'}. Move them to another category first, or hide the category instead.`);

        await category.deleteOne();
        res.status(204).json({ status: 'success', data: null });
    } catch (err) {
        next(err);
    }
};

// Admin: show or hide. Products follow: a product is visible only while both
// its main category and its subcategory are visible.
exports.toggleVisibility = async (req, res, next) => {
    try {
        const isVisible = req.body.isVisible === true;
        const category = await Category.findByIdAndUpdate(req.params.id, { isVisible }, { new: true, runValidators: true });
        if (!category) return fail(res, 404, 'Category not found.');

        await syncProductVisibility(category.level === 1 ? category.code : category.parentCode);

        res.status(200).json({ status: 'success', data: { category } });
    } catch (err) {
        next(err);
    }
};

// Admin: new order for one set of siblings: { codes: ['CAT003', 'CAT001', …] }
exports.reorderCategories = async (req, res, next) => {
    try {
        const codes = Array.isArray(req.body?.codes) ? req.body.codes.filter((c) => typeof c === 'string') : null;
        if (!codes || !codes.length) return fail(res, 400, 'codes must be a non-empty array.');

        const docs = await Category.find({ code: { $in: codes } }, 'parentCode').lean();
        const parents = new Set(docs.map((d) => d.parentCode || ''));
        if (docs.length !== codes.length || parents.size !== 1) return fail(res, 400, 'Reorder one level at a time: all codes must share the same parent.');
        const siblings = await Category.countDocuments({ parentCode: docs[0].parentCode || null });
        if (siblings !== codes.length) return fail(res, 400, 'Send every category of this level in its new order.');

        await Category.bulkWrite(codes.map((code, i) => ({
            updateOne: { filter: { code }, update: { $set: { sortOrder: i + 1 } } }
        })));
        res.status(200).json({ status: 'success' });
    } catch (err) {
        next(err);
    }
};
