/**
 * Generate catalog photos with Google Gemini for every product and category
 * that still uses the placeholder image, save them to frontend/public/catalog,
 * and point the database records at them.
 *
 * Needs GEMINI_API_KEY in backend/.env (from https://aistudio.google.com/apikey).
 * Optional GEMINI_IMAGE_MODEL (default gemini-2.5-flash-image).
 *
 * Usage (from backend/):
 *   node scripts/generateCatalogImages.js --test           # 1 product + 1 category, files only, DB untouched
 *   node scripts/generateCatalogImages.js                  # generate all missing images, files only
 *   node scripts/generateCatalogImages.js --apply          # generate missing + update DB image fields
 *   node scripts/generateCatalogImages.js --apply --only="Dual-head stethoscope"
 *   node scripts/generateCatalogImages.js --force          # regenerate even if the file already exists
 *   node scripts/generateCatalogImages.js --restore=scripts/backups/catalog-images-XXXX.json
 *
 * Only records whose image is a placeholder (/logo.png, empty) are touched.
 * Every DB change is written to scripts/backups/ first so it can be restored.
 */
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Product = require('../models/Product');
const Category = require('../models/Category');

let sharp = null;
try { sharp = require('sharp'); } catch { /* optional: saves raw PNG/JPEG without it */ }

const API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const MODEL = (process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image').trim();
const OUT_DIR = path.join(__dirname, '../../frontend/public/catalog');
const BACKUP_DIR = path.join(__dirname, 'backups');
const PLACEHOLDERS = new Set(['', '/logo.png', 'logo.png']);

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, '').split('=');
    return [k, v.length ? v.join('=') : true];
}));

const isPlaceholder = (img) => !img || PLACEHOLDERS.has(String(img).trim());
const slug = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// What to show for each category tile, so the photo reads as the category.
const CATEGORY_SCENES = {
    'mobility aids': 'a foldable aluminium walker and a wheeled rollator side by side',
    'wheelchairs': 'a modern foldable manual wheelchair, three-quarter view',
    'walking sticks': 'two adjustable aluminium walking sticks, one with a quad base',
    'health monitors': 'a digital blood pressure monitor with arm cuff and a glucometer',
    'diagnostics': 'a fingertip pulse oximeter, a stethoscope and an infrared thermometer arranged together',
    'surgical supplies': 'neatly arranged crepe bandage rolls, gauze swab packs, surgical tape and a box of nitrile gloves',
    'bath safety': 'a white shower chair with arms and a stainless steel grab bar',
    'orthopedic supports': 'a hinged knee brace, a wrist splint and a lumbar support belt arranged together',
    'bed & comfort': 'a two-function manual hospital bed with side rails and a mattress',
    'daily living': 'daily living aids arranged together: a weekly pill organiser, a reacher grabber tool and easy-grip cutlery',
    'personal care': 'personal care products arranged together: a pack of adult diapers, a pack of wet wipes and a cream tube, plain unbranded packaging',
};

const STYLE = 'Professional e-commerce studio product photograph. Pure white seamless background, '
    + 'soft natural lighting from the top-left, gentle soft shadow underneath, realistic materials and '
    + 'proportions, sharp focus, high detail, centered with comfortable margins, square 1:1 composition. '
    + 'No people, no hands, no text, no brand names, no logos, no watermark.';

const productPrompt = (p) => `${STYLE}\nSubject: a single ${p.name}, a home medical / healthcare product`
    + `${p.category ? ` (category: ${p.category})` : ''}. Show the complete product exactly as described in its name, `
    + 'as it would appear in an online pharmacy or medical equipment store listing. Packaged items should use plain, unbranded packaging.';

const categoryPrompt = (c) => {
    const scene = CATEGORY_SCENES[c.name.toLowerCase()] || `typical ${c.name.toLowerCase()} products for home healthcare`;
    return `${STYLE}\nSubject: ${scene}. This is the thumbnail tile for the "${c.name}" category of a home medical and mobility equipment store, `
        + 'so the items must be instantly recognisable at small size.';
};

async function generateImage(prompt) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`;
    const body = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1' } },
    };
    for (let attempt = 1; attempt <= 4; attempt++) {
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
            body: JSON.stringify(body),
        });
        if (res.ok) {
            const json = await res.json();
            const parts = json.candidates?.[0]?.content?.parts || [];
            const img = parts.find((p) => p.inlineData?.data || p.inline_data?.data);
            if (!img) {
                const reason = json.candidates?.[0]?.finishReason || json.promptFeedback?.blockReason || 'no image returned';
                throw new Error(`Gemini returned no image (${reason})`);
            }
            const data = img.inlineData || img.inline_data;
            return { buffer: Buffer.from(data.data, 'base64'), mime: data.mimeType || data.mime_type || 'image/png' };
        }
        const text = await res.text();
        if ((res.status === 429 || res.status >= 500) && attempt < 4) {
            const wait = 15000 * attempt;
            console.log(`   ${res.status} from Gemini, retrying in ${wait / 1000}s...`);
            await sleep(wait);
            continue;
        }
        throw new Error(`Gemini ${res.status}: ${text.slice(0, 400)}`);
    }
}

async function saveImage({ buffer, mime }, baseName) {
    if (sharp) {
        const file = `${baseName}.webp`;
        await sharp(buffer).resize(1024, 1024, { fit: 'contain', background: '#ffffff' })
            .webp({ quality: 82 }).toFile(path.join(OUT_DIR, file));
        return file;
    }
    const file = `${baseName}.${mime.includes('jpeg') ? 'jpg' : 'png'}`;
    fs.writeFileSync(path.join(OUT_DIR, file), buffer);
    return file;
}

const existingFile = (baseName) => ['webp', 'png', 'jpg'].map((e) => `${baseName}.${e}`)
    .find((f) => fs.existsSync(path.join(OUT_DIR, f)));

async function restore(file) {
    const entries = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
    await connectDB();
    for (const e of entries) {
        const Model = e.type === 'category' ? Category : Product;
        await Model.updateOne({ _id: e.id }, { $set: { image: e.oldImage } });
    }
    console.log(`Restored ${entries.length} image fields from ${file}`);
}

async function main() {
    if (args.restore) return restore(args.restore);

    if (!API_KEY) {
        console.error('GEMINI_API_KEY is missing from backend/.env. Create one at https://aistudio.google.com/apikey');
        process.exit(1);
    }
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.mkdirSync(BACKUP_DIR, { recursive: true });

    await connectDB();
    const [products, categories] = await Promise.all([
        Product.find({}, 'name image category').lean(),
        Category.find({}, 'name image').lean(),
    ]);

    let jobs = [
        ...categories.filter((c) => isPlaceholder(c.image) || args.force)
            .map((c) => ({ type: 'category', doc: c, base: `cat-${slug(c.name)}`, prompt: categoryPrompt(c) })),
        ...products.filter((p) => isPlaceholder(p.image) || args.force)
            .map((p) => ({ type: 'product', doc: p, base: `p-${slug(p.name)}`, prompt: productPrompt(p) })),
    ];
    if (args.only) jobs = jobs.filter((j) => j.doc.name.toLowerCase() === String(args.only).toLowerCase());
    if (args.test) jobs = [jobs.find((j) => j.type === 'product'), jobs.find((j) => j.type === 'category')].filter(Boolean);

    const apply = !!args.apply && !args.test;
    console.log(`Model: ${MODEL} | ${jobs.length} image(s) | output: ${OUT_DIR} | DB update: ${apply ? 'yes' : 'no'}${sharp ? '' : ' | sharp not installed, saving PNG'}`);

    const backup = [];
    const backupFile = path.join(BACKUP_DIR, `catalog-images-${Date.now()}.json`);
    const failures = [];

    for (const [i, job] of jobs.entries()) {
        const label = `[${i + 1}/${jobs.length}] ${job.type} "${job.doc.name}"`;
        try {
            let file = !args.force && existingFile(job.base);
            if (file) {
                console.log(`${label}: reusing ${file}`);
            } else {
                file = await saveImage(await generateImage(job.prompt), job.base);
                console.log(`${label}: saved ${file}`);
                await sleep(2500); // stay under per-minute rate limits
            }
            if (apply) {
                const Model = job.type === 'category' ? Category : Product;
                backup.push({ type: job.type, id: String(job.doc._id), name: job.doc.name, oldImage: job.doc.image, newImage: `/catalog/${file}` });
                fs.writeFileSync(backupFile, JSON.stringify(backup, null, 2));
                await Model.updateOne({ _id: job.doc._id }, { $set: { image: `/catalog/${file}` } });
            }
        } catch (err) {
            console.error(`${label}: FAILED - ${err.message}`);
            failures.push(job.doc.name);
            if (/Gemini (400|401|403)/.test(err.message)) break; // bad key / model / billing: stop early
        }
    }

    console.log(`\nDone. ${jobs.length - failures.length} ok, ${failures.length} failed.`);
    if (failures.length) console.log('Failed:', failures.join('; '));
    if (backup.length) console.log(`DB backup (for --restore): ${path.relative(process.cwd(), backupFile)}`);
}

main()
    .catch((e) => { console.error(e); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
