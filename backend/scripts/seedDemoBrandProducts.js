/**
 * DEMO products for the client presentation: Aquacare and Biocare items placed
 * in the Category Master tree by subcategory code. Prices are demo values.
 * Pictures are illustrated pack shots from scripts/assets/demo-products/.
 *
 *   node scripts/seedDemoBrandProducts.js --dns=8.8.8.8            # dry run
 *   node scripts/seedDemoBrandProducts.js --dns=8.8.8.8 --apply    # upload pictures, add products
 *   node scripts/seedDemoBrandProducts.js --dns=8.8.8.8 --remove   # delete every demo product again
 *
 * Products are matched by brand + name, so re-running --apply skips the ones
 * that already exist and --remove deletes exactly this list.
 */

// pack: carton | pouch | bottle (picture style), icon: picture motif
const PRODUCTS = [
    // CAT001 Medical Equipment
    { name: 'Aquacare Compressor Nebulizer', brand: 'Aquacare', sub: 'SUB001', price: 1899, mrp: 2999, pack: 'carton', icon: 'nebulizer', tag: 'Adult & child masks included',
      description: 'Compact piston compressor nebulizer for home use. Comes with adult and child masks, mouthpiece, air tube and medicine cup.',
      about: ['Quiet piston compressor for home use', 'Adult and child masks, mouthpiece and tubing included', 'Easy-to-clean medicine cup', 'Carry handle for easy storage'] },
    { name: 'Aquacare Digital Thermometer', brand: 'Aquacare', sub: 'SUB003', price: 199, mrp: 349, pack: 'carton', icon: 'thermometer', tag: 'Quick 60-second reading',
      description: 'Digital thermometer with a clear LCD display, beep alert and memory of the last reading.',
      about: ['Clear LCD display', 'Beep when the reading is ready', 'Remembers the last reading', 'Flexible, washable tip'] },
    { name: 'Biocare Fingertip Pulse Oximeter', brand: 'Biocare', sub: 'SUB004', price: 999, mrp: 1799, pack: 'carton', icon: 'oximeter', tag: 'SpO₂ & pulse rate',
      description: 'Fingertip pulse oximeter showing SpO₂ and pulse rate on a bright display. Batteries and lanyard included.',
      about: ['Shows SpO₂ and pulse rate', 'Bright, easy-to-read display', 'One-button operation', 'Batteries and lanyard included'] },

    // CAT002 Medical & Surgical Supplies
    { name: 'Aquacare Nebulizer Mask Kit', brand: 'Aquacare', sub: 'SUB025', price: 149, mrp: 249, pack: 'pouch', icon: 'mask', tag: 'Mask + tube + cup', sizes: ['Adult', 'Child'],
      description: 'Replacement nebulizer kit with soft mask, 2 m air tube and medicine cup. Fits most compressor nebulizers.',
      about: ['Soft, clear face mask', '2 m kink-resistant air tube', 'Medicine cup included', 'Fits most compressor nebulizers'] },
    { name: 'Biocare Nitrile Examination Gloves (Box of 100)', brand: 'Biocare', sub: 'SUB014', price: 449, mrp: 699, pack: 'carton', icon: 'glove', tag: '100 gloves · powder free', sizes: ['S', 'M', 'L'],
      description: 'Powder-free nitrile examination gloves. Latex free, textured fingertips, ambidextrous fit.',
      about: ['Powder free and latex free', 'Textured fingertips for grip', 'Ambidextrous fit', 'Box of 100 gloves'] },
    { name: 'Biocare Disposable Surgical Caps (Pack of 100)', brand: 'Biocare', sub: 'SUB015', price: 299, mrp: 499, pack: 'pouch', icon: 'cap', tag: '100 caps · elastic band',
      description: 'Light, breathable non-woven bouffant caps with a soft elastic band.',
      about: ['Breathable non-woven fabric', 'Soft elastic band', 'One size fits most', 'Pack of 100 caps'] },
    { name: 'Biocare 3-Ply Surgical Face Masks (Box of 50)', brand: 'Biocare', sub: 'SUB016', price: 149, mrp: 299, pack: 'carton', icon: 'facemask', tag: '50 masks · 3-ply',
      description: '3-ply disposable face masks with soft ear loops and an adjustable nose wire.',
      about: ['3-ply construction', 'Soft ear loops', 'Adjustable nose wire', 'Box of 50 masks'] },

    // CAT003 Adult Care
    { name: 'Aquacare Adult Diapers Pull-Up (Pack of 10)', brand: 'Aquacare', sub: 'SUB028', price: 499, mrp: 699, pack: 'pouch', icon: 'diaper', tag: 'Pull-up pants · 10 pcs', sizes: ['M', 'L', 'XL'],
      description: 'Pull-up adult diaper pants with a soft waistband, wetness indicator and leak guards.',
      about: ['Easy pull-up style', 'Wetness indicator', 'Leak guards on both sides', 'Pack of 10'] },
    { name: 'Aquacare Adult Diapers Tape Style (Pack of 10)', brand: 'Aquacare', sub: 'SUB028', price: 449, mrp: 649, pack: 'pouch', icon: 'diaper', tag: 'Tape style · 10 pcs', sizes: ['M', 'L', 'XL'],
      description: 'Tape-style adult diapers with refastenable tapes, ideal for bedridden care.',
      about: ['Refastenable side tapes', 'Good for bedridden care', 'Wetness indicator', 'Pack of 10'] },
    { name: 'Aquacare Disposable Underpads 60 x 90 cm (Pack of 10)', brand: 'Aquacare', sub: 'SUB029', price: 349, mrp: 499, pack: 'pouch', icon: 'underpad', tag: '60 x 90 cm · 10 pads',
      description: 'Absorbent disposable underpads that protect beds, chairs and wheelchairs.',
      about: ['60 x 90 cm size', 'Absorbent core', 'Waterproof backing', 'Pack of 10'] },
    { name: 'Aquacare Waterproof Rubber Sheet (1 x 2 m)', brand: 'Aquacare', sub: 'SUB030', price: 299, mrp: 450, pack: 'pouch', icon: 'roll', tag: '1 x 2 m · reusable',
      description: 'Reusable waterproof rubber sheet to protect the mattress. Washable.',
      about: ['1 x 2 m size', 'Waterproof and reusable', 'Washable', 'Protects the mattress'] },
    { name: 'Biocare Adult Wet Wipes (Pack of 80)', brand: 'Biocare', sub: 'SUB031', price: 199, mrp: 299, pack: 'pouch', icon: 'wipes', tag: '80 large wipes',
      description: 'Large, soft adult wet wipes for gentle everyday cleansing.',
      about: ['Large, thick wipes', 'Gentle on skin', 'Resealable lid', 'Pack of 80'] },

    // CAT004 Health & Wellness
    { name: 'Biocare Sanitary Pads Cotton Soft', brand: 'Biocare', sub: 'SUB044', price: 149, mrp: 199, pack: 'pouch', icon: 'pad', tag: 'Cotton soft · 20 pads', sizes: ['XL', 'XXL'], sizePrices: [{ size: 'XXL', price: 169 }],
      description: 'Soft cotton-feel sanitary pads with wings for all-day comfort.',
      about: ['Soft cotton-feel top layer', 'With wings', 'Individually wrapped', '20 pads per pack'] },
    { name: 'Biocare Sanitary Pads Dry Net', brand: 'Biocare', sub: 'SUB044', price: 149, mrp: 199, pack: 'pouch', icon: 'pad', tag: 'Dry net · 20 pads', sizes: ['XL', 'XXL'], sizePrices: [{ size: 'XXL', price: 169 }],
      description: 'Dry-net sanitary pads that keep the surface dry, with wings.',
      about: ['Dry-net top layer', 'With wings', 'Individually wrapped', '20 pads per pack'] },

    // CAT005 Baby Care
    { name: 'Aquacare Baby Diaper Pants (Pack of 30)', brand: 'Aquacare', sub: 'SUB049', price: 549, mrp: 799, pack: 'pouch', icon: 'baby', tag: 'Diaper pants · 30 pcs', sizes: ['S', 'M', 'L', 'XL'],
      description: 'Soft baby diaper pants with a stretchy waist and up to 12 hours of dryness.',
      about: ['Stretchy, soft waist', 'Easy pull-up style', 'Wetness indicator', 'Pack of 30'] },
    { name: 'Aquacare Baby Wipes (Pack of 72)', brand: 'Aquacare', sub: 'SUB050', price: 129, mrp: 199, pack: 'pouch', icon: 'wipes', tag: '72 gentle wipes',
      description: 'Gentle baby wipes for nappy changes, hands and face.',
      about: ['Soft and gentle', 'For nappy changes, hands and face', 'Resealable lid', 'Pack of 72'] },

    // CAT006 Home Cleaning & Essentials
    { name: 'Biocare Floor Cleaner (1 L)', brand: 'Biocare', sub: 'SUB059', price: 179, mrp: 240, pack: 'bottle', icon: 'floor', tag: 'Floral · 1 litre', liquid: '#8b5cf6',
      description: 'Floor cleaner with a fresh floral fragrance for tiles, marble and mosaic floors.',
      about: ['Fresh floral fragrance', 'For tiles, marble and mosaic', 'Dilute in water before use', '1 litre bottle'] },
    { name: 'Biocare Toilet Cleaner (500 ml)', brand: 'Biocare', sub: 'SUB060', price: 99, mrp: 135, pack: 'bottle', icon: 'toilet', tag: 'Thick liquid · 500 ml', liquid: '#2563eb', angled: true,
      description: 'Thick toilet cleaner with an angled nozzle that reaches under the rim.',
      about: ['Thick liquid clings to the bowl', 'Angled nozzle for under the rim', 'Removes tough stains', '500 ml bottle'] },
    { name: 'Biocare Dishwash Liquid (750 ml)', brand: 'Biocare', sub: 'SUB062', price: 129, mrp: 175, pack: 'bottle', icon: 'dish', tag: 'Lemon · 750 ml', liquid: '#84cc16',
      description: 'Lemon dishwash liquid that cuts grease. A few drops are enough for a full sink.',
      about: ['Lemon fragrance', 'Cuts grease fast', 'Gentle on hands', '750 ml bottle'] },
];

const slugOf = (name) => name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

module.exports = { PRODUCTS, slugOf };
if (require.main !== module) return;

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
const dnsArg = process.argv.find((a) => a.startsWith('--dns='));
if (dnsArg) require('dns').setServers(dnsArg.slice(6).split(','));

const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
const Product = require('../models/Product');
const Category = require('../models/Category');

const APPLY = process.argv.includes('--apply');
const REMOVE = process.argv.includes('--remove');
const ASSETS = path.join(__dirname, 'assets/demo-products');
const FOLDER = 'carewellmart/products/demo';

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

(async () => {
    await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false });
    const match = { $or: PRODUCTS.map((p) => ({ brand: p.brand, name: p.name })) };

    if (REMOVE) {
        const r = await Product.deleteMany(match);
        console.log(`Deleted ${r.deletedCount} demo products.`);
        await mongoose.disconnect();
        return;
    }

    // Check every subcategory exists and every picture is there before writing.
    const subs = await Category.find({ code: { $in: PRODUCTS.map((p) => p.sub) }, level: 2 }).lean();
    const subByCode = Object.fromEntries(subs.map((s) => [s.code, s]));
    const mains = await Category.find({ code: { $in: subs.map((s) => s.parentCode) } }).lean();
    const mainByCode = Object.fromEntries(mains.map((m) => [m.code, m]));
    const problems = [];
    for (const p of PRODUCTS) {
        if (!subByCode[p.sub]) problems.push(`${p.name}: subcategory ${p.sub} not found`);
        if (!fs.existsSync(path.join(ASSETS, `${slugOf(p.name)}.png`))) problems.push(`${p.name}: picture missing`);
    }
    if (problems.length) throw new Error(problems.join('\n'));

    const existing = new Set((await Product.find(match, 'brand name').lean()).map((p) => `${p.brand}|${p.name}`));
    console.log(APPLY ? 'APPLYING.\n' : 'DRY RUN: nothing will be written. Add --apply.\n');

    let added = 0;
    for (const p of PRODUCTS) {
        const sub = subByCode[p.sub];
        const main = mainByCode[sub.parentCode];
        const label = `${main.code} ${main.name} › ${sub.code} ${sub.name}`;
        if (existing.has(`${p.brand}|${p.name}`)) { console.log(`  skip (exists)  ${p.name}`); continue; }
        console.log(`  add  ₹${String(p.price).padStart(4)} (MRP ₹${p.mrp})  ${p.name}  →  ${label}`);
        if (!APPLY) continue;

        const up = await cloudinary.uploader.upload(path.join(ASSETS, `${slugOf(p.name)}.png`), {
            folder: FOLDER, public_id: slugOf(p.name), overwrite: true, format: 'webp', resource_type: 'image',
        });
        await Product.create({
            name: p.name,
            brand: p.brand,
            price: p.price,
            oldPrice: p.mrp,
            image: up.secure_url,
            gallery: [],
            categoryCode: main.code,
            subCategoryCode: sub.code,
            category: main.name,
            subCategory: sub.name,
            description: p.description,
            about: p.about,
            sizes: p.sizes || [],
            sizePrices: p.sizePrices || [],
            stock: 50,
            status: 'active',
            isVisible: main.isVisible && sub.isVisible,
        });
        added++;
    }
    console.log(`\n${APPLY ? 'Added' : 'Would add'} ${APPLY ? added : PRODUCTS.length - existing.size} products.`);
    await mongoose.disconnect();
})().catch(async (err) => {
    console.error(err.message || err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
