/**
 * Creates the starter offer sections for Admin → Marketing Tools → Offer Sections:
 *   "Best Sellers"      Home page, first row: the 10 best rated / most reviewed
 *                       (what the old automatic Home row showed)
 *   "Deals of the Day"  Home page, with countdown: the 8 biggest discounts
 *   "Special Offers"    Offers page: products marked in the old Divine Offers
 *                       page (flashSale), else the 12 biggest discounts
 * Sections that already exist (same title) are left alone, so it is safe to re-run.
 *
 *   node scripts/setupOfferSections.js --dns=8.8.8.8           # dry run
 *   node scripts/setupOfferSections.js --dns=8.8.8.8 --apply   # create them
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
const dnsArg = process.argv.find((a) => a.startsWith('--dns='));
if (dnsArg) require('dns').setServers(dnsArg.slice(6).split(','));

const mongoose = require('mongoose');
const OfferSection = require('../models/OfferSection');
const Product = require('../models/Product');

const APPLY = process.argv.includes('--apply');
const pct = (p) => (p.oldPrice > p.price ? (p.oldPrice - p.price) / p.oldPrice : 0);

(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log(APPLY ? 'APPLYING.\n' : 'DRY RUN: nothing will be written. Add --apply.\n');

    const visible = await Product.find({ status: 'active', isVisible: true }, 'name price oldPrice flashSale rating reviews image').lean();
    const byDiscount = [...visible].filter((p) => pct(p) > 0).sort((a, b) => pct(b) - pct(a));
    const flash = visible.filter((p) => p.flashSale);
    const score = (p) => (Number(p.rating) || 0) * Math.log10((Number(p.reviews) || 0) + 10);
    // Products already in a Home row go last, so Home doesn't repeat itself.
    const onHome = new Set((await OfferSection.find({ placement: { $in: ['home', 'both'] } }, 'products').lean())
        .flatMap((s) => s.products.map(String)));
    const bestRated = visible.filter((p) => p.image)
        .sort((a, b) => (onHome.has(String(a._id)) - onHome.has(String(b._id))) || (score(b) - score(a)));

    const plans = [
        { title: 'Best Sellers', placement: 'home', showTimer: false, products: bestRated.slice(0, 10), first: true },
        { title: 'Deals of the Day', placement: 'home', showTimer: true, products: byDiscount.slice(0, 8) },
        { title: 'Special Offers', placement: 'offers', showTimer: false, products: flash.length ? flash : byDiscount.slice(0, 12) },
    ];

    let order = ((await OfferSection.findOne({}, 'sortOrder').sort({ sortOrder: -1 }).lean())?.sortOrder) || 0;
    for (const plan of plans) {
        if (await OfferSection.exists({ title: plan.title })) {
            console.log(`"${plan.title}" already exists, left as is.`);
            continue;
        }
        console.log(`"${plan.title}" (${({ home: 'Home page', offers: 'Offers page', both: 'Home + Offers page' })[plan.placement]}${plan.showTimer ? ', with timer' : ''}): ${plan.products.length} products`);
        plan.products.forEach((p) => console.log(`    ${Math.round(pct(p) * 100)}% off  ${p.name}`));
        if (!APPLY) continue;
        const { first, ...fields } = plan;
        let sortOrder = ++order;
        if (first) { // goes above every existing section
            await OfferSection.updateMany({}, { $inc: { sortOrder: 1 } });
            sortOrder = 1;
        }
        await OfferSection.create({ ...fields, products: plan.products.map((p) => p._id), isActive: true, sortOrder });
    }

    await mongoose.disconnect();
    console.log(APPLY ? '\nDone.' : '\nDry run finished.');
})().catch(async (err) => {
    console.error(err.message || err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
