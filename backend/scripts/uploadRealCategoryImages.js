/**
 * Upload real studio category photos to Cloudinary and update MongoDB.
 * Reads items from a JSON mapping file (array of { code, file }).
 *
 *   node scripts/uploadRealCategoryImages.js <path-to-json>
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
require('dns').setServers(['8.8.8.8']);

const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
const Category = require('../models/Category');

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const listFile = process.argv[2];
if (!listFile) {
    console.error('Usage: node scripts/uploadRealCategoryImages.js <mapping.json>');
    process.exit(1);
}

const items = JSON.parse(fs.readFileSync(path.resolve(listFile), 'utf8'));

(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    for (const it of items) {
        const cat = await Category.findOne({ code: it.code });
        if (!cat) {
            console.log(`${it.code}: NOT FOUND in DB`);
            continue;
        }
        if (!fs.existsSync(it.file)) {
            console.log(`${it.code}: file missing (${it.file})`);
            continue;
        }
        const res = await cloudinary.uploader.upload(it.file, {
            folder: 'carewellmart/categories/real',
            public_id: `${cat.code.toLowerCase()}-${cat.slug}`,
            overwrite: true,
            resource_type: 'image',
        });
        await Category.updateOne({ _id: cat._id }, { $set: { image: res.secure_url } });
        console.log(`${it.code} ${cat.name} -> ${res.secure_url}`);
    }
    await mongoose.disconnect();
})().catch(async (err) => {
    console.error(err.message || err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
