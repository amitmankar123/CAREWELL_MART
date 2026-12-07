const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');

const createAdmin = async () => {
    try {
        // Admin details come from .env: ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;
        const name = process.env.ADMIN_NAME || 'Carewellmart Admin';
        if (!email || !password) {
            console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env first.');
            process.exit(1);
        }

        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB.');

        const role = 'admin';

        // Check if admin already exists
        let admin = await User.findOne({ email });

        if (admin) {
            console.log('Admin already exists. Updating password and role...');
            admin.password = password;
            admin.role = role;
            admin.name = name;
            await admin.save();
            console.log('Admin updated successfully.');
        } else {
            console.log('Creating new admin...');
            admin = await User.create({
                name,
                email,
                password,
                role,
                phone: '0000000000' // Placeholder phone
            });
            console.log('Admin created successfully.');
        }

        process.exit(0);
    } catch (err) {
        console.error('Error creating admin:', err.message);
        process.exit(1);
    }
};

createAdmin();
