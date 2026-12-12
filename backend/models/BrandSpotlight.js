const mongoose = require('mongoose');

// One card of the "Brands in Spotlight" row on the Home page, managed from
// Admin → Marketing Tools → Brands in Spotlight: a picture, the brand, a bold
// headline ("Just ₹599") and a short line under it ("Sale price contd.").
// Tapping the card opens its product.
const brandSpotlightSchema = new mongoose.Schema({
    product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        default: null
    },
    brand: {
        type: String,
        required: [true, 'Brand is required'],
        trim: true,
        maxlength: [40, 'Keep the brand under 40 characters']
    },
    image: {
        type: String,
        required: [true, 'A picture is required'],
        trim: true
    },
    headline: {
        type: String,
        trim: true,
        default: '',
        maxlength: [30, 'Keep the headline under 30 characters']
    },
    subtitle: {
        type: String,
        trim: true,
        default: '',
        maxlength: [40, 'Keep the subtitle under 40 characters']
    },
    // Older cards made before cards had a product: where the card opens (a
    // store path or a web address; empty = the brand's products). Not set on
    // new cards.
    link: {
        type: String,
        trim: true,
        default: ''
    },
    showAdTag: {
        type: Boolean,
        default: true
    },
    isActive: {
        type: Boolean,
        default: true
    },
    sortOrder: {
        type: Number,
        default: 100
    }
}, { timestamps: true });

module.exports = mongoose.model('BrandSpotlight', brandSpotlightSchema);
