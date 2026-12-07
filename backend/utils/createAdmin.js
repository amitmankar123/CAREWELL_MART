const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');

// Admin details come from .env: ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, ADMIN_PHONE
const createAdmin = async () => {
    const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, ADMIN_PHONE } = process.env;
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
        console.error('\x1b[31m%s\x1b[0m', '✗ Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env first.');
        process.exit(1);
    }
    try {
        await mongoose.connect(process.env.MONGODB_URI);

        const adminExists = await User.findOne({ email: ADMIN_EMAIL });
        if (adminExists) {
            console.log('Admin already exists.');
            process.exit();
        }

        await User.create({
            name: ADMIN_NAME || 'Carewellmart Admin',
            email: ADMIN_EMAIL,
            password: ADMIN_PASSWORD,
            phone: ADMIN_PHONE || '0000000000',
            role: 'super-admin'
        });

        console.log('\x1b[32m%s\x1b[0m', '✓ Super Admin Created.');
        process.exit();
    } catch (err) {
        console.error('\x1b[31m%s\x1b[0m', `✗ Admin Creation Failed: ${err.message}`);
        process.exit(1);
    }
};

createAdmin();
