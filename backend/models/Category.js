const mongoose = require('mongoose');

// Main categories and subcategories share this collection, following the
// Carewell Mart Category Master workbook:
//   level 1 = Main Category   code CAT001, CAT002 … parentCode null
//   level 2 = Sub Category    code SUB001, SUB002 … parentCode = its CATxxx
// Codes are permanent: products link to categories by code, never by name, so
// a category can be renamed without breaking its products.
const categorySchema = new mongoose.Schema({
    code: {
        type: String,
        required: [true, 'Category code is required'],
        unique: true,
        immutable: true,
        trim: true,
        match: [/^(CAT|SUB)\d{3,}$/, 'Code must look like CAT001 or SUB001']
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
        enum: [1, 2],
        required: true,
        immutable: true
    },
    parentCode: {
        type: String,
        default: null,
        immutable: true,
        index: true
    },
    image: {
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

categorySchema.statics.slugify = (text) => String(text)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const Category = mongoose.model('Category', categorySchema);

module.exports = Category;
