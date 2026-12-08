const mongoose = require('mongoose');

// A hand-picked list of products shown as one row on the storefront, managed
// from Admin → Marketing Tools → Offer Sections. "Deals of the Day" is one.
const PLACEMENTS = ['home', 'offers', 'both'];

const offerSectionSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Section title is required'],
        trim: true,
        maxlength: [60, 'Keep the title under 60 characters']
    },
    // home = a row on the Home page; offers = the Offers page; both = on both
    placement: {
        type: String,
        enum: PLACEMENTS,
        default: 'home'
    },
    // In display order.
    products: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product'
    }],
    isActive: {
        type: Boolean,
        default: true
    },
    // Countdown to midnight next to the title.
    showTimer: {
        type: Boolean,
        default: false
    },
    // Optional window; outside it the section is not shown.
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    sortOrder: {
        type: Number,
        default: 100
    }
}, { timestamps: true });

offerSectionSchema.statics.PLACEMENTS = PLACEMENTS;

module.exports = mongoose.model('OfferSection', offerSectionSchema);
