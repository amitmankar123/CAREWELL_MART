const express = require('express');
const router = express.Router();
const cloudinary = require('cloudinary').v2;
const { protect } = require('../middleware/authMiddleware');

// Configure Cloudinary with trimmed credentials to avoid environment variable mangling
const cloudinaryConfig = {
    cloud_name: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
    api_key: (process.env.CLOUDINARY_API_KEY || '').trim(),
    api_secret: (process.env.CLOUDINARY_API_SECRET || '').trim()
};

cloudinary.config(cloudinaryConfig);

// Diagnostic log for production troubleshooting
if (process.env.NODE_ENV !== 'production' || !cloudinaryConfig.cloud_name) {
    console.log(`★ Uploader Ready | Cloud: ${cloudinaryConfig.cloud_name || 'MISSING'}`);
}

// The SDK discards Cloudinary's response body for status codes it doesn't expect
// (notably 403), leaving only "Server returned unexpected status code - 403".
// When that happens, send a signed 1x1 probe straight to the Upload API to read
// the real reason (e.g. an API key whose role lacks the "create" permission).
const TINY_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
async function explainCloudinaryFailure() {
    try {
        const timestamp = Math.floor(Date.now() / 1000);
        const signature = cloudinary.utils.api_sign_request({ timestamp }, cloudinaryConfig.api_secret);
        const body = new URLSearchParams({ file: TINY_PNG, timestamp, api_key: cloudinaryConfig.api_key, signature });
        const r = await fetch(`https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloud_name}/image/upload`, { method: 'POST', body });
        const data = await r.json().catch(() => ({}));
        if (r.ok && data.public_id) {
            // Probe went through, so the failure was specific to the original file; clean up.
            cloudinary.uploader.destroy(data.public_id).catch(() => {});
            return null;
        }
        return data.error?.message || null;
    } catch {
        return null;
    }
}

const UPLOAD_FOLDERS = { products: 'carewellmart/products', brands: 'carewellmart/brands', notifications: 'carewellmart/notifications', badges: 'carewellmart/badges' };

router.post('/', protect, async (req, res, next) => {
    try {
        if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
            console.error('● Cloudinary error: Missing environment variables');
            return res.status(500).json({ status: 'error', message: 'Uploader configuration is missing on server.' });
        }
        const { image, folder } = req.body; // Expecting base64 or URL
        if (!image) return res.status(400).json({ status: 'fail', message: 'No digital asset provided' });

        const result = await cloudinary.uploader.upload(image, {
            // Only known folders; anything else keeps the original default.
            folder: UPLOAD_FOLDERS[folder] || 'saundarya_rma',
            resource_type: 'auto'
        });

        res.status(200).json({
            status: 'success',
            url: result.secure_url
        });
    } catch (error) {
        // Surface Cloudinary's real reason (e.g. "missing permissions (actions=[\"create\"])")
        // instead of a generic message, so misconfigurations are obvious in the admin UI.
        let cloudMessage = error.message || error.error?.message || 'Asset synchronization with cloud failed.';
        if (error.name === 'UnexpectedResponse') {
            const reason = await explainCloudinaryFailure();
            if (reason) cloudMessage = reason;
        }

        console.error('● CORE UPLOADER FAILURE:', {
            status: error.http_code,
            message: cloudMessage,
            cloud: (process.env.CLOUDINARY_CLOUD_NAME || '').slice(0, 3) + '...',
            key: (process.env.CLOUDINARY_API_KEY || '').slice(-4),
            secretSet: !!process.env.CLOUDINARY_API_SECRET
        });

        const status = error.http_code ? `Cloudinary ${error.http_code}` : 'Cloudinary error';
        res.status(500).json({
            status: 'error',
            message: `${status}: ${cloudMessage}`,
            cloudinaryStatus: error.http_code || null
        });
    }
});

module.exports = router;
