const mongoose = require('mongoose');

// One notification an admin sent from Marketing Tools → Push Notifications.
const pushCampaignSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    image: { type: String, default: '' },
    link: { type: String, default: '' },
    audience: { type: String, enum: ['all', 'selected', 'me'], required: true },
    // Who received it in their bell (customers chosen, or every customer at send time).
    recipients: { type: Number, default: 0 },
    // Devices FCM accepted / rejected.
    delivered: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    // Of the failed: devices with an outdated registration, cleared so they re-register.
    expired: { type: Number, default: 0 },
    // Why push was skipped or failed, if it was (the bell copy is saved regardless).
    pushError: { type: String, default: '' },
    sentBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    withdrawn: { type: Boolean, default: false },
}, { timestamps: true });

pushCampaignSchema.index({ createdAt: -1 });

module.exports = mongoose.model('PushCampaign', pushCampaignSchema);
