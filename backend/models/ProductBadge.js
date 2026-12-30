const mongoose = require('mongoose');

const BADGE_ICONS = [
    'refresh',
    'cod',
    'truck',
    'award',
    'package',
    'shield',
    'lock',
    'check',
    'clock',
    'star',
    'tag',
    'zap'
];

const BADGE_DYNAMIC_TYPES = ['none', 'return_window', 'cod'];

const productBadgeSchema = new mongoose.Schema({
    // Only set on the initial default badges so seeding is safe across restarts.
    slug: {
        type: String,
        trim: true,
        unique: true,
        sparse: true
    },
    label: {
        type: String,
        required: [true, 'Badge label is required'],
        trim: true,
        maxlength: [40, 'Keep the label under 40 characters']
    },
    title: {
        type: String,
        trim: true,
        default: '',
        maxlength: [60, 'Keep the popup title under 60 characters']
    },
    description: {
        type: String,
        trim: true,
        default: '',
        maxlength: [400, 'Keep the description under 400 characters']
    },
    icon: {
        type: String,
        enum: BADGE_ICONS,
        default: 'check'
    },
    // Optional uploaded icon image URL (Cloudinary). Shown instead of `icon` when set.
    iconImage: {
        type: String,
        trim: true,
        default: ''
    },
    // 'return_window' substitutes {days} from product.returnWindowDays (and shows
    // "Returns not available" when 0/empty). 'cod' hides itself when COD is off globally.
    dynamicType: {
        type: String,
        enum: BADGE_DYNAMIC_TYPES,
        default: 'none'
    },
    // Pre-selected when adding a new product, and shown on older products whose
    // badges have never been explicitly saved.
    isDefault: {
        type: Boolean,
        default: false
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

productBadgeSchema.statics.BADGE_ICONS = BADGE_ICONS;
productBadgeSchema.statics.BADGE_DYNAMIC_TYPES = BADGE_DYNAMIC_TYPES;

module.exports = mongoose.model('ProductBadge', productBadgeSchema);
