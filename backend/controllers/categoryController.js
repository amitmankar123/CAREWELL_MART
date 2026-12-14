const Category = require('../models/Category');
const Product = require('../models/Product');

// Categories come back as a tree: each header category carries its main
// categories in `children`, and each main category its subcategories in
// `children`. Every level is sorted by sortOrder.
const byOrder = (a, b) => (a.sortOrder - b.sortOrder) || a.code.localeCompare(b.code);

const buildTree = (docs, { visibleOnly }) => {
    const kids = {};
    docs.forEach((c) => {
        if (visibleOnly && !c.isVisible) return;
        const key = c.parentCode || '';
        (kids[key] = kids[key] || []).push(c);
    });
    const grow = (parentCode, level) => (kids[parentCode] || [])
        .filter((c) => c.level === level)
        .sort(byOrder)
        .map((c) => ({ ...c, children: level < Category.MAX_LEVEL ? grow(c.code, level + 1) : [] }));
    return grow('', 1);
};

// Product fields that hold each level's code and name.
const PRODUCT_FIELDS = {
    1: { code: 'categoryCode', name: 'category' },
    2: { code: 'subCategoryCode', name: 'subCategory' },
    3: { code: 'childCategoryCode', name: 'childCategory' },
};

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });
const LEVEL_NAME = Category.LEVEL_NAME;
const plural = (n, word) => `${n} ${n === 1 ? word : word.endsWith('y') ? `${word.slice(0, -1)}ies` : `${word}s`}`;
const nextSortOrder = async (parentCode) => {
    const siblings = await Category.find({ parentCode }, 'sortOrder').lean();
    return siblings.reduce((m, s) => Math.max(m, s.sortOrder || 0), 0) + 1;
};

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

// The main category a category belongs to, at any level.
const mainCodeOf = async (category) => {
    if (category.level === 1) return category.code;
    if (category.level === 2) return category.parentCode;
    const sub = await Category.findOne({ code: category.parentCode }, 'parentCode').lean();
    return sub ? sub.parentCode : null;
};

// A product is shown only while every category on its path is visible: its
// header category, its main category and, when it has one, its subcategory.
const syncProductVisibility = async (mainCode) => {
    if (!mainCode) return;
    const main = await Category.findOne({ code: mainCode }).lean();
    if (!main) return;
    if (!main.isVisible) {
        await Product.updateMany({ categoryCode: mainCode }, { isVisible: false });
        return;
    }
    const subs = await Category.find({ parentCode: mainCode }, 'code isVisible').lean();
    const shownSubs = subs.filter((s) => s.isVisible).map((s) => s.code);
    const children = await Category.find({ parentCode: { $in: subs.map((s) => s.code) } }, 'code isVisible').lean();
    const hiddenChildren = children.filter((c) => !c.isVisible).map((c) => c.code);

    // A product with no child category has childCategoryCode null, which is never in hiddenChildren.
    await Product.updateMany(
        { categoryCode: mainCode, subCategoryCode: { $in: shownSubs }, childCategoryCode: { $nin: hiddenChildren } },
        { isVisible: true }
    );
    await Product.updateMany(
        { categoryCode: mainCode, $or: [{ subCategoryCode: { $nin: shownSubs } }, { childCategoryCode: { $in: hiddenChildren } }] },
        { isVisible: false }
    );
};

// Public: visible header categories with their visible main categories and subcategories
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

// Admin: totals per level and the number of products on every category, for
// the category screens.
exports.getCategorySummary = async (req, res, next) => {
    try {
        const countBy = (field) => Product.aggregate([
            { $match: { [field]: { $type: 'string', $ne: '' } } },
            { $group: { _id: `$${field}`, n: { $sum: 1 } } },
        ]);
        const [levels, ...groups] = await Promise.all([
            Category.aggregate([{ $group: { _id: '$level', n: { $sum: 1 } } }]),
            ...Object.values(PRODUCT_FIELDS).map((f) => countBy(f.code)),
        ]);
        const perLevel = Object.fromEntries(levels.map((l) => [l._id, l.n]));
        const products = {};
        groups.flat().forEach((g) => { products[g._id] = g.n; });
        res.status(200).json({
            status: 'success',
            data: {
                levels: { header: perLevel[1] || 0, main: perLevel[2] || 0, sub: perLevel[3] || 0 },
                total: (perLevel[1] || 0) + (perLevel[2] || 0) + (perLevel[3] || 0),
                products,
            },
        });
    } catch (err) {
        next(err);
    }
};

// Admin: create a header category (no parentCode), a main category (parentCode
// = CATxxx) or a subcategory (parentCode = SUBxxx). The client may send the
// level it means to create; it must agree with the parent.
exports.createCategory = async (req, res, next) => {
    try {
        const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
        if (!name) return fail(res, 400, 'Category name is required.');

        const parentCode = typeof req.body.parentCode === 'string' && req.body.parentCode.trim() ? req.body.parentCode.trim() : null;
        let parent = null;
        if (parentCode) {
            parent = await Category.findOne({ code: parentCode }).lean();
            if (!parent) return fail(res, 400, 'The parent category was not found.');
            if (parent.level >= Category.MAX_LEVEL) return fail(res, 400, `Subcategories are the last level; "${parent.name}" cannot have categories under it.`);
        }

        const level = parent ? parent.level + 1 : 1;
        const wanted = Number(req.body.level);
        if (wanted && wanted !== level) {
            return fail(res, 400, wanted === 1
                ? 'A header category has no parent.'
                : `A ${LEVEL_NAME[wanted]} must be placed under a ${LEVEL_NAME[wanted - 1]}.`);
        }
        const sortOrder = await nextSortOrder(parentCode);

        const category = await Category.create({
            code: await nextCode(Category.PREFIX[level]),
            name,
            slug: await uniqueSlug(name, parent?.slug),
            level,
            parentCode,
            image: typeof req.body.image === 'string' ? req.body.image : '',
            bannerImage: level === 1 && typeof req.body.bannerImage === 'string' ? req.body.bannerImage : '',
            isVisible: req.body.isVisible !== false,
            sortOrder,
        });
        res.status(201).json({ status: 'success', data: { category } });
    } catch (err) {
        if (duplicateNameError(err)) return fail(res, 400, 'A category with this name already exists here.');
        next(err);
    }
};

// Admin: edit name or image, or move under another parent of the level above
// (parentCode). Code and level never change.
exports.updateCategory = async (req, res, next) => {
    try {
        const category = await Category.findById(req.params.id);
        if (!category) return fail(res, 404, 'Category not found.');

        // Move
        const newParentCode = typeof req.body.parentCode === 'string' ? req.body.parentCode.trim() : '';
        const moving = category.level > 1 && newParentCode && newParentCode !== category.parentCode;
        let newParent = null;
        let oldMainCode = null;
        if (moving) {
            newParent = await Category.findOne({ code: newParentCode, level: category.level - 1 }).lean();
            if (!newParent) return fail(res, 400, `Choose a ${LEVEL_NAME[category.level - 1]} to move "${category.name}" under.`);
            oldMainCode = await mainCodeOf(category);
            category.parentCode = newParent.code;
            category.sortOrder = await nextSortOrder(newParent.code);
        }

        const renamed = typeof req.body.name === 'string' && req.body.name.trim() && req.body.name.trim() !== category.name;
        if (renamed) {
            category.name = req.body.name.trim();
            const parent = newParent || (category.parentCode ? await Category.findOne({ code: category.parentCode }).lean() : null);
            category.slug = await uniqueSlug(category.name, parent?.slug, category._id);
        }
        if (typeof req.body.image === 'string') category.image = req.body.image;
        if (category.level === 1 && typeof req.body.bannerImage === 'string') category.bannerImage = req.body.bannerImage;
        await category.save();

        // Products keep a copy of the names for display and search.
        if (renamed) {
            const f = PRODUCT_FIELDS[category.level];
            await Product.updateMany({ [f.code]: category.code }, { $set: { [f.name]: category.name } });
        }

        // A moved category takes its products along: rewrite the levels above it.
        if (moving) {
            const set = {};
            let header = newParent;
            if (category.level === 3) {
                header = await Category.findOne({ code: newParent.parentCode, level: 1 }).lean();
                set.subCategoryCode = newParent.code;
                set.subCategory = newParent.name;
            }
            if (header) {
                set.categoryCode = header.code;
                set.category = header.name;
            }
            await Product.updateMany({ [PRODUCT_FIELDS[category.level].code]: category.code }, { $set: set });
            await syncProductVisibility(oldMainCode);
            const newMainCode = header ? header.code : null;
            if (newMainCode !== oldMainCode) await syncProductVisibility(newMainCode);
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

        if (category.level < Category.MAX_LEVEL) {
            const kids = await Category.countDocuments({ parentCode: category.code });
            if (kids) return fail(res, 409, `"${category.name}" still has ${plural(kids, LEVEL_NAME[category.level + 1])}. Delete or move them first, or hide the category instead.`);
        }
        const linked = await Product.countDocuments({ [PRODUCT_FIELDS[category.level].code]: category.code });
        if (linked) return fail(res, 409, `"${category.name}" has ${linked} product${linked === 1 ? '' : 's'}. Move them to another category first, or hide the category instead.`);

        await category.deleteOne();
        res.status(204).json({ status: 'success', data: null });
    } catch (err) {
        next(err);
    }
};

// Admin: show or hide. Products follow: a product is visible only while every
// category on its path is visible.
exports.toggleVisibility = async (req, res, next) => {
    try {
        const isVisible = req.body.isVisible === true;
        const category = await Category.findByIdAndUpdate(req.params.id, { isVisible }, { new: true, runValidators: true });
        if (!category) return fail(res, 404, 'Category not found.');

        await syncProductVisibility(await mainCodeOf(category));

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
