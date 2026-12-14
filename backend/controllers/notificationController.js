const Notification = require('../models/Notification');

// Customer: Get my notifications
exports.getMyNotifications = async (req, res, next) => {
    try {
        const notifications = await Notification.find({ user: req.user._id })
            .sort('-createdAt')
            .limit(50);

        res.status(200).json({
            status: 'success',
            data: { notifications }
        });
    } catch (err) {
        next(err);
    }
};

// Customer: Mark notification as read
exports.markAsRead = async (req, res, next) => {
    try {
        await Notification.findByIdAndUpdate(req.params.id, { read: true });
        res.status(200).json({ status: 'success' });
    } catch (err) {
        next(err);
    }
};

// Customer: Mark all as read
exports.markAllAsRead = async (req, res, next) => {
    try {
        await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
        res.status(200).json({ status: 'success' });
    } catch (err) {
        next(err);
    }
};

/* ------------------------------------------------------------------ */
/* Admin: push campaigns (Marketing Tools → Push Notifications)        */
/* ------------------------------------------------------------------ */

const mongoose = require('mongoose');
const User = require('../models/User');
const PushCampaign = require('../models/PushCampaign');
const notificationService = require('../utils/notificationService');

const TITLE_MAX = 80;
const BODY_MAX = 300;

// Admin: send a notification (optionally with an image) to all customers, chosen customers, or yourself.
exports.sendCampaign = async (req, res, next) => {
    try {
        const title = String(req.body.title || '').trim();
        const body = String(req.body.body || '').trim();
        const image = String(req.body.image || '').trim();
        const link = String(req.body.link || '').trim();
        const { audience } = req.body;

        if (!title) return res.status(400).json({ status: 'fail', message: 'Add a title.' });
        if (!body) return res.status(400).json({ status: 'fail', message: 'Add a message.' });
        if (title.length > TITLE_MAX) return res.status(400).json({ status: 'fail', message: `Title must be ${TITLE_MAX} characters or fewer.` });
        if (body.length > BODY_MAX) return res.status(400).json({ status: 'fail', message: `Message must be ${BODY_MAX} characters or fewer.` });
        if (image && !/^https:\/\//.test(image)) return res.status(400).json({ status: 'fail', message: 'The image must be an uploaded https link.' });
        if (link && !/^(\/(?!\/)|https:\/\/)/.test(link)) return res.status(400).json({ status: 'fail', message: 'The link must be a store page (starting with /) or an https:// address.' });
        if (!['all', 'selected', 'me'].includes(audience)) return res.status(400).json({ status: 'fail', message: 'Choose who receives it.' });

        let userIds;
        if (audience === 'me') {
            userIds = [req.user._id];
        } else if (audience === 'selected') {
            const ids = (Array.isArray(req.body.userIds) ? req.body.userIds : []).filter(id => mongoose.isValidObjectId(id));
            if (ids.length === 0) return res.status(400).json({ status: 'fail', message: 'Pick at least one customer.' });
            userIds = (await User.find({ _id: { $in: ids }, role: 'customer' }).select('_id').lean()).map(u => u._id);
            if (userIds.length === 0) return res.status(400).json({ status: 'fail', message: 'None of the chosen customers exist any more.' });
        } else {
            userIds = (await User.find({ role: 'customer' }).select('_id').lean()).map(u => u._id);
            if (userIds.length === 0) return res.status(400).json({ status: 'fail', message: 'There are no customers yet.' });
        }

        const campaign = await PushCampaign.create({
            title, body, image, link, audience,
            recipients: userIds.length,
            sentBy: req.user._id,
        });

        // In-app copy for every recipient's bell (customers without push still see it).
        await Notification.insertMany(userIds.map(user => ({
            user, title, body, image, link,
            type: 'promo',
            campaign: campaign._id,
            data: { link },
        })), { ordered: false });

        const push = await notificationService.sendCampaign(userIds, { title, body, image, link, campaignId: campaign._id });
        campaign.delivered = push.delivered;
        campaign.failed = push.failed;
        campaign.expired = push.expired || 0;
        const notes = [];
        if (push.error) notes.push(push.error);
        if (push.expired) notes.push(`${push.expired} device${push.expired === 1 ? ' had an outdated push registration (from the old setup) and was' : 's had outdated push registrations (from the old setup) and were'} cleared. They get push again after the customer next opens the store and allows notifications.`);
        if (push.tokens === 0) notes.push('None of the recipients have allowed push notifications on a device yet. Saved to their notification bells.');
        campaign.pushError = notes.join(' ');
        await campaign.save();

        res.status(201).json({ status: 'success', data: { campaign } });
    } catch (err) {
        next(err);
    }
};

// Admin: notifications sent so far, newest first.
exports.getCampaigns = async (req, res, next) => {
    try {
        const campaigns = await PushCampaign.find().sort('-createdAt').limit(100).populate('sentBy', 'name').lean();
        res.status(200).json({ status: 'success', data: { campaigns } });
    } catch (err) {
        next(err);
    }
};

// Admin: remove a sent notification from every customer's bell (a push already shown can't be recalled).
exports.withdrawCampaign = async (req, res, next) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ status: 'fail', message: 'Notification not found.' });
        const campaign = await PushCampaign.findById(req.params.id);
        if (!campaign) return res.status(404).json({ status: 'fail', message: 'Notification not found.' });
        const { deletedCount } = await Notification.deleteMany({ campaign: campaign._id });
        campaign.withdrawn = true;
        await campaign.save();
        res.status(200).json({ status: 'success', data: { campaign, removed: deletedCount } });
    } catch (err) {
        next(err);
    }
};
