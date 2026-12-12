/**
 * Product variants: Size × Pack (unit count) × Colour.
 *
 * A product "uses variants" when it has at least one pack, or when its colour
 * option is switched on (hasColors) with at least one colour. Such a product
 * keeps a row in `variants` for every combination of its options, and each row
 * has its own price, MRP and stock. A product without packs or colours keeps
 * the older sizes/sizePrices behaviour.
 *
 * The storefront applies the same rules in frontend/src/utils/sizePricing.js,
 * so keep the two in step.
 */

const MAX_PACKS = 10;
const MAX_COLORS = 20;
// A pack has one photo. Older packs saved with several keep their first.
const MAX_PACK_IMAGES = 1;

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const orNull = (v) => (str(v) ? str(v) : null);

const usesVariants = (p) =>
    (Array.isArray(p?.packs) && p.packs.length > 0) ||
    (!!p?.hasColors && Array.isArray(p?.colors) && p.colors.length > 0);

// The options a buyer has to choose from; a missing option is [null], so the
// combinations below still multiply out.
const axesOf = (p) => ({
    sizes: Array.isArray(p?.sizes) && p.sizes.length ? p.sizes : [null],
    packs: Array.isArray(p?.packs) && p.packs.length ? p.packs.map((x) => x.label) : [null],
    colors: p?.hasColors && Array.isArray(p?.colors) && p.colors.length ? p.colors : [null]
});

const sameCombo = (v, size, pack, color) =>
    (v.size || null) === (size || null) &&
    (v.pack || null) === (pack || null) &&
    (v.color || null) === (color || null);

const findVariant = (p, { size, pack, color } = {}) =>
    (Array.isArray(p?.variants) ? p.variants : []).find((v) => sameCombo(v, size, pack, color)) || null;

const comboName = (size, pack, color) =>
    [size && `Size ${size}`, color, pack && `Pack ${pack}`].filter(Boolean).join(' / ');

const dedupe = (list) => {
    const seen = new Set();
    return list.filter((x) => {
        const k = x.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });
};

/**
 * Cleans and checks the option fields of a product body, in place.
 * `p` holds sizes, packs, hasColors, colors and variants (the whole set, not a
 * partial update). In variant mode it also sets price, oldPrice and stock from
 * the variants: price = the cheapest combination (used by listings, sorting and
 * the price filter), stock = the sum of all combinations.
 * Returns an error message, or null when the product is fine.
 */
const normalizeVariantFields = (p) => {
    p.sizes = dedupe((Array.isArray(p.sizes) ? p.sizes : []).map(str).filter(Boolean));

    // Packs
    if (p.packs !== undefined && !Array.isArray(p.packs)) return 'packs must be a list.';
    const packs = [];
    for (const raw of Array.isArray(p.packs) ? p.packs : []) {
        const count = Number(raw?.count);
        const label = str(raw?.label) || (Number.isFinite(count) ? String(count) : '');
        if (!label) return 'Every pack needs a name or a count.';
        if (!Number.isInteger(count) || count < 1) return `Pack "${label}": the number of items must be a whole number, 1 or more.`;
        if (packs.some((x) => x.label.toLowerCase() === label.toLowerCase())) return `Pack "${label}" is listed twice.`;
        const images = dedupe((Array.isArray(raw?.images) ? raw.images : []).map(str).filter(Boolean)).slice(0, MAX_PACK_IMAGES);
        packs.push({ label, count, images });
    }
    if (packs.length > MAX_PACKS) return `A product can have at most ${MAX_PACKS} packs.`;
    p.packs = packs;

    // Colours: when the option is on, at least one colour is required.
    p.hasColors = p.hasColors === true || p.hasColors === 'true';
    const colors = p.hasColors ? dedupe((Array.isArray(p.colors) ? p.colors : []).map(str).filter(Boolean)) : [];
    if (p.hasColors && colors.length === 0) return 'Colour options are on: add at least one colour, or turn the option off.';
    if (colors.length > MAX_COLORS) return `A product can have at most ${MAX_COLORS} colours.`;
    p.colors = colors;

    if (!usesVariants(p)) {
        p.variants = [];
        return null;
    }

    // Every combination must have its price; rows for options that were removed are dropped.
    const given = Array.isArray(p.variants) ? p.variants : [];
    const { sizes, packs: packLabels, colors: colorList } = axesOf(p);
    const variants = [];
    for (const size of sizes) {
        for (const color of colorList) {
            for (const pack of packLabels) {
                const name = comboName(size, pack, color);
                const v = given.find((x) => sameCombo({ size: orNull(x?.size), pack: orNull(x?.pack), color: orNull(x?.color) }, size, pack, color));
                const price = Number(v?.price);
                if (!v || v.price === '' || v.price === null || !Number.isFinite(price) || price <= 0) {
                    return `Enter a price for ${name || 'this product'}.`;
                }
                let oldPrice = v.oldPrice === '' || v.oldPrice === null || v.oldPrice === undefined ? null : Number(v.oldPrice);
                if (oldPrice !== null && (!Number.isFinite(oldPrice) || oldPrice < 0)) return `The MRP for ${name} is not a valid amount.`;
                const stockRaw = v.stock === '' || v.stock === null || v.stock === undefined ? 0 : Number(v.stock);
                if (!Number.isInteger(stockRaw) || stockRaw < 0) return `The stock for ${name} must be a whole number, 0 or more.`;
                variants.push({ size: size || null, pack: pack || null, color: color || null, price, oldPrice, stock: stockRaw });
            }
        }
    }
    p.variants = variants;
    p.sizePrices = [];

    const cheapest = variants.reduce((a, b) => (b.price < a.price ? b : a));
    p.price = cheapest.price;
    p.oldPrice = cheapest.oldPrice ?? undefined;
    p.stock = variants.reduce((sum, v) => sum + v.stock, 0);
    return null;
};

const VARIANT_FIELDS = ['sizes', 'sizePrices', 'packs', 'hasColors', 'colors', 'variants'];

/**
 * Validates the chosen options of one cart line against the product and
 * returns { variant, pack } (both null for a product without variants).
 * Throws through `fail` when the choice is not on sale any more.
 */
const resolveLineVariant = (product, { size, pack, color }, fail) => {
    if (!usesVariants(product)) return { variant: null, pack: null };
    const sizes = Array.isArray(product.sizes) ? product.sizes : [];
    const packs = Array.isArray(product.packs) ? product.packs : [];
    const colors = product.hasColors && Array.isArray(product.colors) ? product.colors : [];
    const retry = 'Please remove it from your cart and choose again.';

    if (sizes.length && !sizes.includes(size)) fail(`${size ? `Size ${size}` : 'The chosen size'} is not available for ${product.name}. ${retry}`);
    if (!sizes.length) size = null;
    const packEntry = packs.find((x) => x.label === pack) || null;
    if (packs.length && !packEntry) fail(`${pack ? `Pack ${pack}` : 'The chosen pack'} is not available for ${product.name}. ${retry}`);
    if (!packs.length) pack = null;
    if (colors.length && !colors.includes(color)) fail(`${color || 'The chosen colour'} is not available for ${product.name}. ${retry}`);
    if (!colors.length) color = null;

    const variant = findVariant(product, { size, pack, color });
    if (!variant) fail(`${product.name} (${comboName(size, pack, color)}) is no longer sold. ${retry}`);
    return { variant, pack: packEntry };
};

/**
 * Moves stock for one order line: delta < 0 takes stock out, delta > 0 puts it
 * back. A line with a pack or colour belongs to a variant product, so the
 * matching combination's stock moves with the product total.
 */
const adjustItemStock = async (Product, item, delta) => {
    if (!item?.product || !delta) return;
    if (item.pack || item.color) {
        try {
            await Product.updateOne(
                { _id: item.product },
                { $inc: { 'variants.$[v].stock': delta, stock: delta } },
                { arrayFilters: [{ 'v.size': item.size || null, 'v.pack': item.pack || null, 'v.color': item.color || null }] }
            );
            return;
        } catch (err) {
            // The product may no longer have variants; keep the total right at least.
            console.error('[stock] variant update failed, adjusting the product total only:', err.message);
        }
    }
    await Product.updateOne({ _id: item.product }, { $inc: { stock: delta } });
};

module.exports = {
    usesVariants,
    findVariant,
    normalizeVariantFields,
    resolveLineVariant,
    adjustItemStock,
    comboName,
    VARIANT_FIELDS
};
