/**
 * Adds level-3 subcategories (codes CHD001…) under main categories and places
 * products in them, from backend/data/subcategories.json.
 *
 * Safe to run twice: a subcategory that already exists under its main
 * category (same name, any case) is reused, and a product already in the right
 * subcategory is left alone. Nothing is deleted.
 *
 * With --apply it first writes the products' current category fields to
 * scripts/backups/add-subcategories-<time>.json.
 *
 *   node scripts/addSubcategories.js            # dry run: report only
 *   node scripts/addSubcategories.js --apply    # do it
 *   add --dns=8.8.8.8 if MongoDB SRV lookups fail on this machine
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

const dnsArg = process.argv.find((a) => a.startsWith('--dns='));
if (dnsArg) require('dns').setServers(dnsArg.slice(6).split(','));

const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');

const APPLY = process.argv.includes('--apply');
const PLAN = require('../data/subcategories.json');
const BACKUPS = path.join(__dirname, 'backups');

const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log(APPLY ? 'APPLYING CHANGES.\n' : 'DRY RUN: nothing will be written. Add --apply to run it.\n');

    const all = await Category.find().lean();
    const usedSlugs = new Set(all.map((c) => c.slug));
    let lastChd = all.filter((c) => /^CHD\d+$/.test(c.code)).reduce((m, c) => Math.max(m, Number(c.code.slice(3))), 0);
    const errors = [];
    const creates = [];
    const moves = [];

    for (const entry of PLAN.mains) {
        const main = all.find((c) => c.code === entry.code && c.level === 2);
        if (!main) { errors.push(`${entry.code} (${entry.name}) is not a main category in the database`); continue; }
        if (!same(main.name, entry.name)) errors.push(`${entry.code} is "${main.name}" in the database, not "${entry.name}"`);
        const header = all.find((c) => c.code === main.parentCode && c.level === 1);
        if (!header) { errors.push(`${entry.code} has no header category`); continue; }

        // Subcategories: reuse what exists, else plan a new one.
        const existing = all.filter((c) => c.parentCode === main.code && c.level === 3);
        let order = existing.reduce((m, c) => Math.max(m, c.sortOrder || 0), 0);
        const subByName = {};
        for (const name of entry.subcategories) {
            const found = existing.find((c) => same(c.name, name));
            if (found) { subByName[name] = found; continue; }
            const base = Category.slugify(name);
            let slug = base;
            if (usedSlugs.has(slug)) slug = `${main.slug}-${base}`;
            for (let i = 2; usedSlugs.has(slug); i++) slug = `${main.slug}-${base}-${i}`;
            usedSlugs.add(slug);
            lastChd += 1;
            const doc = {
                code: `CHD${String(lastChd).padStart(3, '0')}`,
                name, slug, level: 3, parentCode: main.code, image: '', isVisible: true, sortOrder: ++order,
            };
            creates.push({ doc, main });
            subByName[name] = doc;
        }

        // Products
        for (const [productName, subName] of Object.entries(entry.products || {})) {
            const sub = subByName[subName];
            if (!sub) { errors.push(`"${productName}" points at "${subName}", which is not in the subcategories of ${entry.name}`); continue; }
            const matches = await Product.find({ name: productName }, 'name categoryCode subCategoryCode childCategoryCode childCategory').lean();
            if (matches.length !== 1) { errors.push(`expected 1 product named "${productName}", found ${matches.length}`); continue; }
            const p = matches[0];
            if (p.subCategoryCode !== main.code) { errors.push(`"${productName}" is in ${p.subCategoryCode}, not ${main.code}`); continue; }
            if (p.childCategoryCode === sub.code) continue;
            moves.push({ product: p, sub, main, header });
        }
    }

    if (errors.length) {
        console.error(`Stopped, nothing written:\n  ${errors.join('\n  ')}`);
        await mongoose.disconnect();
        process.exit(1);
    }

    console.log(`Subcategories to create: ${creates.length}`);
    let lastMain = null;
    creates.forEach(({ doc, main }) => {
        if (main.code !== lastMain) { console.log(`  ${main.code} ${main.name}`); lastMain = main.code; }
        console.log(`      ${doc.code}  ${doc.name}  (/${doc.slug})`);
    });
    console.log(`\nProducts to place in a subcategory: ${moves.length}`);
    moves.forEach(({ product, sub, main }) => console.log(`  ${product.name}\n      -> ${main.name} › ${sub.name}`));

    if (!APPLY) {
        await mongoose.disconnect();
        console.log('\nDry run finished. Nothing was changed.');
        return;
    }

    fs.mkdirSync(BACKUPS, { recursive: true });
    const backupFile = path.join(BACKUPS, `add-subcategories-${Date.now()}.json`);
    fs.writeFileSync(backupFile, JSON.stringify({
        takenAt: new Date().toISOString(),
        createdCodes: creates.map((c) => c.doc.code),
        products: moves.map(({ product }) => product),
    }, null, 2));
    console.log(`\nBackup written: ${backupFile}`);

    if (creates.length) await Category.insertMany(creates.map((c) => c.doc));
    for (const { product, sub } of moves) {
        await Product.updateOne({ _id: product._id }, { $set: { childCategoryCode: sub.code, childCategory: sub.name } });
    }
    console.log(`Created ${creates.length} subcategories; placed ${moves.length} products.`);

    await mongoose.disconnect();
    console.log('Done.');
})().catch(async (err) => {
    console.error(err.message || err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
