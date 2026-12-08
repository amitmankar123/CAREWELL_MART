/**
 * Undo the old round-down pricing hook (removed 2026-12-08).
 *
 * That hook saved every new product's price rounded down to the nearest ₹100
 * (₹1499 → ₹1400, ₹299 → ₹200) and kept the price as entered in `basePrice`.
 * This script sets `price` back to `basePrice` wherever the two differ.
 *
 *   node scripts/restoreBasePrices.js           dry run: lists the changes
 *   node scripts/restoreBasePrices.js --apply   writes them
 *
 * Before writing, it saves every product's current price fields to
 * scripts/backups/prices-before-restore-<timestamp>.json.
 */
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });
const connectDB = require('../config/db');
const Product = require('../models/Product');

const apply = process.argv.includes('--apply');

(async () => {
    await connectDB();
    try {
        const products = await Product.find({}, 'name price basePrice oldPrice discount').lean();
        const todo = products.filter((p) => Number(p.basePrice) > 0 && p.basePrice !== p.price);

        console.log(`${products.length} products, ${todo.length} to restore${apply ? '' : ' (dry run)'}:`);
        for (const p of todo) {
            const mrpNote = p.oldPrice > p.basePrice ? '' : '  ⚠ MRP not above restored price; strike-through will hide';
            console.log(`  ${p.name}: ₹${p.price} → ₹${p.basePrice}${mrpNote}`);
        }

        if (!apply || todo.length === 0) {
            if (!apply) console.log('\nNothing written. Run again with --apply to save.');
            return;
        }

        const backupDir = path.join(__dirname, 'backups');
        fs.mkdirSync(backupDir, { recursive: true });
        const backupFile = path.join(backupDir, `prices-before-restore-${Date.now()}.json`);
        fs.writeFileSync(backupFile, JSON.stringify(products, null, 2));
        console.log(`\nBackup of current prices: ${backupFile}`);

        const result = await Product.bulkWrite(
            todo.map((p) => ({
                updateOne: { filter: { _id: p._id }, update: { $set: { price: p.basePrice } } }
            }))
        );
        console.log(`Updated ${result.modifiedCount} of ${todo.length} products.`);
    } finally {
        await mongoose.disconnect();
    }
})().catch((err) => {
    console.error('Restore failed:', err.message);
    process.exit(1);
});
