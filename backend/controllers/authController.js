const jwt = require('jsonwebtoken');
const User = require('../models/User');
const SessionLog = require('../models/SessionLog');
const axios = require('axios');
const crypto = require('crypto');

const getDeviceString = (req) => {
    const ua = req.headers['user-agent'] || '';
    let os = 'Unknown OS';
    let browser = 'Unknown Browser';

    if (/windows/i.test(ua)) os = 'Windows';
    else if (/mac os/i.test(ua)) os = 'macOS';
    else if (/linux/i.test(ua)) os = 'Linux';
    else if (/android/i.test(ua)) os = 'Android';
    else if (/iphone|ipad/i.test(ua)) os = 'iOS';

    if (/chrome|crios/i.test(ua) && !/edg/i.test(ua)) browser = 'Chrome';
    else if (/firefox/i.test(ua)) browser = 'Firefox';
    else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browser = 'Safari';
    else if (/edg/i.test(ua)) browser = 'Edge';

    return `${os} / ${browser}`;
};

const signToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '90d'
    });
};

const createSendToken = (user, statusCode, res) => {
    const token = signToken(user._id);
    user.password = undefined; // Remove password from output

    res.status(statusCode).json({
        status: 'success',
        token,
        data: { user }
    });
};

// Name given to the record sendOtp creates to hold an OTP. It is replaced by the
// person's real name once they verify, so it marks a sign-up that isn't finished.
const PLACEHOLDER_NAME = 'Valued Customer';

// Customer Auth: Send OTP
exports.sendOtp = async (req, res, next) => {
    try {
        // Must be a string before it reaches a query filter. A JSON body can carry
        // {"phone":{"$ne":null}}, which Mongoose would treat as a query operator
        // rather than a value and match an arbitrary user.
        const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
        if (!phone) return res.status(400).json({ status: 'error', message: 'Phone number required.' });

        // Boolean condition for REAL OTP vs DEFAULT
        const USE_SMSHUB = String(process.env.USE_REAL_OTP).toLowerCase() === 'true';

        // Generate 4-digit OTP (Hardcoded for Master Testing Account)
        let otpCode;
        if (phone === '9999900000') {
            otpCode = '1234';
        } else {
            otpCode = USE_SMSHUB ? Math.floor(1000 + Math.random() * 9000).toString() : '1234';
        }

        const otpExpires = Date.now() + 10 * 60 * 1000; // 10 minutes

        // Find or create user to store OTP
        let user = await User.findOne({ phone });
        if (!user) {
            if (req.body.isLogin) {
                return res.status(404).json({ status: 'error', message: 'Phone number not registered. Please sign up first.' });
            }
            user = new User({ phone, role: 'customer', name: PLACEHOLDER_NAME });
        } else if (req.body.isLogin === false && user.name !== PLACEHOLDER_NAME) {
            // Signing up with a number that already has an account. Unfinished sign-ups
            // are let through so they can retry or resend the code.
            return res.status(409).json({ status: 'error', message: 'This mobile number is already registered. Please log in.' });
        }

        user.otp = otpCode;
        user.otpExpires = otpExpires;
        await user.save({ validateBeforeSave: false });

        if (USE_SMSHUB) {
            // Credentials come only from .env - never commit a fallback key here.
            const apiKey = process.env.SMSINDIAHUB_API_KEY;
            const senderId = process.env.SMSINDIAHUB_SENDER_ID;
            const message = `Welcome to the Saundaryashringar powered by Appzeto.Your OTP for registration is ${otpCode}.BGADEC`;

            if (!apiKey || !senderId) {
                return res.status(500).json({
                    status: 'error',
                    message: 'OTP service not configured. Please contact support.'
                });
            }

            // Standard SMSIndiaHub Push API with DLT Params
            const peid = '1001164203633432409';
            const templateid = '1007282516644508833';
            const url = `https://cloud.smsindiahub.in/vendorsms/pushsms.aspx?APIKey=${apiKey}&msisdn=${phone}&sid=${senderId}&msg=${encodeURIComponent(message)}&fl=0&gwid=2&peid=${peid}&tid=${templateid}`;

            try {
                const response = await axios.get(url, { timeout: 10000 });
                if (response.data && response.data.ErrorCode && response.data.ErrorCode !== '000') {
                    console.error('SMS Gateway Rejected Message:', response.data.ErrorMessage);
                    return res.status(502).json({
                        status: 'error',
                        message: `SMS Delivery Failed: ${response.data.ErrorMessage}`
                    });
                }
                console.log(`â˜… Real OTP Sent to ${phone}`);
            } catch (smsErr) {
                console.error('SMS Send Error:', smsErr.message);
                return res.status(502).json({
                    status: 'error',
                    message: 'OTP send failed. Please try again in a few moments.'
                });
            }
        } else {
            console.log(`\x1b[33m%s\x1b[0m`, `â˜… OTP Sent to ${phone}: ${otpCode} (MOCK)`);
        }

        res.status(200).json({ status: 'success', message: 'OTP sent to mobile number.' });
    } catch (err) {
        next(err);
    }
};

// Customer Auth: Verify OTP
exports.verifyOtp = async (req, res, next) => {
    try {
        const { name } = req.body;
        // Both values go straight into a query filter, so they must be strings.
        // {"phone":{"$ne":null},"otp":{"$ne":null}} would otherwise match the first
        // user holding any OTP and hand the caller a token for that account.
        const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
        const otp = typeof req.body.otp === 'string' ? req.body.otp.trim() : '';
        if (!phone || !otp) return res.status(400).json({ status: 'error', message: 'Phone and OTP required.' });

        let user;
        if (phone === '9999900000' && otp === '1234') {
            user = await User.findOne({ phone });
            if (!user) {
                user = await User.create({ phone, role: 'customer', name: 'Master Tester' });
            }
        } else {
            user = await User.findOne({
                phone,
                otp,
                otpExpires: { $gt: Date.now() }
            });
        }

        if (!user) return res.status(401).json({ status: 'error', message: 'Invalid or expired OTP.' });

        const isNewUser = (user.name === PLACEHOLDER_NAME);
        if (isNewUser && name) user.name = name;
        user.otp = undefined;
        user.otpExpires = undefined;
        await user.save();

        if (isNewUser) {

            // NOTIFICATION: User - Welcome
            const notificationService = require('../utils/notificationService');
            notificationService.sendToUser(user._id, {
                title: 'Welcome to Carewellmart! âœ¨',
                body: `Hello ${user.name}, thank you for joining our community of natural beauty.`,
                data: { type: 'welcome' }
            });

            // NOTIFICATION: Admin - New User
            notificationService.sendToAdmin({
                title: 'New Member Joined! ðŸ‘¤',
                body: `${user.name} (${user.phone}) has registered as a customer.`,
                data: { type: 'new_registration', id: user._id.toString() }
            });
        }

        createSendToken(user, 200, res);
    } catch (err) {
        next(err);
    }
};

// Admin/General Auth: Register
exports.register = async (req, res, next) => {
    try {
        const { name, email, password, phone } = req.body;

        // role is deliberately NOT read from the request body. This endpoint is public,
        // so honouring a caller-supplied role let anyone POST {"role":"admin"} and issue
        // themselves an admin token. Admin accounts are created with utils/createAdmin.js.
        const user = await User.create({
            name,
            email,
            password,
            phone,
            role: 'customer'
        });

        // NOTIFICATION: User - Welcome
        const notificationService = require('../utils/notificationService');
        notificationService.sendToUser(user._id, {
            title: 'Welcome to Carewellmart! âœ¨',
            body: `Hello ${user.name}, thank you for joining our community of natural beauty.`,
            data: { type: 'welcome' }
        });

        // NOTIFICATION: Admin - New User
        notificationService.sendToAdmin({
            title: 'New Member Joined! ðŸ‘¤',
            body: `${user.name} (${user.email || user.phone}) has registered as a ${user.role}.`,
            data: { type: 'new_registration', id: user._id.toString() }
        });

        createSendToken(user, 201, res);
    } catch (err) {
        next(err);
    }
};

// Admin Auth: Login
exports.adminLogin = async (req, res, next) => {
    try {
        // email reaches a query filter, so it must be a string - {"email":{"$ne":null}}
        // would otherwise select an arbitrary account to authenticate against.
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const password = typeof req.body.password === 'string' ? req.body.password : '';
        if (!email || !password) return res.status(400).json({ status: 'error', message: 'Email and password required.' });

        const user = await User.findOne({ email }).select('+password');

        if (!user) {
            return res.status(401).json({ status: 'error', message: 'Incorrect email or password.' });
        }

        const isMatch = await user.correctPassword(password, user.password);

        const ip = req.headers['x-forwarded-for']?.split(',')[0] || req.connection?.remoteAddress || req.ip || 'Unknown';
        const device = getDeviceString(req);

        if (!isMatch) {
            await SessionLog.create({ user: user._id, ip, device, status: 'Failed' });
            return res.status(401).json({ status: 'error', message: 'Incorrect email or password.' });
        }

        if (user.role !== 'admin' && user.role !== 'super-admin') {
            await SessionLog.create({ user: user._id, ip, device, status: 'Blocked' });
            return res.status(403).json({ status: 'error', message: 'Unauthorized access.' });
        }

        await SessionLog.create({ user: user._id, ip, device, status: 'Success' });
        createSendToken(user, 200, res);
    } catch (err) {
        next(err);
    }
};

// Get User Profile
exports.getMe = async (req, res, next) => {
    res.status(200).json({ status: 'success', data: { user: req.user } });
};

// Save FCM Token (Web or App)
exports.saveFcmToken = async (req, res, next) => {
    try {
        const { token, platform } = req.body;
        if (!token) return res.status(400).json({ status: 'error', message: 'Token required.' });

        let updateData = {};
        if (platform === 'app') {
            updateData.fcmTokenApp = token;
        } else {
            updateData.fcmTokenWeb = token;
        }

        await User.findByIdAndUpdate(req.user._id, updateData);
        res.status(200).json({ status: 'success', message: 'FCM Token saved successfully.' });
    } catch (err) {
        next(err);
    }
};
