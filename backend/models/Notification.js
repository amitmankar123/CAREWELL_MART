const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    title: {
        type: String,
        required: true
    },
    body: {
        type: String,
        required: true
    },
    type: {
        type: String,
        enum: ['order_status', 'rma_status', 'promo', 'system', 'test'],
        default: 'system'
    },
    data: {
        type: Object,
        default: {}
    },
    // Optional picture and tap target (set by admin push campaigns).
    image: { type: String, default: '' },
    link: { type: String, default: '' },
    // The admin campaign this came from, so it can be withdrawn from every bell at once.
    campaign: { type: mongoose.Schema.Types.ObjectId, ref: 'PushCampaign' },
    read: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

// Index for performance
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ campaign: 1 }, { sparse: true });

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = Notification;
