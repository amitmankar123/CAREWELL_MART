const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Banner title is required'],
        trim: true
    },
    type: {
        type: String,
        enum: ['Main Slider', 'Mid-Section', 'Category Banner', 'Trending', 'Offers', 'AppPromo'],
        default: 'Main Slider'
    },
    image: {
        type: String,
        required: [
            function() { return this.type !== 'AppPromo'; },
            'Asset URL is required'
        ]
    },
    isVideo: {
        type: Boolean,
        default: false
    },
    res: {
        type: String,
        default: '1920x800'
    },
    status: {
        type: String,
        enum: ['Live', 'Draft', 'Archived'],
        default: 'Live'
    },
    subtitle: String,
    description: String,
    btnText: {
        type: String,
        default: 'SHOP NOW'
    },
    price: String,
    link: String,
    // Where a home promo strip ("Mid-Section") banner sits on the home page:
    // 'after-categories' (below Shop by Category), 'after-section:<offerSectionId>'
    // (below that offer section) or 'after-all-products' (bottom of the page).
    homeSlot: {
        type: String,
        trim: true,
        maxlength: 80,
        default: 'after-categories'
    },
    // Position within its placement (type); lower shows first.
    sortOrder: {
        type: Number,
        default: 0
    }
}, { timestamps: true });

const Banner = mongoose.model('Banner', bannerSchema);

module.exports = Banner;
