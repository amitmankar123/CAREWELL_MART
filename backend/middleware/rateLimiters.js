const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

// server.js sets `trust proxy` to 1, so these see the real client IP rather than
// the proxy's - without that every request would share one bucket.

const json = (message) => (req, res) =>
    res.status(429).json({ status: 'error', message });

// OTP delivery costs money and the SMS gateway is rate limited at its end too.
// Keyed on the phone number when one is supplied so that a single number cannot be
// flooded from many IPs, falling back to IP for malformed requests.
const otpRequestLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    // ipKeyGenerator normalises IPv6 to a /56 prefix; using req.ip raw would let a
    // single IPv6 client rotate addresses within its own block to evade the limit.
    keyGenerator: (req) =>
        typeof req.body?.phone === 'string' && req.body.phone.trim()
            ? `otp:${req.body.phone.trim()}`
            : `otp-ip:${ipKeyGenerator(req.ip)}`,
    handler: json('Too many OTP requests. Please wait a few minutes and try again.')
});

// A 4-digit OTP is only 10,000 possibilities - trivially brute forced without a
// tight cap. Successful verifications are not counted, so a legitimate user who
// mistypes once or twice is unaffected.
const otpVerifyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    keyGenerator: (req) =>
        typeof req.body?.phone === 'string' && req.body.phone.trim()
            ? `verify:${req.body.phone.trim()}`
            : `verify-ip:${ipKeyGenerator(req.ip)}`,
    handler: json('Too many incorrect attempts. Please request a new OTP.')
});

// Password guessing against the admin panel.
const adminLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: json('Too many login attempts. Please try again in 15 minutes.')
});

// Account creation.
const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    handler: json('Too many accounts created from this address. Please try again later.')
});

// Broad backstop for the API as a whole. Deliberately loose - the storefront fires
// several requests per page load - so it only catches scraping and flooding.
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    standardHeaders: true,
    legacyHeaders: false,
    handler: json('Too many requests. Please slow down.')
});

module.exports = {
    otpRequestLimiter,
    otpVerifyLimiter,
    adminLoginLimiter,
    registerLimiter,
    apiLimiter
};
