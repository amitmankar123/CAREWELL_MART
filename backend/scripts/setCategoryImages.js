/**
 * Puts the client's 13 category pictures (CAREWELL_MART/Category_images,
 * 01_Medical_Healthcare.png … 13_Office_Supplies.png) on the matching header
 * categories, as both image (category lists) and bannerImage (Categories page
 * banner). Files are matched by their name, and the number must agree.
 *
 *   node scripts/setCategoryImages.js --dns=8.8.8.8            # dry run
 *   node scripts/setCategoryImages.js --dns=8.8.8.8 --apply
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

const dnsArg = process.argv.find((a) => a.startsWith('--dns='));
if (dnsArg) require('dns').setServers(dnsArg.slice(6).split(','));

const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
const Category = require('../models/Category');

const APPLY = process.argv.includes('--apply');
const DIR = path.join(__dirname, '../../Category_images');

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Compare names without spaces, "&", "-" or case: "Old_age_Care" = "Old-age Care".
const key = (s) => String(s).toLowerCase().replace(/and/g, '').replace(/[^a-z]/g, '');

(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    const headers = await Category.find({ level: 1 }).sort({ sortOrder: 1 });
    const files = fs.readdirSync(DIR).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort();
    const errors = [];
    const plan = [];
    for (const file of files) {
        const m = /^(\d+)_(.+)\.\w+$/.exec(file);
        if (!m) { errors.push(`unexpected file name ${file}`); continue; }
        const header = headers.find((h) => key(h.name) === key(m[2]));
        if (!header) { errors.push(`${file}: no header category named like "${m[2]}"`); continue; }
        if (header.sortOrder !== Number(m[1])) errors.push(`${file}: number ${m[1]} but ${header.name} is position ${header.sortOrder}`);
        plan.push({ file, header });
    }
    const missing = headers.filter((h) => !plan.some((p) => p.header.code === h.code));
    if (missing.length) errors.push(`no picture for ${missing.map((h) => h.name).join(', ')}`);
    plan.forEach(({ file, header }) => console.log(`${header.code} ${header.name} <- ${file}`));
    if (errors.length) throw new Error(`Stopped:\n  ${errors.join('\n  ')}`);
    if (!APPLY) {
        console.log('\nDry run. Add --apply to do it.');
        return mongoose.disconnect();
    }
    for (const { file, header } of plan) {
        const res = await cloudinary.uploader.upload(path.join(DIR, file), {
            folder: 'carewellmart/home',
            public_id: `cat-${header.slug}`,
            overwrite: true,
            resource_type: 'image',
        });
        await Category.updateOne({ _id: header._id }, { $set: { image: res.secure_url, bannerImage: res.secure_url } });
        console.log(`${header.code} done`);
    }
    await mongoose.disconnect();
})().catch(async (err) => {
    console.error(err.message || err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
