const mongoose = require('mongoose');

const MAX_GALLERY_IMAGES = 9;

const productSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Product must have a name'],
        trim: true,
        text: true // For full-text search
    },
    brand: {
        type: String,
        trim: true,
        index: true
    },
    price: {
        type: Number,
        required: [true, 'Product must have a price'],
        min: [0, 'Price cannot be negative']
    },
    // Legacy fields from the old round-down pricing hook. Nothing reads them;
    // kept so existing documents still validate.
    basePrice: Number,
    normalizedPrice: Number,
    shippingCharge: {
        type: Number,
        default: 0 // delivery is included in the price
    },
    finalPrice: Number,
    // MRP, shown crossed out when it is higher than the selling price. The
    // "% off" is always worked out from oldPrice and price on the storefront.
    oldPrice: {
        type: Number,
        min: [0, 'MRP cannot be negative']
    },
    discount: String, // legacy label such as "30% OFF"; no longer read by the storefront
    rating: {
        type: Number,
        default: 4.5,
        min: 1,
        max: 5
    },
    reviews: {
        type: Number,
        default: 0
    },
    image: {
        type: String,
        required: [true, 'Product must have an image path']
    },
    // Extra photos shown after the main image on the product page (max 9).
    gallery: {
        type: [String],
        default: [],
        validate: {
            validator: (v) => !v || v.length <= MAX_GALLERY_IMAGES,
            message: `A product can have at most ${MAX_GALLERY_IMAGES} extra photos.`
        }
    },
    // The product's one primary path in the category tree, by permanent code.
    categoryCode: {
        type: String,
        required: [true, 'Product must belong to a main category'],
        index: true
    },
    subCategoryCode: {
        type: String,
        required: [true, 'Product must belong to a subcategory'],
        index: true
    },
    // Optional third level: set only when the subcategory has child categories
    // and the admin picked one.
    childCategoryCode: {
        type: String,
        default: null,
        index: true
    },
    // Display names of the codes above. The server fills these from the
    // codes and rewrites them when a category is renamed; never set them directly.
    category: {
        type: String,
        required: [true, 'Product must belong to a category'],
        index: true
    },
    subCategory: {
        type: String,
        index: true
    },
    childCategory: {
        type: String,
        default: ''
    },
    description: {
        type: String,
        trim: true
    },
    stock: {
        type: Number,
        default: 100
    },
    fastDelivery: {
        type: Boolean,
        default: false
    },
    cashback: {
        type: Boolean,
        default: false
    },
    flashSale: {
        type: Boolean,
        default: false
    },
    hasTimer: {
        type: Boolean,
        default: false
    },
    status: {
        type: String,
        enum: ['active', 'draft', 'archived'],
        default: 'active'
    },
    isVisible: {
        type: Boolean,
        default: true
    },
    about: [String],
    skinType: {
        type: String,
        enum: ['Dry', 'Oily', 'Combination', 'Sensitive', 'All'],
        default: 'All'
    },
    skinConcern: {
        type: String,
        enum: ['Acne', 'Pigmentation', 'Anti-Aging', 'Glow', 'All'],
        default: 'All'
    },
    // Days after delivery the customer may return this product.
    // Empty (null) or 0 means the product cannot be returned.
    returnWindowDays: {
        type: Number,
        default: null,
        min: [0, 'Return window cannot be negative'],
        max: [365, 'Return window cannot be more than 365 days'],
        validate: {
            validator: (v) => v === null || v === undefined || Number.isInteger(v),
            message: 'Return window must be a whole number of days'
        }
    },
    // ProductBadge IDs chosen by the admin for this product. Undefined on older
    // products means "use default badges"; an explicit [] hides all badges.
    badges: {
        type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ProductBadge' }],
        default: undefined
    },
    sizes: [String],
    // Optional price per size. A size listed in `sizes` with no entry here
    // sells at the product's main `price`.
    sizePrices: [{
        _id: false,
        size: { type: String, required: true, trim: true },
        price: { type: Number, required: true, min: [0, 'Size price cannot be negative'] }
    }],
    // Variants (see backend/utils/variants.js). A product with packs, or with the
    // colour option on, sells every Size × Pack × Colour combination at its own
    // price, MRP and stock. Then `price`, `oldPrice` and `stock` above are worked
    // out from the variants (cheapest price, total stock) and sizePrices is unused.
    packs: [{
        _id: false,
        label: { type: String, required: true, trim: true }, // shown on the pack card, e.g. "20"
        count: { type: Number, required: true, min: [1, 'A pack holds at least 1 item'] }, // "Number of Items"
        images: { type: [String], default: [] } // shown when this pack is chosen
    }],
    // When on, the admin must add at least one colour and the buyer must pick one.
    hasColors: {
        type: Boolean,
        default: false
    },
    colors: {
        type: [String],
        default: []
    },
    variants: [{
        _id: false,
        size: { type: String, default: null },
        pack: { type: String, default: null }, // a pack label
        color: { type: String, default: null },
        price: { type: Number, required: true, min: [0, 'Price cannot be negative'] },
        oldPrice: { type: Number, default: null }, // MRP, crossed out when higher than price
        stock: { type: Number, default: 0, min: [0, 'Stock cannot be negative'] }
    }]
}, { timestamps: true });

// Create text index for optimized searching
productSchema.index({ name: 'text', brand: 'text', description: 'text', category: 'text' });

// The price is stored exactly as the admin typed it. (A pre-save hook used to
// round new products down to the nearest ₹100, so ₹1499 was saved as ₹1400,
// while edits were never rounded. It was removed on 2026-12-08.)

const Product = mongoose.model('Product', productSchema);

module.exports = Product;
