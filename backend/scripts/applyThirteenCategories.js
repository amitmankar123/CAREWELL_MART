/**
 * Cuts the header categories down to the 13 from Carewell_Mart_13_Category_Images.pdf
 * and gives each one its round icon (scripts/assets/category-icons/<slug>.png,
 * cropped from the PDF cards: icon only, no printed name).
 *
 * With --apply it:
 *   1. backs up every category, every affected product's category fields and
 *      every banner to scripts/backups/thirteen-categories-<time>.json
 *   2. uploads the 13 icons to Cloudinary (carewellmart/home/cat-icon-<slug>)
 *   3. renames / re-sorts the 13 kept header categories, creates Smart Gadgets
 *   4. moves the main categories of the merged headers (and three from
 *      Electronics into Smart Gadgets) with their products, like the admin's
 *      "move" does: products get the new header's code and name
 *   5. deletes the emptied headers and the "testing" header with its main category
 *   6. repoints banner links that used a deleted or renamed header's slug
 *
 *   node scripts/applyThirteenCategories.js --dns=8.8.8.8            # dry run
 *   node scripts/applyThirteenCategories.js --dns=8.8.8.8 --apply
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

const dnsArg = process.argv.find((a) => a.startsWith('--dns='));
if (dnsArg) require('dns').setServers(dnsArg.slice(6).split(','));

const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
const Category = require('../models/Category');
const Product = require('../models/Product');
const Banner = require('../models/Banner');

const APPLY = process.argv.includes('--apply');
const ICONS = path.join(__dirname, 'assets/category-icons');
const BACKUPS = path.join(__dirname, 'backups');
const IMAGE_FOLDER = 'carewellmart/home';

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

// PDF order. code: the header kept (null = create). merge: headers whose main
// categories move in and which are then deleted. take: single main categories
// moved in from a header that stays.
const TARGET = [
    { name: 'Medical & Healthcare', code: 'CAT001', merge: ['CAT002', 'CAT004'] },
    { name: 'Old-age Care', code: 'CAT003' },
    { name: 'Baby Care & Toys', code: 'CAT005' },
    { name: 'Home', code: 'CAT011', merge: ['CAT006', 'CAT012'] },
    { name: 'Fashion', code: 'CAT009', merge: ['CAT013'] },
    { name: 'Beauty & Personal Care', code: 'CAT010' },
    { name: 'Mobiles & Accessories', code: 'CAT007' },
    { name: 'Electronics', code: 'CAT008', merge: ['CAT015'] },
    { name: 'Smart Gadgets', code: null, take: ['SUB084', 'SUB085', 'SUB091'] },
    { name: 'Pet Care', code: 'CAT017' },
    { name: 'Sports & Fitness', code: 'CAT014' },
    { name: 'Bike & Car Accessories', code: 'CAT016' },
    { name: 'Office Supplies', code: 'CAT018' },
];
const DROP = ['CAT019']; // "testing": deleted with its main categories, must hold no products

const iconFile = (name) => `${Category.slugify(name)}.png`;

const nextHeaderCode = async () => {
    const codes = await Category.find({ code: /^CAT\d+$/ }, 'code').lean();
    const max = codes.reduce((m, c) => Math.max(m, Number(c.code.slice(3))), 0);
    return `CAT${String(max + 1).padStart(3, '0')}`;
};

(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    const all = await Category.find().lean();
    const byCode = Object.fromEntries(all.map((c) => [c.code, c]));
    const headers = all.filter((c) => c.level === 1);
    const kidsOf = (code) => all.filter((c) => c.parentCode === code);

    // ---- checks, before anything is written
    const errors = [];
    for (const t of TARGET) {
        if (!fs.existsSync(path.join(ICONS, iconFile(t.name)))) errors.push(`icon missing: ${iconFile(t.name)}`);
        for (const c of [t.code, ...(t.merge || [])].filter(Boolean)) {
            if (!byCode[c] || byCode[c].level !== 1) errors.push(`${c} is not a header category`);
        }
        for (const s of t.take || []) if (!byCode[s] || byCode[s].level !== 2) errors.push(`${s} is not a main category`);
    }
    const accounted = new Set([...TARGET.flatMap((t) => [t.code, ...(t.merge || [])]), ...DROP].filter(Boolean));
    const stray = headers.filter((h) => !accounted.has(h.code));
    if (stray.length) errors.push(`headers not in the plan: ${stray.map((h) => `${h.code} ${h.name}`).join(', ')}`);
    for (const code of DROP) {
        const n = await Product.countDocuments({ categoryCode: code });
        if (n) errors.push(`${code} still has ${n} products`);
    }
    // Two main categories with the same name may not share a header.
    const takenAway = new Set(TARGET.flatMap((t) => t.take || []));
    for (const t of TARGET) {
        const mains = [
            ...[t.code, ...(t.merge || [])].filter(Boolean).flatMap(kidsOf).filter((c) => !takenAway.has(c.code)),
            ...(t.take || []).map((s) => byCode[s]),
        ];
        const names = mains.map((c) => c.name.toLowerCase());
        const dup = names.filter((n, i) => names.indexOf(n) !== i);
        if (dup.length) errors.push(`${t.name}: duplicate main category names ${dup.join(', ')}`);
    }
    // The new header slugs must not belong to a main category or subcategory.
    for (const t of TARGET) {
        const slug = Category.slugify(t.name);
        const holder = all.find((c) => c.slug === slug && c.level > 1);
        if (holder) errors.push(`slug "${slug}" is held by ${holder.code} ${holder.name}`);
    }
    if (errors.length) throw new Error(`Plan does not fit the database:\n  ${errors.join('\n  ')}`);

    // ---- report
    for (const [i, t] of TARGET.entries()) {
        const moved = [...(t.merge || []).map((c) => `${c} ${byCode[c].name} (${kidsOf(c).length} mains)`), ...(t.take || []).map((s) => `${s} ${byCode[s].name}`)];
        console.log(`${String(i + 1).padStart(2)}. ${t.code || 'NEW   '} ${t.code ? byCode[t.code].name : ''} -> "${t.name}"${moved.length ? `  + ${moved.join(', ')}` : ''}`);
    }
    console.log(`delete: ${[...TARGET.flatMap((t) => t.merge || []), ...DROP].map((c) => `${c} ${byCode[c].name}`).join(', ')}`);
    if (!APPLY) {
        console.log('\nDry run. Add --apply to do it.');
        return mongoose.disconnect();
    }

    // ---- 1. backup
    const touched = [...accounted];
    fs.mkdirSync(BACKUPS, { recursive: true });
    const backupFile = path.join(BACKUPS, `thirteen-categories-${Date.now()}.json`);
    fs.writeFileSync(backupFile, JSON.stringify({
        categories: all,
        products: await Product.find({ categoryCode: { $in: touched } }, 'categoryCode category subCategoryCode subCategory childCategoryCode childCategory isVisible').lean(),
        banners: await Banner.find().lean(),
    }, null, 1));
    console.log(`backup: ${backupFile}`);

    // ---- 2. icons
    const images = {};
    for (const t of TARGET) {
        const file = iconFile(t.name);
        const res = await cloudinary.uploader.upload(path.join(ICONS, file), {
            folder: IMAGE_FOLDER,
            public_id: `cat-icon-${path.parse(file).name}`,
            overwrite: true,
            resource_type: 'image',
        });
        images[t.name] = res.secure_url;
        console.log(`uploaded ${file}`);
    }

    // ---- 3. headers: free the slugs first (a rename may want a slug a deleted header holds)
    const oldSlugs = Object.fromEntries(headers.map((h) => [h.code, h.slug]));
    for (const t of TARGET) {
        if (!t.code) t.code = await nextHeaderCode().then(async (code) => {
            await Category.create({ code, name: `__tmp ${code}`, slug: `tmp-${code.toLowerCase()}`, level: 1, parentCode: null });
            return code;
        });
    }
    for (const h of headers) await Category.updateOne({ code: h.code }, { $set: { slug: `tmp-${h.code.toLowerCase()}` } });

    // ---- 4. move main categories with their products
    const moveMain = async (subCode, header) => {
        await Category.updateOne({ code: subCode }, { $set: { parentCode: header.code, sortOrder: (await Category.find({ parentCode: header.code }, 'sortOrder').lean()).reduce((m, s) => Math.max(m, s.sortOrder || 0), 0) + 1 } });
        await Product.updateMany({ subCategoryCode: subCode }, { $set: { categoryCode: header.code, category: header.name } });
    };
    for (const [i, t] of TARGET.entries()) {
        const slug = Category.slugify(t.name);
        if (await Category.exists({ slug, code: { $ne: t.code } })) throw new Error(`slug "${slug}" is taken`);
        await Category.updateOne({ code: t.code }, { $set: { name: t.name, slug, sortOrder: i + 1, image: images[t.name], isVisible: true } });
        await Product.updateMany({ categoryCode: t.code }, { $set: { category: t.name } });
        const header = { code: t.code, name: t.name };
        for (const from of t.merge || []) {
            for (const sub of await Category.find({ parentCode: from }).sort({ sortOrder: 1 }).lean()) await moveMain(sub.code, header);
            // a product sitting on the header itself, with no main category
            await Product.updateMany({ categoryCode: from }, { $set: { categoryCode: header.code, category: header.name } });
        }
        for (const s of t.take || []) await moveMain(s, header);
        console.log(`${t.code} "${t.name}" ready`);
    }

    // ---- 5. delete emptied headers and "testing"
    for (const code of [...TARGET.flatMap((t) => t.merge || []), ...DROP]) {
        const mains = await Category.find({ parentCode: code }, 'code').lean();
        const mainCodes = mains.map((m) => m.code);
        if (await Product.countDocuments({ $or: [{ categoryCode: code }, { subCategoryCode: { $in: mainCodes } }] })) throw new Error(`${code} still has products; stopped`);
        await Category.deleteMany({ parentCode: { $in: mainCodes } });
        await Category.deleteMany({ code: { $in: mainCodes } });
        await Category.deleteOne({ code });
        console.log(`deleted ${code} ${byCode[code].name}${mainCodes.length ? ` with ${mainCodes.join(', ')}` : ''}`);
    }

    // ---- 6. banner links
    const newSlug = {};
    for (const t of TARGET) newSlug[t.code] = Category.slugify(t.name);
    for (const t of TARGET) for (const from of t.merge || []) newSlug[from] = newSlug[t.code];
    for (const b of await Banner.find({ link: /category=/ })) {
        const link = b.link.replace(/category=([^&]+)/, (m, slug) => {
            const code = Object.keys(oldSlugs).find((c) => oldSlugs[c] === slug);
            return code && newSlug[code] ? `category=${newSlug[code]}` : m;
        });
        if (link !== b.link) {
            await Banner.updateOne({ _id: b._id }, { $set: { link } });
            console.log(`banner "${b.title}": ${b.link} -> ${link}`);
        }
    }

    const left = await Category.find({ level: 1 }).sort({ sortOrder: 1 }).lean();
    console.log(`\nheaders now (${left.length}): ${left.map((h) => `${h.code} ${h.name}`).join(' | ')}`);
    await mongoose.disconnect();
})().catch(async (err) => {
    console.error(err.message || err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
