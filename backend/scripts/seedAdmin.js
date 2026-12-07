/**
 * Create (or reset) an admin account.
 *
 * Usage (from backend/):
 *   ADMIN_EMAIL=admin@admin.com ADMIN_PASSWORD='secret' node scripts/seedAdmin.js
 *
 * Optional env: ADMIN_NAME (default "Admin"), ADMIN_PHONE (default "0000000000"),
 *               ADMIN_ROLE  ("super-admin" | "admin", default "super-admin").
 *
 * Idempotent: if a user with ADMIN_EMAIL exists, its password and role are reset;
 * otherwise a new user is created. The password is hashed by the User pre-save hook.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';
const name = process.env.ADMIN_NAME || 'Admin';
const phone = process.env.ADMIN_PHONE || '0000000000';
const role = process.env.ADMIN_ROLE || 'super-admin';

const run = async () => {
    if (!email || !password) {
        console.error('ADMIN_EMAIL and ADMIN_PASSWORD are required.');
        process.exit(1);
    }
    if (!['admin', 'super-admin'].includes(role)) {
        console.error('ADMIN_ROLE must be "admin" or "super-admin".');
        process.exit(1);
    }

    await connectDB();

    let user = await User.findOne({ email }).select('+password');
    if (user) {
        user.password = password;
        user.role = role;
        await user.save();
        console.log(`✓ Updated existing user ${email} (role: ${role}, password reset)`);
    } else {
        const phoneOwner = await User.findOne({ phone });
        if (phoneOwner) {
            console.error(`Phone ${phone} is already used by ${phoneOwner.email || phoneOwner._id}. Set ADMIN_PHONE to another value.`);
            process.exit(1);
        }
        user = new User({ name, email, phone, password, role });
        await user.save();
        console.log(`✓ Created ${role} ${email} (phone: ${phone})`);
    }

    await mongoose.disconnect();
};

run().catch(async (err) => {
    console.error('✗ Seed failed:', err.message);
    await mongoose.disconnect();
    process.exit(1);
});
