/**
 * Adds the two launch banners for the home page. Images are uploaded to
 * Cloudinary so they work on the live site without a frontend deploy.
 * (Categories come from scripts/importCategoryMaster.js.)
 *
 * Safe to re-run: banners are matched by title; the Cloudinary uploads
 * overwrite the same public ids.
 *
 *   node scripts/seedReferenceHome.js --dry-run     # show what would change
 *   node scripts/seedReferenceHome.js               # apply
 *   node scripts/seedReferenceHome.js --dns=8.8.8.8 # if SRV lookups fail locally
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const dnsArg = process.argv.find((a) => a.startsWith('--dns='));
if (dnsArg) require('dns').setServers(dnsArg.slice(6).split(','));

const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
const Banner = require('../models/Banner');

const DRY = process.argv.includes('--dry-run');
const ASSETS = path.join(__dirname, 'assets/reference-home');
const FOLDER = 'carewellmart/home';

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const BANNERS = [
    {
        title: 'Aquacare Adult Diapers',
        type: 'Main Slider',
        file: 'aquacare-adult-diapers.jpg',
        link: '/shop?category=adult-care',
        res: '2416x1126',
        sortOrder: 1,
    },
    {
        title: 'Biocare Premium Sanitary Pads',
        type: 'Mid-Section',
        file: 'biocare-sanitary-pads.webp',
        link: '/shop?category=health-and-wellness',
        res: '2247x770',
        sortOrder: 1,
    },
];

const upload = async (file) => {
    if (DRY) return `(upload ${file})`;
    const publicId = path.parse(file).name;
    const res = await cloudinary.uploader.upload(path.join(ASSETS, file), {
        folder: FOLDER,
        public_id: publicId,
        overwrite: true,
        resource_type: 'image',
    });
    return res.secure_url;
};

(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log(DRY ? 'DRY RUN, nothing will be written.\n' : 'Applying.\n');

    const unsortedBanners = await Banner.countDocuments({ sortOrder: { $exists: false } });
    console.log(`\nBanners without a position: ${unsortedBanners} -> sortOrder 10`);
    if (!DRY && unsortedBanners) await Banner.updateMany({ sortOrder: { $exists: false } }, { $set: { sortOrder: 10 } });

    for (const b of BANNERS) {
        const existing = await Banner.findOne({ title: b.title });
        if (existing) {
            console.log(`Banner "${b.title}": already exists, left as is`);
            continue;
        }
        const image = await upload(b.file);
        console.log(`Banner "${b.title}" (${b.type}): create -> ${b.link}`);
        if (!DRY) {
            await Banner.create({
                title: b.title, type: b.type, image, link: b.link, res: b.res,
                sortOrder: b.sortOrder, status: 'Live', isVideo: false, btnText: 'Shop Now',
            });
        }
    }

    await mongoose.disconnect();
    console.log('\nDone.');
})().catch(async (err) => {
    console.error(err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
