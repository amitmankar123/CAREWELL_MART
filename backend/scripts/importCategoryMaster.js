/**
 * Replaces the whole catalogue with the Carewell Mart Category Master
 * (backend/data/categoryMaster.json, made from Carewell_Mart_Category_Master.xlsx):
 * 18 main categories (CAT001–CAT018) and 205 subcategories (SUB001–SUB205).
 *
 * With --apply it:
 *   1. backs up every category, product, review, banner and customer wishlist
 *      to scripts/backups/category-master-switch-<time>.json
 *   2. deletes every product, the reviews of those products, and removes them
 *      from customer wishlists
 *   3. deletes every category and inserts the master tree
 *   4. points banners that linked to a category at the new category, or at
 *      /categories when that category no longer exists
 * Orders are not touched: each order keeps its own copy of item names, prices
 * and images.
 *
 *   node scripts/importCategoryMaster.js                 # dry run: report only
 *   node scripts/importCategoryMaster.js --apply         # do it
 *   add --dns=8.8.8.8 if MongoDB SRV lookups fail on this machine
 *   add --skip-images to insert the categories without uploading pictures
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const dnsArg = process.argv.find((a) => a.startsWith('--dns='));
if (dnsArg) require('dns').setServers(dnsArg.slice(6).split(','));

const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
const Category = require('../models/Category');
const Product = require('../models/Product');
const Review = require('../models/Review');
const Banner = require('../models/Banner');
const User = require('../models/User');

const APPLY = process.argv.includes('--apply');
const SKIP_IMAGES = process.argv.includes('--skip-images');
const MASTER = require('../data/categoryMaster.json');
const ASSETS = path.join(__dirname, 'assets/reference-home');
const BACKUPS = path.join(__dirname, 'backups');
const IMAGE_FOLDER = 'carewellmart/home';

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Check the master file before touching anything.
const validate = () => {
    const { mainCategories: mains, subCategories: subs } = MASTER;
    const errors = [];
    const codes = new Set();
    for (const c of [...mains, ...subs]) {
        if (codes.has(c.code)) errors.push(`duplicate code ${c.code}`);
        codes.add(c.code);
        if (!c.name || !c.name.trim()) errors.push(`${c.code} has no name`);
    }
    const mainCodes = new Set(mains.map((m) => m.code));
    for (const m of mains) {
        if (!/^CAT\d{3}$/.test(m.code)) errors.push(`bad main code ${m.code}`);
        if (m.imageFile && !fs.existsSync(path.join(ASSETS, m.imageFile))) errors.push(`${m.code} image missing: ${m.imageFile}`);
    }
    for (const s of subs) {
        if (!/^SUB\d{3}$/.test(s.code)) errors.push(`bad subcategory code ${s.code}`);
        if (!mainCodes.has(s.parentCode)) errors.push(`${s.code} points to unknown parent ${s.parentCode}`);
    }
    if (errors.length) throw new Error(`categoryMaster.json is not valid:\n  ${errors.join('\n  ')}`);
    return { mains, subs };
};

// Slugs for the whole tree; a subcategory whose slug is taken gets its parent's in front.
const buildDocs = (mains, subs, images) => {
    const used = new Set();
    const take = (base, stem) => {
        let slug = base;
        if (used.has(slug)) slug = stem;
        for (let i = 2; used.has(slug); i++) slug = `${stem}-${i}`;
        used.add(slug);
        return slug;
    };
    const slugOf = {};
    const docs = mains.map((m) => {
        const slug = take(Category.slugify(m.name), Category.slugify(m.name));
        slugOf[m.code] = slug;
        return { code: m.code, name: m.name, slug, level: 1, parentCode: null, image: images[m.code] || '', isVisible: true, sortOrder: m.sortOrder };
    });
    for (const s of subs) {
        const base = Category.slugify(s.name);
        docs.push({ code: s.code, name: s.name, slug: take(base, `${slugOf[s.parentCode]}-${base}`), level: 2, parentCode: s.parentCode, image: '', isVisible: true, sortOrder: s.sortOrder });
    }
    return docs;
};

// Where an old banner link should point in the new tree.
const relink = (link, docs) => {
    if (typeof link !== 'string' || !link.startsWith('/shop?')) return null;
    const params = new URLSearchParams(link.slice(link.indexOf('?') + 1));
    const wanted = params.get('category');
    if (!wanted) return null;
    const key = wanted.trim().toLowerCase();
    const match = docs.find((d) => d.level === 1 && (d.slug === key || d.code.toLowerCase() === key || d.name.toLowerCase() === key));
    return match ? `/shop?category=${match.slug}` : '/categories';
};

const upload = async (file) => {
    const res = await cloudinary.uploader.upload(path.join(ASSETS, file), {
        folder: IMAGE_FOLDER,
        public_id: path.parse(file).name,
        overwrite: true,
        resource_type: 'image',
    });
    return res.secure_url;
};

(async () => {
    const { mains, subs } = validate();
    console.log(`Master file OK: ${mains.length} main categories, ${subs.length} subcategories.`);

    // No automatic index builds: the new unique indexes cannot be built while
    // the old categories are still there. syncIndexes runs after they are gone.
    await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false });
    console.log(APPLY ? '\nAPPLYING CHANGES.\n' : '\nDRY RUN: nothing will be written. Add --apply to run it.\n');

    const oldCategories = await Category.find().lean();
    const oldProducts = await Product.find().lean();
    const productIds = oldProducts.map((p) => p._id);
    const reviews = await Review.find({ product: { $in: productIds } }).lean();
    const wishlistUsers = await User.find({ wishlist: { $in: productIds } }, 'wishlist').lean();
    const banners = await Banner.find().lean();

    console.log('Will delete:');
    console.log(`  ${oldCategories.length} categories: ${oldCategories.map((c) => c.name).join(', ') || '-'}`);
    console.log(`  ${oldProducts.length} products`);
    const perCat = oldProducts.reduce((m, p) => ({ ...m, [p.category || '(none)']: (m[p.category || '(none)'] || 0) + 1 }), {});
    Object.entries(perCat).sort((a, b) => b[1] - a[1]).forEach(([c, n]) => console.log(`      ${String(n).padStart(4)}  ${c}`));
    console.log(`  ${reviews.length} reviews of those products`);
    console.log(`  those products from ${wishlistUsers.length} customer wishlists`);

    const imageFiles = Object.fromEntries(mains.filter((m) => m.imageFile).map((m) => [m.code, m.imageFile]));
    console.log(`\nWill create ${mains.length} main categories (${Object.keys(imageFiles).length} with a picture) and ${subs.length} subcategories.`);

    const previewDocs = buildDocs(mains, subs, {});
    const bannerChanges = banners
        .map((b) => ({ b, to: relink(b.link, previewDocs) }))
        .filter(({ b, to }) => to && to !== b.link);
    console.log(`\nBanner links to change: ${bannerChanges.length}`);
    bannerChanges.forEach(({ b, to }) => console.log(`  "${b.title}": ${b.link} -> ${to}`));

    if (!APPLY) {
        await mongoose.disconnect();
        console.log('\nDry run finished. Nothing was changed.');
        return;
    }

    // 1. Backup
    fs.mkdirSync(BACKUPS, { recursive: true });
    const backupFile = path.join(BACKUPS, `category-master-switch-${Date.now()}.json`);
    fs.writeFileSync(backupFile, JSON.stringify({
        takenAt: new Date().toISOString(),
        categories: oldCategories,
        products: oldProducts,
        reviews,
        banners,
        wishlists: wishlistUsers.map((u) => ({ _id: u._id, wishlist: u.wishlist })),
    }, null, 2));
    console.log(`\nBackup written: ${backupFile}`);

    // Upload pictures first: if Cloudinary fails, nothing has been deleted yet.
    const images = {};
    for (const [code, file] of Object.entries(SKIP_IMAGES ? {} : imageFiles)) {
        images[code] = await upload(file);
        console.log(`  picture ${code} <- ${file}`);
    }

    // 2. Products and what points at them
    const r = await Review.deleteMany({ product: { $in: productIds } });
    const w = await User.updateMany({ wishlist: { $in: productIds } }, { $pull: { wishlist: { $in: productIds } } });
    const p = await Product.deleteMany({});
    console.log(`Deleted ${p.deletedCount} products, ${r.deletedCount} reviews; cleaned ${w.modifiedCount} wishlists.`);

    // 3. Categories. syncIndexes drops the old unique index on name alone.
    const c = await Category.deleteMany({});
    await Category.syncIndexes();
    const inserted = await Category.insertMany(buildDocs(mains, subs, images));
    console.log(`Deleted ${c.deletedCount} categories; inserted ${inserted.length}.`);

    // 4. Banners
    for (const { b, to } of bannerChanges) {
        await Banner.updateOne({ _id: b._id }, { $set: { link: to } });
    }
    console.log(`Updated ${bannerChanges.length} banner links.`);

    await mongoose.disconnect();
    console.log('\nDone.');
})().catch(async (err) => {
    console.error(err.message || err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
