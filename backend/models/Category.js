const mongoose = require('mongoose');

// All three levels of the tree share this collection, following the
// Carewell Mart Category Master workbook:
//   level 1 = Header Category  code CAT001, CAT002 … parentCode null
//   level 2 = Main Category    code SUB001, SUB002 … parentCode = its CATxxx
//   level 3 = Subcategory      code CHD001, CHD002 … parentCode = its SUBxxx
// (The code prefixes predate these names and are permanent.) A main category
// may have no subcategories; then products sit on it directly.
// Codes are permanent: products link to categories by code, never by name, so
// a category can be renamed without breaking its products. A category may be
// moved under another parent of the same level; the server then rewrites the
// path stored on its products.
const categorySchema = new mongoose.Schema({
    code: {
        type: String,
        required: [true, 'Category code is required'],
        unique: true,
        immutable: true,
        trim: true,
        match: [/^(CAT|SUB|CHD)\d{3,}$/, 'Code must look like CAT001, SUB001 or CHD001']
    },
    name: {
        type: String,
        required: [true, 'Category name is required'],
        trim: true
    },
    slug: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    level: {
        type: Number,
        enum: [1, 2, 3],
        required: true,
        immutable: true
    },
    parentCode: {
        type: String,
        default: null,
        index: true
    },
    // Small picture shown in category lists (header categories: the round icon).
    image: {
        type: String,
        default: ''
    },
    // Header categories only: the wide picture in the banner of the
    // Categories page. Falls back to image when empty.
    bannerImage: {
        type: String,
        default: ''
    },
    isVisible: {
        type: Boolean,
        default: true
    },
    // Position among its siblings; lower shows first.
    sortOrder: {
        type: Number,
        default: 100
    }
}, { timestamps: true });

// A name only has to be unique among its siblings.
categorySchema.index({ parentCode: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

// Code prefix for each level.
categorySchema.statics.PREFIX = { 1: 'CAT', 2: 'SUB', 3: 'CHD' };
categorySchema.statics.MAX_LEVEL = 3;
// What the admin calls each level.
categorySchema.statics.LEVEL_NAME = { 1: 'header category', 2: 'main category', 3: 'subcategory' };

categorySchema.statics.slugify = (text) => String(text)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const Category = mongoose.model('Category', categorySchema);

module.exports = Category;
