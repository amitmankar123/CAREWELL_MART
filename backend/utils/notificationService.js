const admin = require('firebase-admin');
const User = require('../models/User');

// Initialize Firebase Admin from env (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY)
try {
    const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
    if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
        throw new Error('Missing FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY in env');
    }
    admin.initializeApp({
        credential: admin.credential.cert({
            projectId: FIREBASE_PROJECT_ID,
            clientEmail: FIREBASE_CLIENT_EMAIL,
            // .env stores the key on one line with literal \n sequences
            privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        })
    });
    console.log('FCM Admin initialized');
} catch (error) {
    console.error('FCM init error:', error.message);
}

// A device token that will never work again, so it should be cleared from the user.
// THIRD_PARTY_PERMISSION_DENIED: the browser's push subscription was made with a different
// Web Push key (e.g. from the site's old Firebase project). firebase-admin reports it as
// 'messaging/unknown-error', so match the message. The site re-registers a fresh token on the next visit.
const isDeadTokenError = (error) => {
    const code = error?.code || '';
    const message = error?.message || '';
    return code === 'messaging/registration-token-not-registered'
        || code === 'messaging/invalid-registration-token'
        || /THIRD_PARTY_PERMISSION_DENIED|third party webpush service/i.test(message);
};
exports.isDeadTokenError = isDeadTokenError;

/**
 * Send notification to a specific user
 * @param {string} userId - ID of the user
 * @param {object} payload - { title, body, data }
 */
exports.sendToUser = async (userId, payload) => {
    try {
        const user = await User.findById(userId).select('fcmTokenWeb fcmTokenApp');
        if (!user) return;

        const tokens = [...new Set([user.fcmTokenWeb, user.fcmTokenApp])].filter(t => t && t !== '');
        if (tokens.length === 0) return;

        const message = {
            notification: {
                title: payload.title,
                body: payload.body,
            },
            data: payload.data || {},
            tokens: tokens,
        };

        const response = await admin.messaging().sendEachForMulticast(message);
        console.log(`Sent to user ${userId}: ${response.successCount} success, ${response.failureCount} fail`);

        if (response.failureCount > 0) {
            let updatePayload = {};
            response.responses.forEach((resp, idx) => {
                if (!resp.success) {
                    const errorToken = tokens[idx];
                    console.error('FCM Error for token:', errorToken, resp.error.code);

                    // Cleanup: Remove invalid/unregistered tokens from DB
                    if (isDeadTokenError(resp.error)) {
                        if (errorToken === user.fcmTokenWeb) updatePayload.fcmTokenWeb = '';
                        if (errorToken === user.fcmTokenApp) updatePayload.fcmTokenApp = '';
                    }
                }
            });

            if (Object.keys(updatePayload).length > 0) {
                await User.findByIdAndUpdate(userId, { $set: updatePayload });
                console.log(`Cleaned up ${Object.keys(updatePayload).length} invalid tokens for user ${userId}`);
            }
        }
    } catch (error) {
        console.error('Error sending notification to user:', error);
    }
};

/**
 * Send notification to all admins
 * @param {object} payload - { title, body, data }
 */
exports.sendToAdmin = async (payload) => {
    try {
        const admins = await User.find({ role: { $in: ['admin', 'super-admin'] } }).select('fcmTokenWeb fcmTokenApp');

        let tokens = [];
        admins.forEach(adminUser => {
            if (adminUser.fcmTokenWeb) tokens.push(adminUser.fcmTokenWeb);
            if (adminUser.fcmTokenApp) tokens.push(adminUser.fcmTokenApp);
        });

        tokens = [...new Set(tokens)].filter(t => t && t !== '');
        if (tokens.length === 0) return;

        const message = {
            notification: {
                title: payload.title,
                body: payload.body,
            },
            data: payload.data || {},
            tokens: tokens,
        };

        const response = await admin.messaging().sendEachForMulticast(message);
        console.log(`Sent to admins: ${response.successCount} success, ${response.failureCount} fail`);

        if (response.failureCount > 0) {
            for (let i = 0; i < response.responses.length; i++) {
                const resp = response.responses[i];
                if (!resp.success && isDeadTokenError(resp.error)) {
                    const errorToken = tokens[i];
                    await User.updateMany({ fcmTokenWeb: errorToken }, { $set: { fcmTokenWeb: '' } });
                    await User.updateMany({ fcmTokenApp: errorToken }, { $set: { fcmTokenApp: '' } });
                    console.log(`Global Clean Up: Removed dead token from admin archives.`);
                }
            }
        }
    } catch (error) {
        console.error('Error sending notification to admins:', error);
    }
};

/**
 * Broadcast notification to all users
 * @param {object} payload - { title, body, data }
 */
exports.broadcast = async (payload) => {
    try {
        // Fetch all users who have at least one token
        const users = await User.find({
            $or: [
                { fcmTokenWeb: { $exists: true, $ne: '' } },
                { fcmTokenApp: { $exists: true, $ne: '' } }
            ]
        }).select('fcmTokenWeb fcmTokenApp');

        let tokens = [];
        users.forEach(u => {
            if (u.fcmTokenWeb) tokens.push(u.fcmTokenWeb);
            if (u.fcmTokenApp) tokens.push(u.fcmTokenApp);
        });

        // Unique tokens only
        tokens = [...new Set(tokens)].filter(t => t && t !== '');

        if (tokens.length === 0) {
            console.log('No tokens found for broadcast');
            return;
        }

        const message = {
            notification: {
                title: payload.title,
                body: payload.body,
            },
            data: payload.data || {},
            tokens: tokens,
        };

        const response = await admin.messaging().sendEachForMulticast(message);
        console.log(`Broadcast success: ${response.successCount} users notified.`);

        if (response.failureCount > 0) {
            for (let i = 0; i < response.responses.length; i++) {
                const resp = response.responses[i];
                if (!resp.success && isDeadTokenError(resp.error)) {
                    const errorToken = tokens[i];
                    await User.updateMany({ fcmTokenWeb: errorToken }, { $set: { fcmTokenWeb: '' } });
                    await User.updateMany({ fcmTokenApp: errorToken }, { $set: { fcmTokenApp: '' } });
                    console.log(`Global Clean Up: Removed dead token during broad broadcast.`);
                }
            }
        }
    } catch (error) {
        console.error('Error broadcasting notification:', error);
    }
};

// Live storefront origin (first https, non-localhost entry of FRONTEND_URL), for web-push click links.
const liveSiteUrl = () => (process.env.FRONTEND_URL || '')
    .split(',')
    .map(u => u.trim().replace(/\/+$/, ''))
    .find(u => /^https:\/\//.test(u) && !/localhost|127\.0\.0\.1/.test(u)) || '';

/**
 * Push an admin campaign (title, body, optional image + link) to the given users' devices.
 * @param {Array} userIds - users to reach
 * @param {object} payload - { title, body, image, link, campaignId }
 * @returns {{ tokens: number, delivered: number, failed: number, error: string }}
 */
exports.sendCampaign = async (userIds, { title, body, image = '', link = '', campaignId = '' }) => {
    // expired: devices whose saved token no longer works (cleared; they re-register on their next visit).
    const result = { tokens: 0, delivered: 0, failed: 0, expired: 0, error: '' };
    if (!admin.apps.length) {
        result.error = 'Push is not set up on the server (Firebase keys missing). Saved to customers\' notification bells only.';
        return result;
    }

    const users = await User.find({
        _id: { $in: userIds },
        $or: [
            { fcmTokenWeb: { $exists: true, $ne: '' } },
            { fcmTokenApp: { $exists: true, $ne: '' } }
        ]
    }).select('fcmTokenWeb fcmTokenApp').lean();

    const tokens = [...new Set(users.flatMap(u => [u.fcmTokenWeb, u.fcmTokenApp]))].filter(t => t && t !== '');
    result.tokens = tokens.length;
    if (tokens.length === 0) return result;

    // Web push wants an absolute https link for clicks; relative store links are resolved against the live site.
    const site = liveSiteUrl();
    const absoluteLink = /^https:\/\//.test(link) ? link : (link && site ? `${site}${link.startsWith('/') ? '' : '/'}${link}` : '');

    // FCM data values must all be strings.
    const data = { type: 'promo', title, body, link: link || '/', image: image || '', campaign: String(campaignId || '') };

    const base = {
        notification: image ? { title, body, imageUrl: image } : { title, body },
        data,
        webpush: {
            notification: {
                icon: '/logo.png',
                ...(image ? { image } : {}),
            },
            ...(absoluteLink ? { fcmOptions: { link: absoluteLink } } : {}),
        },
        android: {
            notification: image ? { imageUrl: image } : {},
        },
        apns: {
            payload: { aps: { 'mutable-content': 1 } },
            ...(image ? { fcmOptions: { imageUrl: image } } : {}),
        },
    };

    const deadTokens = [];
    // sendEachForMulticast accepts at most 500 tokens per call.
    for (let i = 0; i < tokens.length; i += 500) {
        const batch = tokens.slice(i, i + 500);
        try {
            const response = await admin.messaging().sendEachForMulticast({ ...base, tokens: batch });
            result.delivered += response.successCount;
            result.failed += response.failureCount;
            response.responses.forEach((resp, idx) => {
                if (!resp.success) {
                    if (isDeadTokenError(resp.error)) {
                        deadTokens.push(batch[idx]);
                        result.expired += 1;
                    } else if (!result.error) {
                        result.error = resp.error?.message || code || 'Some devices rejected the message.';
                    }
                }
            });
        } catch (err) {
            console.error('Campaign push batch failed:', err);
            result.failed += batch.length;
            result.error = err.message || 'Push service error.';
        }
    }

    if (deadTokens.length) {
        await User.updateMany({ fcmTokenWeb: { $in: deadTokens } }, { $set: { fcmTokenWeb: '' } });
        await User.updateMany({ fcmTokenApp: { $in: deadTokens } }, { $set: { fcmTokenApp: '' } });
        console.log(`Campaign: removed ${deadTokens.length} dead device tokens.`);
    }

    console.log(`Campaign push: ${result.delivered} delivered, ${result.failed} failed of ${tokens.length} devices.`);
    return result;
};
